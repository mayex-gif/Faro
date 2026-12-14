package com.faro.backend.services;

import com.faro.backend.models.EstadoOrden;
import com.faro.backend.models.EventoOrden;
import com.faro.backend.models.OrdenTrabajo;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Tests de cuánto tardó una OT (espera y trabajo), sacado de su bitácora.
 * Son objetos en memoria: sin mocks ni Spring.
 */
class CalculoDuracionOrdenTest {

    // El flujo por defecto: hay DOS estados que no son inicial ni de cierre (Planificada y En curso)
    private final EstadoOrden pendiente = estado(1L, "Pendiente", true, false);
    private final EstadoOrden planificada = estado(2L, "Planificada", false, false);
    private final EstadoOrden enCurso = estado(3L, "En curso", false, false);
    private final EstadoOrden finalizada = estado(4L, "Finalizada", false, true);
    private final EstadoOrden cancelada = estado(5L, "Cancelada", false, true);

    private EstadoOrden estado(Long id, String nombre, boolean inicial, boolean cierre) {
        EstadoOrden estado = new EstadoOrden(nombre, "#000000", inicial, cierre, id.intValue());
        estado.setId(id);
        return estado;
    }

    private LocalDateTime dia(int dia, int hora) {
        return LocalDateTime.of(2026, 10, dia, hora, 0);
    }

    private OrdenTrabajo orden(EstadoOrden estadoActual, LocalDateTime creada, LocalDateTime finalizada) {
        OrdenTrabajo orden = new OrdenTrabajo();
        orden.setId(10L);
        orden.setEstado(estadoActual);
        orden.setFechaCreacion(creada);
        orden.setFechaFinalizacion(finalizada);
        return orden;
    }

    // Un renglón de la bitácora con su fecha y su id (el id desempata y ordena como en la base)
    private EventoOrden paso(long id, EstadoOrden de, EstadoOrden a, LocalDateTime cuando) {
        EventoOrden evento = EventoOrden.cambioDeEstado(null, de, a);
        evento.setId(id);
        evento.setFecha(cuando);
        return evento;
    }

    // ===================== Tests =====================

    @Test
    void recorridoNormal_laEsperaVaDeLaCreacionAEnCursoYElTrabajoDeEnCursoAlCierre() {
        OrdenTrabajo orden = orden(finalizada, dia(1, 8), dia(3, 18));
        List<EventoOrden> bitacora = List.of(
                paso(1, pendiente, planificada, dia(1, 10)),
                paso(2, planificada, enCurso, dia(2, 9)),
                paso(3, enCurso, finalizada, dia(3, 18)));

        assertEquals(dia(2, 9), CalculoDuracionOrden.inicioDelTrabajo(bitacora));
        assertEquals(25 * 60L, CalculoDuracionOrden.minutosDeEspera(orden, bitacora));   // dia 1 8:00 -> dia 2 9:00
        assertEquals(33 * 60L, CalculoDuracionOrden.minutosDeTrabajo(orden, bitacora));  // dia 2 9:00 -> dia 3 18:00
    }

    @Test
    void unaOrdenTodaviaAbierta_noTieneNingunaDeLasDosDuraciones() {
        OrdenTrabajo orden = orden(enCurso, dia(1, 8), null);
        List<EventoOrden> bitacora = List.of(
                paso(1, pendiente, planificada, dia(1, 10)),
                paso(2, planificada, enCurso, dia(2, 9)));

        assertNull(CalculoDuracionOrden.inicioDelTrabajo(bitacora));
        assertNull(CalculoDuracionOrden.minutosDeEspera(orden, bitacora));
        assertNull(CalculoDuracionOrden.minutosDeTrabajo(orden, bitacora));
    }

    @Test
    void unaOrdenCancelada_noTieneNingunaDeLasDosDuraciones() {
        // Cancelada desde Planificada, después de haber pasado por un estado intermedio.
        OrdenTrabajo orden = orden(cancelada, dia(1, 8), dia(2, 12));
        List<EventoOrden> bitacora = List.of(
                paso(1, pendiente, planificada, dia(1, 10)),
                paso(2, planificada, cancelada, dia(2, 12)));

        // El trabajo, porque fechaFinalizacion también se setea al cancelar y mostraría cualquier cosa.
        assertNull(CalculoDuracionOrden.minutosDeTrabajo(orden, bitacora));
        // Y la espera TAMPOCO, que es lo que este test cuida: una OT cancelada no se atendió nunca.
        // Si la cancelación contara como cierre, el "estado del que venía" sería Planificada y esto
        // diría "tardó 2 horas en atenderse" de un trabajo que nadie hizo. Peor que no decir nada.
        assertNull(CalculoDuracionOrden.minutosDeEspera(orden, bitacora));
    }

    @Test
    void unaOrdenCerradaDirectoDesdeElEstadoInicial_noTieneDuraciones() {
        // Nació en Pendiente sin anotarlo en la bitácora: ningún evento la puso en ese estado
        OrdenTrabajo orden = orden(finalizada, dia(1, 8), dia(2, 12));
        List<EventoOrden> bitacora = List.of(paso(1, pendiente, finalizada, dia(2, 12)));

        assertNull(CalculoDuracionOrden.inicioDelTrabajo(bitacora));
        assertNull(CalculoDuracionOrden.minutosDeEspera(orden, bitacora));
        assertNull(CalculoDuracionOrden.minutosDeTrabajo(orden, bitacora));
    }

