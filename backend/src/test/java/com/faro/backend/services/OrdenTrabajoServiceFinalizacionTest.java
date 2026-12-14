package com.faro.backend.services;

import com.faro.backend.dto.CambioEstadoRequestDTO;
import com.faro.backend.dto.OrdenTrabajoDTO;
import com.faro.backend.exceptions.DatoInvalidoException;
import com.faro.backend.models.*;
import com.faro.backend.repositories.CuadrillaRepository;
import com.faro.backend.repositories.EstadoOrdenRepository;
import com.faro.backend.repositories.EventoOrdenRepository;
import com.faro.backend.repositories.OrdenTrabajoRepository;
import com.faro.backend.repositories.PuntoInfraestructuraRepository;
import com.faro.backend.repositories.TransicionEstadoRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static com.faro.backend.config.security.UsuariosDePrueba.encargado;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Tests del pop-up de "Finalizar": la casilla "El lugar quedó funcionando" (todos los tipos de lugar)
 * y "¿Cuánto se gastó en total?" (gasto real, con la compatibilidad del gasto adicional viejo de #74).
 * Todos los repositories son mocks: no se usa la base de datos.
 */
@ExtendWith(MockitoExtension.class)
class OrdenTrabajoServiceFinalizacionTest {

    @Mock private OrdenTrabajoRepository ordenRepository;
    @Mock private PuntoInfraestructuraRepository lugarRepository;
    @Mock private EstadoOrdenRepository estadoRepository;
    @Mock private TransicionEstadoRepository transicionRepository;
    @Mock private CuadrillaRepository cuadrillaRepository;
    @Mock private EventoOrdenRepository eventoRepository;

    @InjectMocks
    private OrdenTrabajoService service;

    private static final Usuario ENCARGADO = encargado().getUsuario();

    private static EstadoOrden estado(Long id, String nombre, boolean cierre) {
        EstadoOrden estado = new EstadoOrden(nombre, "#000000", false, cierre, id.intValue());
        estado.setId(id);
        return estado;
    }

    private final EstadoOrden enCurso = estado(3L, "En curso", false);
    private final EstadoOrden finalizada = estado(4L, "Finalizada", true);
    private final EstadoOrden cancelada = estado(5L, "Cancelada", true);

    /** Una OT "En curso" sobre un lugar de ese tipo, que funciona o no. */
    private OrdenTrabajo ordenEnCurso(String tipoDeLugar, boolean funciona) {
        PuntoInfraestructura lugar = new PuntoInfraestructura();
        lugar.setId(3L);
        lugar.setNombre("Lugar de prueba");
        lugar.setTipo(tipoDeLugar);
        lugar.setEstadoOperativo(funciona);
        lugar.setInstalada(true);

        OrdenTrabajo orden = new OrdenTrabajo();
        orden.setId(7L);
        orden.setDescripcion("Arreglar");
        orden.setTipo(TipoTrabajo.PODA);
        orden.setOrigen(OrigenOrden.ORDEN_DIRECTA);
        orden.setPrioridad(PrioridadOrden.MEDIA);
        orden.setLugar(lugar);
        orden.setEstado(enCurso);
        return orden;
    }

    private OrdenTrabajoDTO pasarA(OrdenTrabajo orden, EstadoOrden destino, Boolean lugarFunciona, BigDecimal gastoReal) {
        return pasarA(orden, new CambioEstadoRequestDTO(destino.getId(), lugarFunciona, gastoReal), destino);
    }

    private OrdenTrabajoDTO pasarA(OrdenTrabajo orden, CambioEstadoRequestDTO pedido, EstadoOrden destino) {
        when(ordenRepository.findById(7L)).thenReturn(Optional.of(orden));
        when(estadoRepository.findById(destino.getId())).thenReturn(Optional.of(destino));
        when(transicionRepository.existsByOrigenIdAndDestinoId(3L, destino.getId())).thenReturn(true);
        lenient().when(ordenRepository.save(any(OrdenTrabajo.class))).thenAnswer(invocacion -> invocacion.getArgument(0));
        return service.cambiarEstado(7L, pedido, ENCARGADO);
    }

    /** Lo que mandan las pantallas y comandas viejas (pop-up de #74): solo el gasto adicional. */
    private OrdenTrabajoDTO finalizarConGastoAdicional(OrdenTrabajo orden, BigDecimal gastoAdicional) {
        return pasarA(orden, new CambioEstadoRequestDTO(finalizada.getId(), null, null, gastoAdicional), finalizada);
    }

    /** El renglón que quedó en la bitácora. */
    private EventoOrden eventoAnotado() {
        ArgumentCaptor<EventoOrden> evento = ArgumentCaptor.forClass(EventoOrden.class);
        verify(eventoRepository).save(evento.capture());
        return evento.getValue();
    }

    // ===================== La casilla "El lugar quedó funcionando" =====================

    @Test
    void conLaCasillaMarcada_unaCalleFueraDeServicioVuelveAFuncionar() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", false);

        pasarA(orden, finalizada, true, null);

        assertTrue(orden.getLugar().getEstadoOperativo());
        assertEquals(Boolean.TRUE, eventoAnotado().getLugarFunciona()); // en la ficha: "volvió a funcionar"
    }

    @Test
    void conLaCasillaMarcada_unLugarFueraDeServicioVuelveAFuncionar() {
        OrdenTrabajo orden = ordenEnCurso("ESPACIO_VERDE", false);

        pasarA(orden, finalizada, true, null);

        assertTrue(orden.getLugar().getEstadoOperativo());
    }

    @Test
    void conLaCasillaDesmarcada_unaLuminariaApagadaSigueApagada() {
        // Antes volvía sola a "Funciona": ahora manda la casilla (ej: tiene otro trabajo abierto)
        OrdenTrabajo orden = ordenEnCurso("LUMINARIA", false);

        pasarA(orden, finalizada, false, null);

        assertFalse(orden.getLugar().getEstadoOperativo());
        assertEquals(Boolean.FALSE, eventoAnotado().getLugarFunciona()); // en la ficha: "sigue fuera de servicio"
    }

    @Test
    void sinLaCasilla_unaLuminariaApagadaVuelveSolaAFuncionarComoAntes() {
        // Pantallas viejas o comandas sin señal de antes del pop-up: no mandan la casilla
        OrdenTrabajo orden = ordenEnCurso("LUMINARIA", false);

        pasarA(orden, finalizada, null, null);

        assertTrue(orden.getLugar().getEstadoOperativo());
        assertEquals(Boolean.TRUE, eventoAnotado().getLugarFunciona());
    }

    @Test
    void sinLaCasilla_unaCalleFueraDeServicioQuedaComoEstaba() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", false);

        pasarA(orden, finalizada, null, null);

        assertFalse(orden.getLugar().getEstadoOperativo());
    }

    @Test
    void conLaCasillaMarcada_unaLuminariaAFuturoNoSeToca() {
        OrdenTrabajo orden = ordenEnCurso("LUMINARIA", false);
        orden.getLugar().setInstalada(false);

        pasarA(orden, finalizada, true, null);

        assertFalse(orden.getLugar().getEstadoOperativo());
        assertFalse(orden.getLugar().getInstalada());
    }

    @Test
    void siElLugarYaFuncionaba_laFichaNoDiceNadaDelLugar() {
        OrdenTrabajo orden = ordenEnCurso("ESPACIO_VERDE", true);

        pasarA(orden, finalizada, null, null);

        assertTrue(orden.getLugar().getEstadoOperativo());
        assertNull(eventoAnotado().getLugarFunciona());
    }

    // ===================== "¿Cuánto se gastó en total?" (gasto real) =====================

    @Test
    void elGastoRealSeGuardaEnLaOtYEnLaBitacora() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setMontoAproximado(new BigDecimal("20000"));

        // Se declararon $ 20.000 y se gastaron $ 15.000: se puede registrar que se gastó MENOS
        OrdenTrabajoDTO resultado = pasarA(orden, finalizada, null, new BigDecimal("15000.50"));

        assertEquals(new BigDecimal("15000.50"), orden.getGastoReal());
        assertEquals(new BigDecimal("15000.50"), resultado.gastoReal());
        assertEquals(new BigDecimal("20000"), orden.getMontoAproximado()); // lo declarado no se toca
        EventoOrden evento = eventoAnotado();
        assertEquals(new BigDecimal("15000.50"), evento.getGastoReal());
        assertEquals("Finalizada", evento.getEstadoNuevo().getNombre());
    }

    @Test
    void unGastoRealDeCeroSeGuarda() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setMontoAproximado(new BigDecimal("5000"));

        pasarA(orden, finalizada, null, BigDecimal.ZERO);

        assertEquals(BigDecimal.ZERO, orden.getGastoReal());
    }

    @Test
    void sinGasto_laOtQuedaSinGastoReal() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);

        OrdenTrabajoDTO resultado = pasarA(orden, finalizada, null, null);

        assertNull(orden.getGastoReal());
        assertNull(resultado.gastoReal());
        assertNull(eventoAnotado().getGastoReal());
    }

    @Test
    void sinGasto_noBorraUnGastoQueYaTenia() {
        // Ej: una OT reabierta que se vuelve a finalizar desde una pantalla sin el campo
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setGastoReal(new BigDecimal("500"));

        pasarA(orden, finalizada, null, null);

        assertEquals(new BigDecimal("500"), orden.getGastoReal());
    }

    // ===================== Compatibilidad: el gasto adicional viejo (#74) =====================

    @Test
    void conElGastoAdicionalViejo_elGastoRealEsLoDeclaradoMasElAdicional() {
        // Una pantalla guardada en el celular (o una comanda del cuaderno) del pop-up de #74
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setMontoAproximado(new BigDecimal("20000"));

        OrdenTrabajoDTO resultado = finalizarConGastoAdicional(orden, new BigDecimal("3000"));

        assertEquals(new BigDecimal("23000"), orden.getGastoReal());
        assertEquals(new BigDecimal("23000"), resultado.gastoReal());
        assertEquals(new BigDecimal("23000"), eventoAnotado().getGastoReal());
    }

    @Test
    void conElGastoAdicionalViejoYSinMontoDeclarado_elGastoRealEsElAdicional() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);

        finalizarConGastoAdicional(orden, new BigDecimal("8000.50"));

        assertEquals(new BigDecimal("8000.50"), orden.getGastoReal());
    }

    @Test
    void siVienenLosDos_ganaElGastoReal() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setMontoAproximado(new BigDecimal("20000"));

        pasarA(orden, new CambioEstadoRequestDTO(4L, null, new BigDecimal("15000"), new BigDecimal("3000")), finalizada);

        assertEquals(new BigDecimal("15000"), orden.getGastoReal());
    }

    // ===================== Fuera del cierre, esos datos no van =====================

    @Test
    void alCancelar_unGastoRealSeRechazaYNoSeGuardaNada() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", false);

        DatoInvalidoException error = assertThrows(DatoInvalidoException.class,
                () -> pasarA(orden, cancelada, null, new BigDecimal("100")));

        assertEquals("gastoReal", error.getCampo());
        assertSame(enCurso, orden.getEstado());
        verify(ordenRepository, never()).save(any());
        verify(eventoRepository, never()).save(any());
    }

    @Test
    void alCancelar_unGastoAdicionalViejoSeRechazaYNoSeGuardaNada() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", false);

        DatoInvalidoException error = assertThrows(DatoInvalidoException.class,
                () -> pasarA(orden, new CambioEstadoRequestDTO(5L, null, null, new BigDecimal("100")), cancelada));

        assertEquals("gastoAdicional", error.getCampo());
        assertSame(enCurso, orden.getEstado());
        verify(ordenRepository, never()).save(any());
        verify(eventoRepository, never()).save(any());
    }

    @Test
    void alCancelar_laCasillaSeRechazaYElLugarQuedaComoEstaba() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", false);

        DatoInvalidoException error = assertThrows(DatoInvalidoException.class,
                () -> pasarA(orden, cancelada, true, null));

        assertEquals("lugarFunciona", error.getCampo());
        assertFalse(orden.getLugar().getEstadoOperativo());
    }

    @Test
    void alCancelarSinEsosDatos_elLugarQuedaComoEstabaYLaFichaNoDiceNada() {
        OrdenTrabajo orden = ordenEnCurso("LUMINARIA", false);

        pasarA(orden, cancelada, null, null);

        assertFalse(orden.getLugar().getEstadoOperativo());
        EventoOrden evento = eventoAnotado();
        assertNull(evento.getLugarFunciona());
        assertNull(evento.getGastoReal());
    }

    // ===================== La fecha del cierre: hora del celular y hora declarada =====================

    private OrdenTrabajo guardadaAlCambiar(OrdenTrabajo orden, EstadoOrden destino, CambioEstadoRequestDTO pedido,
                                           java.time.OffsetDateTime hechoEn) {
        when(ordenRepository.findById(7L)).thenReturn(Optional.of(orden));
        when(estadoRepository.findById(destino.getId())).thenReturn(Optional.of(destino));
        when(transicionRepository.existsByOrigenIdAndDestinoId(3L, destino.getId())).thenReturn(true);
        lenient().when(ordenRepository.save(any(OrdenTrabajo.class))).thenAnswer(i -> i.getArgument(0));
        service.cambiarEstado(7L, pedido, ENCARGADO, hechoEn);
        ArgumentCaptor<OrdenTrabajo> captor = ArgumentCaptor.forClass(OrdenTrabajo.class);
        verify(ordenRepository).save(captor.capture());
        return captor.getValue();
    }

    private static java.time.OffsetDateTime haceHoras(long horas) {
        return java.time.OffsetDateTime.now().minusHours(horas);
    }

    @Test
    void alFinalizarConLaHoraDelCelular_laFechaDeFinalizacionYLaDeLaBitacoraSonEsaHora() {
        java.time.OffsetDateTime hechoEn = haceHoras(8);
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);

        OrdenTrabajo guardada = guardadaAlCambiar(orden, finalizada, new CambioEstadoRequestDTO(4L), hechoEn);

        java.time.LocalDateTime esperada = java.time.LocalDateTime.ofInstant(hechoEn.toInstant(), java.time.ZoneId.systemDefault());
        assertEquals(esperada, guardada.getFechaFinalizacion());
        assertEquals(esperada, eventoAnotado().getFecha());
    }

    @Test
    void alFinalizarSinHoraDelCelularNiDeclarada_secomportaComoAntes() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        java.time.LocalDateTime antes = java.time.LocalDateTime.now();

        pasarA(orden, finalizada, null, null); // el cambiarEstado de 3 argumentos

        // La fecha de finalización es la de ahora; la de la bitácora queda en null y la pone el @PrePersist
        // (con los repositories mockeados el @PrePersist no corre, por eso no se puede afirmar más que null)
        assertFalse(orden.getFechaFinalizacion().isBefore(antes));
        assertNull(eventoAnotado().getFecha());
    }

    @Test
    void alFinalizarConUnaHoraDelCelularFutura_seUsaLaDelServidor() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        java.time.LocalDateTime antes = java.time.LocalDateTime.now();

        guardadaAlCambiar(orden, finalizada, new CambioEstadoRequestDTO(4L), java.time.OffsetDateTime.now().plusHours(3));

        // Un reloj adelantado no se cree: se ignora, como con la fecha de creación
        assertFalse(orden.getFechaFinalizacion().isBefore(antes));
        assertNull(eventoAnotado().getFecha());
    }

    @Test
    void unCambioQueNoEsCierre_conLaHoraDelCelular_dejaLaHoraEnElEventoYNoFinaliza() {
        java.time.OffsetDateTime hechoEn = haceHoras(8);
        EstadoOrden pendiente = estado(1L, "Pendiente", false);
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setEstado(pendiente);
        when(ordenRepository.findById(7L)).thenReturn(Optional.of(orden));
        when(estadoRepository.findById(3L)).thenReturn(Optional.of(enCurso));
        when(transicionRepository.existsByOrigenIdAndDestinoId(1L, 3L)).thenReturn(true);
        lenient().when(ordenRepository.save(any(OrdenTrabajo.class))).thenAnswer(i -> i.getArgument(0));

        service.cambiarEstado(7L, new CambioEstadoRequestDTO(3L), ENCARGADO, hechoEn);

        assertEquals(java.time.LocalDateTime.ofInstant(hechoEn.toInstant(), java.time.ZoneId.systemDefault()),
                eventoAnotado().getFecha());
        assertNull(orden.getFechaFinalizacion());
    }

    @Test
    void laHoraDelCelularEnOtroHusoSeGuardaComoElMismoInstanteEnLaHoraDelServidor() {
        // El huso es +09:00 y NO -03:00 a propósito: esta máquina (y el servidor) están en -03:00,
        // así que con -03:00 el test pasaría igual aunque la conversión estuviera mal
        // (toLocalDateTime() da lo mismo que la conversión correcta). Con un huso lejano
        // la diferencia se nota. No "simplificar" a -03:00.
        java.time.OffsetDateTime hechoEn = java.time.OffsetDateTime.now(java.time.ZoneOffset.ofHours(9)).minusHours(5);
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);

        OrdenTrabajo guardada = guardadaAlCambiar(orden, finalizada, new CambioEstadoRequestDTO(4L), hechoEn);

        // Lo esperado se calcula por otro camino que el de la implementación
        java.time.LocalDateTime esperada = java.time.LocalDateTime.ofInstant(hechoEn.toInstant(), java.time.ZoneId.systemDefault());
        assertEquals(esperada, guardada.getFechaFinalizacion());
        assertEquals(esperada, eventoAnotado().getFecha());
        // Y no la hora literal que mostraba la pantalla del celular (si el servidor está en +09:00 no se distinguen)
        org.junit.jupiter.api.Assumptions.assumeFalse(
                java.time.ZoneId.systemDefault().getRules().getOffset(hechoEn.toInstant()).equals(java.time.ZoneOffset.ofHours(9)),
                "El servidor está en +09:00: no se puede distinguir de la hora del celular");
        assertNotEquals(hechoEn.toLocalDateTime(), guardada.getFechaFinalizacion());
    }

    // ===================== finalizacionRecibidaEn: cuándo llegó el cierre al servidor =====================

    @Test
    void alFinalizar_finalizacionRecibidaEnEsLaHoraDelServidorAunqueElTrabajoSeTerminoHorasAntes() {
        // Terminó hace 6 h, el celular lo cargó hace 5 h, y recién ahora llega al servidor (la ventanilla sin señal)
        java.time.OffsetDateTime terminadoEn = haceHoras(6);
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        java.time.LocalDateTime antes = java.time.LocalDateTime.now();

        OrdenTrabajo guardada = guardadaAlCambiar(orden, finalizada, finalizarCon(terminadoEn), haceHoras(5));

        java.time.LocalDateTime despues = java.time.LocalDateTime.now();
        assertNotNull(guardada.getFinalizacionRecibidaEn());
        assertFalse(guardada.getFinalizacionRecibidaEn().isBefore(antes));
        assertFalse(guardada.getFinalizacionRecibidaEn().isAfter(despues));
        // No es la hora declarada: esa es cuándo pasó; esta, cuándo llegó
        assertNotEquals(guardada.getFechaFinalizacion(), guardada.getFinalizacionRecibidaEn());
    }

    @Test
    void alFinalizarConSenal_finalizacionRecibidaEnEsLaHoraDelServidor() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        java.time.LocalDateTime antes = java.time.LocalDateTime.now();

        pasarA(orden, finalizada, null, null); // el cambiarEstado de 3 argumentos (PATCH /estado)

        java.time.LocalDateTime despues = java.time.LocalDateTime.now();
        assertFalse(orden.getFinalizacionRecibidaEn().isBefore(antes));
        assertFalse(orden.getFinalizacionRecibidaEn().isAfter(despues));
    }

    @Test
    void alCancelar_finalizacionRecibidaEnQuedaNull() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", false);

        pasarA(orden, cancelada, null, null);

        // Cancelar es un estado de cierre, pero no es una finalización que cuente para el gasto
        assertNull(orden.getFinalizacionRecibidaEn());
    }

    @Test
    void alReabrirUnaOtFinalizada_finalizacionRecibidaEnVuelveANull() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setEstado(finalizada);
        orden.setFechaFinalizacion(java.time.LocalDateTime.now().minusHours(2));
        orden.setFinalizacionRecibidaEn(java.time.LocalDateTime.now().minusHours(1));
        when(ordenRepository.findById(7L)).thenReturn(Optional.of(orden));
        when(estadoRepository.findById(3L)).thenReturn(Optional.of(enCurso));
        when(transicionRepository.existsByOrigenIdAndDestinoId(4L, 3L)).thenReturn(true);
        lenient().when(ordenRepository.save(any(OrdenTrabajo.class))).thenAnswer(i -> i.getArgument(0));

        service.cambiarEstado(7L, new CambioEstadoRequestDTO(3L), ENCARGADO);

        assertNull(orden.getFechaFinalizacion());
        assertNull(orden.getFinalizacionRecibidaEn());
    }

    // ===================== terminadoEn: la hora que escribió la persona =====================

    private static CambioEstadoRequestDTO finalizarCon(java.time.OffsetDateTime terminadoEn) {
        return new CambioEstadoRequestDTO(4L, null, null, null, terminadoEn);
    }

    @Test
    void siVienenTerminadoEnYHechoEn_ganaTerminadoEn() {
        // El capataz terminó a la mañana (hace 6 h) y cargó a la tarde (hace 1 h): vale cuándo terminó
        java.time.OffsetDateTime terminadoEn = haceHoras(6);
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);

        OrdenTrabajo guardada = guardadaAlCambiar(orden, finalizada, finalizarCon(terminadoEn), haceHoras(1));

        java.time.LocalDateTime esperada = java.time.LocalDateTime.ofInstant(terminadoEn.toInstant(), java.time.ZoneId.systemDefault());
        assertEquals(esperada, guardada.getFechaFinalizacion());
        assertEquals(esperada, eventoAnotado().getFecha());
    }

    @Test
    void unTerminadoEnFuturoSeRechazaYNoSeGuardaNada() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);

        DatoInvalidoException error = assertThrows(DatoInvalidoException.class,
                () -> pasarA(orden, finalizarCon(java.time.OffsetDateTime.now().plusHours(2)), finalizada));

        assertEquals("terminadoEn", error.getCampo());
        assertSame(enCurso, orden.getEstado());
        verify(ordenRepository, never()).save(any());
        verify(eventoRepository, never()).save(any());
    }

    @Test
    void unTerminadoEnAnteriorALaCreacionDeLaOrdenSeRechaza() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setFechaCreacion(java.time.LocalDateTime.now().minusHours(2));

        DatoInvalidoException error = assertThrows(DatoInvalidoException.class,
                () -> pasarA(orden, finalizarCon(haceHoras(5)), finalizada));

        assertEquals("terminadoEn", error.getCampo());
        verify(ordenRepository, never()).save(any());
        verify(eventoRepository, never()).save(any());
    }

    @Test
    void unTerminadoEnIgualALaCreacionDeLaOrdenSeAcepta() {
        // El borde no es un error: una orden se puede crear y cerrar en el mismo instante.
        // Se parte de un OffsetDateTime y se deriva la fecha de creación de él, para que sean idénticos.
        java.time.OffsetDateTime terminadoEn = haceHoras(3);
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setFechaCreacion(java.time.LocalDateTime.ofInstant(terminadoEn.toInstant(), java.time.ZoneId.systemDefault()));

        OrdenTrabajo guardada = guardadaAlCambiar(orden, finalizada, finalizarCon(terminadoEn), null);

        assertEquals(orden.getFechaCreacion(), guardada.getFechaFinalizacion());
    }

    @Test
    void unTerminadoEnEnUnCambioQueNoEsCierreSeRechaza() {
        EstadoOrden pendiente = estado(1L, "Pendiente", false);
        OrdenTrabajo orden = ordenEnCurso("CALLE", true);
        orden.setEstado(pendiente);
        when(ordenRepository.findById(7L)).thenReturn(Optional.of(orden));
        when(estadoRepository.findById(3L)).thenReturn(Optional.of(enCurso));
        when(transicionRepository.existsByOrigenIdAndDestinoId(1L, 3L)).thenReturn(true);

        DatoInvalidoException error = assertThrows(DatoInvalidoException.class,
                () -> service.cambiarEstado(7L, new CambioEstadoRequestDTO(3L, null, null, null, haceHoras(2)), ENCARGADO));

        assertEquals("terminadoEn", error.getCampo());
        verify(ordenRepository, never()).save(any());
        verify(eventoRepository, never()).save(any());
    }

    @Test
    void unTerminadoEnAlCancelarSeRechaza() {
        OrdenTrabajo orden = ordenEnCurso("CALLE", false);

        DatoInvalidoException error = assertThrows(DatoInvalidoException.class,
                () -> pasarA(orden, new CambioEstadoRequestDTO(5L, null, null, null, haceHoras(2)), cancelada));

        assertEquals("terminadoEn", error.getCampo());
        verify(ordenRepository, never()).save(any());
    }
}
