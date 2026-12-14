package com.faro.backend.services;

import com.faro.backend.models.EstadoOrden;
import com.faro.backend.models.EventoOrden;
import com.faro.backend.models.OrdenTrabajo;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Cuánto tardó una OT, sacado de su bitácora. **No guarda ningún dato nuevo**: todo sale de los
 * eventos que ya se anotan en cada cambio de estado.
 *
 * Son DOS números distintos, y se llaman distinto a propósito:
 *  - **la espera**: desde que se registró la OT hasta que alguien empezó a trabajarla
 *    ("tardó 3 días en atenderse");
 *  - **el trabajo**: desde que se empezó hasta que se finalizó ("el trabajo llevó 2 horas").
 *
 * Ninguno de los dos es la "demora" de los reportes (CalculoDesvioService), que es lo planificado
 * contra lo ejecutado. Son tres cosas diferentes y si se mezclan nadie va a saber cuál es cuál.
 *
 * Todo esto solo tiene sentido si las fechas son confiables, que es lo que arreglaron la fecha
 * real de creación y la hora real de cierre.
 */
final class CalculoDuracionOrden {

    // De lo más viejo a lo más nuevo. El id desempata dos eventos con la misma fecha
    // (puede pasar: una OT que se crea y se cierra en el mismo instante).
    private static final Comparator<EventoOrden> MAS_VIEJO_PRIMERO =
            Comparator.comparing(EventoOrden::getFecha, Comparator.nullsLast(Comparator.naturalOrder()))
                    .thenComparing(EventoOrden::getId, Comparator.nullsLast(Comparator.naturalOrder()));

    private CalculoDuracionOrden() {
    }

    /**
     * Cuánto se esperó hasta que alguien empezó a trabajar la OT, en minutos.
     * null = no se puede saber (ver inicioDelTrabajo).
     *
     * Una OT **cancelada no muestra ninguna de las dos duraciones**. Una OT que se canceló no se
     * atendió nunca: decir "tardó 3 días en atenderse" de algo que no se hizo es peor que no
     * decir nada.
     */
    static Long minutosDeEspera(OrdenTrabajo orden, List<EventoOrden> bitacora) {
        if (orden == null || orden.getFechaCreacion() == null || seCancelo(orden)) {
            return null;
        }
        LocalDateTime inicio = inicioDelTrabajo(bitacora);
        if (inicio == null) {
            return null;
        }
        return minutosEntre(orden.getFechaCreacion(), inicio);
    }

    /**
     * Cuánto llevó el trabajo en sí, en minutos. null = no se puede saber.
     *
     * Una OT **cancelada no tiene duración de trabajo**: fechaFinalizacion también se setea al
     * cancelar, así que sin excluirla mostraría cualquier cosa.
     */
    static Long minutosDeTrabajo(OrdenTrabajo orden, List<EventoOrden> bitacora) {
        if (orden == null || orden.getFechaFinalizacion() == null || seCancelo(orden)) {
            return null;
        }
        LocalDateTime inicio = inicioDelTrabajo(bitacora);
        if (inicio == null) {
            return null;
        }
        return minutosEntre(inicio, orden.getFechaFinalizacion());
    }

    /**
     * Cuándo se empezó a trabajar la OT, según su propia bitácora.
     *
     * Acá está lo difícil. Los estados son **configurables** (InicializadorEstados los carga solo
     * si la tabla está vacía), así que no se puede buscar "En curso" por su nombre. Y tampoco
     * alcanza con "el estado que no es inicial ni de cierre": en el flujo por defecto hay **dos**
     * (Planificada y En curso).
     *
     * Entonces sale de los datos de la propia OT: el estado **del que venía cuando se cerró** es,
     * por definición, el estado en el que se la estaba trabajando. Se busca la **última** vez que
     * entró a ese estado antes del cierre, que además es lo correcto para una OT que se reabrió y
     * se volvió a cerrar (puede haber varias entradas).
     *
     * Devuelve null cuando no se puede saber, y eso es honesto: una OT cerrada directo desde el
     * estado inicial no tiene ningún evento que la haya puesto ahí, porque nace en ese estado sin
     * anotarlo en la bitácora.
     */
    static LocalDateTime inicioDelTrabajo(List<EventoOrden> bitacora) {
        if (bitacora == null || bitacora.isEmpty()) {
            return null;
        }
        List<EventoOrden> ordenada = new ArrayList<>(bitacora);
        ordenada.sort(MAS_VIEJO_PRIMERO);

        int dondeCerro = ultimaFinalizacion(ordenada);
        if (dondeCerro < 0) {
            return null; // todavía está abierta
        }
        EstadoOrden trabajandose = ordenada.get(dondeCerro).getEstadoAnterior();
        if (trabajandose == null || trabajandose.getId() == null) {
            return null;
        }
        // Hacia atrás desde el cierre: la última vez que entró a ese estado
        for (int i = dondeCerro - 1; i >= 0; i--) {
            EventoOrden evento = ordenada.get(i);
            EstadoOrden entroA = evento.getEstadoNuevo();
            if (entroA != null && trabajandose.getId().equals(entroA.getId())) {
                return evento.getFecha();
            }
        }
        return null;
    }

    /**
     * La posición del último evento que FINALIZÓ la OT, o -1 si no hay ninguno.
     *
     * Una cancelación no cuenta, y esto es importante: toda la deducción de este archivo es "el
     * estado del que venía es el que se estaba trabajando", y eso **solo vale cuando el trabajo
     * se terminó**. Una OT se puede cancelar desde Pendiente o desde Planificada, que no son
     * estados de trabajo; si la cancelación contara, una OT que se planificó y se canceló diría
     * "tardó 2 horas en atenderse" sin que nadie la haya atendido nunca.
     */
    private static int ultimaFinalizacion(List<EventoOrden> ordenada) {
        for (int i = ordenada.size() - 1; i >= 0; i--) {
            EstadoOrden nuevo = ordenada.get(i).getEstadoNuevo();
            if (nuevo != null && nuevo.isCierre() && !OrdenTrabajoService.esCancelacion(nuevo)) {
                return i;
            }
        }
        return -1;
    }

    private static boolean seCancelo(OrdenTrabajo orden) {
        EstadoOrden estado = orden.getEstado();
        return estado != null && estado.isCierre() && OrdenTrabajoService.esCancelacion(estado);
    }

    /**
     * Los minutos entre dos momentos. Si vienen al revés devuelve null en vez de un número
     * negativo: un número negativo en una pantalla no se entiende, y que pase significa que
     * alguna fecha quedó mal, no que el trabajo haya durado menos que nada.
     */
    private static Long minutosEntre(LocalDateTime desde, LocalDateTime hasta) {
        Duration rato = Duration.between(desde, hasta);
        return rato.isNegative() ? null : rato.toMinutes();
    }
}