    @Test
    void unaOrdenReabierta_usaLaUltimaEntradaAEnCurso() {
        // Entra a En curso el día 1, se finaliza, se reabre el día 2 y vuelve a En curso, y se finaliza de nuevo
        OrdenTrabajo orden = orden(finalizada, dia(1, 8), dia(2, 15));
        List<EventoOrden> bitacora = List.of(
                paso(1, pendiente, enCurso, dia(1, 10)),
                paso(2, enCurso, finalizada, dia(1, 12)),
                paso(3, finalizada, pendiente, dia(2, 9)),
                paso(4, pendiente, enCurso, dia(2, 10)),
                paso(5, enCurso, finalizada, dia(2, 15)));

        assertEquals(dia(2, 10), CalculoDuracionOrden.inicioDelTrabajo(bitacora));
        assertEquals(26 * 60L, CalculoDuracionOrden.minutosDeEspera(orden, bitacora));  // dia 1 8:00 -> dia 2 10:00
        assertEquals(5 * 60L, CalculoDuracionOrden.minutosDeTrabajo(orden, bitacora));  // dia 2 10:00 -> 15:00
    }

    @Test
    void bitacoraVaciaONula_daNullSinExplotar() {
        OrdenTrabajo orden = orden(finalizada, dia(1, 8), dia(2, 12));

        assertNull(CalculoDuracionOrden.minutosDeEspera(orden, new ArrayList<>()));
        assertNull(CalculoDuracionOrden.minutosDeTrabajo(orden, new ArrayList<>()));
        assertNull(CalculoDuracionOrden.minutosDeEspera(orden, null));
        assertNull(CalculoDuracionOrden.minutosDeTrabajo(orden, null));
        assertNull(CalculoDuracionOrden.inicioDelTrabajo(null));
    }

    @Test
    void unaOrdenSinFechaDeCreacion_noTieneEspera_peroSiTrabajo() {
        OrdenTrabajo orden = orden(finalizada, null, dia(3, 18));
        List<EventoOrden> bitacora = List.of(
                paso(1, pendiente, enCurso, dia(2, 9)),
                paso(2, enCurso, finalizada, dia(3, 18)));

        assertNull(CalculoDuracionOrden.minutosDeEspera(orden, bitacora));
        assertEquals(33 * 60L, CalculoDuracionOrden.minutosDeTrabajo(orden, bitacora));
    }

    @Test
    void conLasFechasAlReves_daNullYNuncaUnNumeroNegativo() {
        // Un reloj mal puesto: la OT figura creada DESPUÉS de que se empezó a trabajar
        OrdenTrabajo creadaTarde = orden(finalizada, dia(5, 8), dia(3, 18));
        List<EventoOrden> bitacora = List.of(
                paso(1, pendiente, enCurso, dia(2, 9)),
                paso(2, enCurso, finalizada, dia(3, 18)));
        assertNull(CalculoDuracionOrden.minutosDeEspera(creadaTarde, bitacora));

        // Y otra que figura finalizada ANTES de empezar
        OrdenTrabajo finalizadaTemprano = orden(finalizada, dia(1, 8), dia(1, 9));
        assertNull(CalculoDuracionOrden.minutosDeTrabajo(finalizadaTemprano, bitacora));

        // Un evento de entrada posterior al cierre (reloj adelantado) no se toma como inicio
        List<EventoOrden> entradaPosterior = List.of(
                paso(1, pendiente, enCurso, dia(4, 9)),
                paso(2, enCurso, finalizada, dia(3, 18)));
        OrdenTrabajo orden = orden(finalizada, dia(1, 8), dia(3, 18));
        assertNull(CalculoDuracionOrden.minutosDeEspera(orden, entradaPosterior));
        assertNull(CalculoDuracionOrden.minutosDeTrabajo(orden, entradaPosterior));
    }

    @Test
    void unFlujoConOtrosNombresDeEstado_funcionaIgual() {
        // Ningún nombre está escrito a mano: lo que manda es el estado del que venía al cerrarse
        EstadoOrden recibida = estado(21L, "Recibida", true, false);
        EstadoOrden asignada = estado(22L, "Asignada", false, false);
        EstadoOrden trabajando = estado(23L, "Trabajando", false, false);
        EstadoOrden cerrada = estado(24L, "Cerrada", false, true);
        OrdenTrabajo orden = orden(cerrada, dia(1, 8), dia(2, 20));
        List<EventoOrden> bitacora = List.of(
                paso(1, recibida, asignada, dia(1, 9)),
                paso(2, asignada, trabajando, dia(2, 8)),
                paso(3, trabajando, cerrada, dia(2, 20)));

        assertEquals(24 * 60L, CalculoDuracionOrden.minutosDeEspera(orden, bitacora));
        assertEquals(12 * 60L, CalculoDuracionOrden.minutosDeTrabajo(orden, bitacora));
    }

    @Test
    void planificadaYEnCurso_noSeConfunden() {
        // Pasa por los dos y se cierra desde En curso: el trabajo se mide desde En curso, no desde Planificada
        OrdenTrabajo orden = orden(finalizada, dia(1, 8), dia(4, 10));
        List<EventoOrden> bitacora = List.of(
                paso(1, pendiente, planificada, dia(1, 9)),
                paso(2, planificada, enCurso, dia(3, 10)),
                paso(3, enCurso, finalizada, dia(4, 10)));

        assertEquals(dia(3, 10), CalculoDuracionOrden.inicioDelTrabajo(bitacora));
        assertEquals(24 * 60L, CalculoDuracionOrden.minutosDeTrabajo(orden, bitacora)); // no 73 horas
        assertEquals(50 * 60L, CalculoDuracionOrden.minutosDeEspera(orden, bitacora));
    }
}
