package com.faro.backend.services;

import com.faro.backend.exceptions.DatoInvalidoException;
import com.faro.backend.exceptions.OperacionNoPermitidaException;
import com.faro.backend.models.*;
import com.faro.backend.repositories.CierreDiarioRepository;
import com.faro.backend.repositories.GastoExtraRepository;
import com.faro.backend.repositories.OrdenTrabajoRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Tests del gasto del día. Los repositories son mocks y el reloj es fijo: no se usa la base ni la hora real. */
@ExtendWith(MockitoExtension.class)
class GastoDiarioServiceTest {

    private static final ZoneId UTC = ZoneId.of("UTC");
    private static final ZoneId ART = ZoneId.of("America/Argentina/Buenos_Aires");
    private static final LocalDate DIA_11 = LocalDate.of(2026, 12, 11);
    private static final LocalDate DIA_12 = LocalDate.of(2026, 12, 12);

    @Mock private OrdenTrabajoRepository ordenRepository;
    @Mock private GastoExtraRepository extraRepository;
    @Mock private CierreDiarioRepository cierreRepository;
    @Mock private PlatformTransactionManager transactionManager;

    private final EstadoOrden finalizada = estado("Finalizada");
    private final EstadoOrden cancelada = estado("Cancelada");

    private static EstadoOrden estado(String nombre) {
        return new EstadoOrden(nombre, "#000000", false, true, 4);
    }

    /** El servidor está en la zona dada y son las 'ahora' (un instante, escrito en hora de Argentina). */
    private GastoDiarioService servicio(ZoneId zonaServidor, String ahoraArt) {
        Instant ahora = LocalDateTime.parse(ahoraArt).atZone(ART).toInstant();
        return new GastoDiarioService(Clock.fixed(ahora, zonaServidor), ordenRepository, extraRepository,
                cierreRepository, transactionManager);
    }

    private OrdenTrabajo orden(EstadoOrden estado, String gastoReal, String aproximado,
                               LocalDateTime recibidaEn) {
        OrdenTrabajo o = new OrdenTrabajo();
        o.setEstado(estado);
        o.setGastoReal(gastoReal == null ? null : new BigDecimal(gastoReal));
        o.setMontoAproximado(aproximado == null ? null : new BigDecimal(aproximado));
        o.setFinalizacionRecibidaEn(recibidaEn);
        return o;
    }

    private static GastoExtra extra(String monto, LocalDateTime creadoEn) {
        GastoExtra g = new GastoExtra();
        g.setMonto(new BigDecimal(monto));
        g.setCreadoEn(creadoEn);
        return g;
    }

    private static CierreDiario cierre(LocalDate fecha, LocalDateTime cerradoEn, String ordenes, String extras) {
        CierreDiario c = new CierreDiario();
        c.setFecha(fecha);
        c.setCerradoEn(cerradoEn);
        c.setForma(CierreDiario.FORMA_AUTOMATICO);
        c.setTotalOrdenesAlCerrar(new BigDecimal(ordenes));
        c.setTotalExtrasAlCerrar(new BigDecimal(extras));
        return c;
    }

    private static LocalDateTime art(String fechaHora, ZoneId zonaServidor) {
        return LocalDateTime.parse(fechaHora).atZone(ART).withZoneSameInstant(zonaServidor).toLocalDateTime();
    }

    // ===================== Qué día es cada OT (zona horaria) =====================

    private void ordenesDelDiaSegunElRango(ZoneId zonaServidor) {
        // OT A: finalizada a las 23:30 ART del 11/12. OT B: a las 00:30 ART del 12/12.
        OrdenTrabajo a = orden(finalizada, "100", null, null);
        a.setFechaFinalizacion(art("2026-12-11T23:30:00", zonaServidor));
        OrdenTrabajo b = orden(finalizada, "200", null, null);
        b.setFechaFinalizacion(art("2026-12-12T00:30:00", zonaServidor));
        // El mock hace lo que haría la base: devuelve las del rango [desde, hasta)
        when(ordenRepository.finalizadasEntre(any(), any())).thenAnswer(inv -> {
            LocalDateTime desde = inv.getArgument(0);
            LocalDateTime hasta = inv.getArgument(1);
            return List.of(a, b).stream()
                    .filter(o -> !o.getFechaFinalizacion().isBefore(desde) && o.getFechaFinalizacion().isBefore(hasta))
                    .toList();
        });
    }

    private void verificarLasDosHoras(ZoneId zonaServidor) {
        ordenesDelDiaSegunElRango(zonaServidor);
        GastoDiarioService service = servicio(zonaServidor, "2026-12-11T20:00:00"); // hoy = 11/12

        DiaDeGasto del11 = service.calcularDia(DIA_11);
        DiaDeGasto del12 = service.calcularDia(DIA_12);

        assertEquals(0, new BigDecimal("100").compareTo(del11.total())); // 23:30 ART cuenta para el 11
        assertEquals(0, new BigDecimal("200").compareTo(del12.total())); // 00:30 ART cuenta para el 12
    }

    @Test
    void conElServidorEnUtc_las2330ArtCuentanParaElDiaAnteriorYLas0030ParaElSiguiente() {
        verificarLasDosHoras(UTC);
    }

    @Test
    void conElServidorEnArt_las2330ArtCuentanParaElDiaAnteriorYLas0030ParaElSiguiente() {
        verificarLasDosHoras(ART);
    }

    @Test
    void elRangoDelDiaConElServidorEnUtcVaDeLas0300ALas0300() {
        servicio(UTC, "2026-12-11T20:00:00").calcularDia(DIA_11);

        verify(ordenRepository).finalizadasEntre(LocalDateTime.of(2026, 12, 11, 3, 0), LocalDateTime.of(2026, 12, 12, 3, 0));
    }

    @Test
    void elRangoDelDiaConElServidorEnArtVaDeMedianocheAMedianoche() {
        servicio(ART, "2026-12-11T20:00:00").calcularDia(DIA_11);

        verify(ordenRepository).finalizadasEntre(LocalDateTime.of(2026, 12, 11, 0, 0), LocalDateTime.of(2026, 12, 12, 0, 0));
    }

    @Test
    void hoyEsElDiaDeArgentinaAunqueEnUtcYaSeaOtro() {
        // 23:30 ART del 11/12 = 02:30 UTC del 12/12
        assertEquals(DIA_11, servicio(UTC, "2026-12-11T23:30:00").hoy());
    }

    // ===================== Cuánto gastó cada OT =====================

    @Test
    void elGastoRealGanaAlMontoAproximadoYSiNoHayNingunoSumaCeroSinGastoInformado() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(
                orden(finalizada, "300", "500", null),
                orden(finalizada, null, "500", null),
                orden(finalizada, null, null, null)));

        DiaDeGasto dia = servicio(ART, "2026-12-11T20:00:00").calcularDia(DIA_11);

        assertEquals(new BigDecimal("300"), dia.ordenes().get(0).gasto());
        assertTrue(dia.ordenes().get(0).gastoInformado());
        assertEquals(new BigDecimal("500"), dia.ordenes().get(1).gasto());
        assertEquals(BigDecimal.ZERO, dia.ordenes().get(2).gasto());
        assertFalse(dia.ordenes().get(2).gastoInformado());
        assertEquals(0, new BigDecimal("800").compareTo(dia.totalOrdenes()));
    }

    @Test
    void lasCanceladasNoCuentan() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(
                orden(finalizada, "300", null, null), orden(cancelada, "999", null, null)));

        DiaDeGasto dia = servicio(ART, "2026-12-11T20:00:00").calcularDia(DIA_11);

        assertEquals(1, dia.ordenes().size());
        assertEquals(0, new BigDecimal("300").compareTo(dia.totalOrdenes()));
    }

    @Test
    void elTotalSumaLasOtYLosExtras() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(orden(finalizada, "300", null, null)));
        when(extraRepository.findByFechaOrderByCreadoEnAsc(DIA_11)).thenReturn(List.of(
                extra("50", LocalDateTime.of(2026, 12, 11, 9, 0)), extra("25.50", LocalDateTime.of(2026, 12, 11, 10, 0))));

        DiaDeGasto dia = servicio(ART, "2026-12-11T20:00:00").calcularDia(DIA_11);

        assertEquals(0, new BigDecimal("75.50").compareTo(dia.totalExtras()));
        assertEquals(0, new BigDecimal("375.50").compareTo(dia.total()));
        assertNull(dia.cierre());
        assertNull(dia.totalAlCerrar());
        assertNull(dia.ajustesPosteriores());
    }

    // ===================== Tardías y ajustes =====================

    @Test
    void lasQueLlegaronDespuesDelCierreSonTardiasYSeCalculanLosAjustes() {
        LocalDateTime cerradoEn = LocalDateTime.of(2026, 12, 12, 0, 0);
        when(cierreRepository.findByFecha(DIA_11)).thenReturn(Optional.of(cierre(DIA_11, cerradoEn, "300", "50")));
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(
                orden(finalizada, "300", null, cerradoEn.minusHours(1)),   // llegó antes: no es tardía
                orden(finalizada, "100", null, cerradoEn.plusHours(8)),    // llegó después: tardía
                orden(finalizada, "10", null, null)));                     // vieja, no se sabe: no es tardía
        when(extraRepository.findByFechaOrderByCreadoEnAsc(DIA_11)).thenReturn(List.of(
                extra("50", cerradoEn.minusHours(2)), extra("20", cerradoEn.plusHours(1))));

        DiaDeGasto dia = servicio(ART, "2026-12-12T09:00:00").calcularDia(DIA_11);

        assertFalse(dia.ordenes().get(0).tardia());
        assertTrue(dia.ordenes().get(1).tardia());
        assertFalse(dia.ordenes().get(2).tardia());
        assertFalse(dia.extras().get(0).tardio());
        assertTrue(dia.extras().get(1).tardio());
        assertEquals(0, new BigDecimal("480").compareTo(dia.total()));
        assertEquals(0, new BigDecimal("350").compareTo(dia.totalAlCerrar()));
        assertEquals(0, new BigDecimal("130").compareTo(dia.ajustesPosteriores()));
    }

    @Test
    void siSeBorroUnExtraDespuesDelCierre_elAjusteEsNegativo() {
        when(cierreRepository.findByFecha(DIA_11)).thenReturn(Optional.of(
                cierre(DIA_11, LocalDateTime.of(2026, 12, 12, 0, 0), "0", "50")));

        DiaDeGasto dia = servicio(ART, "2026-12-12T09:00:00").calcularDia(DIA_11);

        assertEquals(0, new BigDecimal("-50").compareTo(dia.ajustesPosteriores()));
    }

    // ===================== Cierre manual =====================

    @Test
    void cerrarUnDiaFuturoEsUnDatoInvalido() {
        assertThrows(DatoInvalidoException.class,
                () -> servicio(ART, "2026-12-11T20:00:00").cerrarManual(DIA_12, "Carlos"));
        verify(cierreRepository, never()).saveAndFlush(any());
    }

    @Test
    void cerrarUnDiaYaCerradoEsUnConflicto() {
        when(cierreRepository.existsByFecha(DIA_11)).thenReturn(true);

        assertThrows(OperacionNoPermitidaException.class,
                () -> servicio(ART, "2026-12-11T20:00:00").cerrarManual(DIA_11, "Carlos"));
        verify(cierreRepository, never()).saveAndFlush(any());
    }

    @Test
    void siOtroLoCerroJustoAntes_laFechaRepetidaSeTraduceAConflicto() {
        when(cierreRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("fecha repetida"));

        assertThrows(OperacionNoPermitidaException.class,
                () -> servicio(ART, "2026-12-11T20:00:00").cerrarManual(DIA_11, "Carlos"));
    }

    @Test
    void cerrarHoyGuardaFormaManualConNombreHoraYFotoDeLosTotales() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(orden(finalizada, "300", null, null)));
        when(extraRepository.findByFechaOrderByCreadoEnAsc(DIA_11)).thenReturn(List.of(
                extra("50", LocalDateTime.of(2026, 12, 11, 9, 0))));
        when(cierreRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        CierreDiario guardado = servicio(UTC, "2026-12-11T18:40:00").cerrarManual(DIA_11, "Carlos");

        assertEquals(DIA_11, guardado.getFecha());
        assertEquals(CierreDiario.FORMA_MANUAL, guardado.getForma());
        assertEquals("Carlos", guardado.getCerradoPor());
        assertEquals(LocalDateTime.of(2026, 12, 11, 21, 40), guardado.getCerradoEn()); // 18:40 ART en un servidor UTC
        assertEquals(0, new BigDecimal("300").compareTo(guardado.getTotalOrdenesAlCerrar()));
        assertEquals(0, new BigDecimal("50").compareTo(guardado.getTotalExtrasAlCerrar()));
    }

    @Test
    void unDiaSinMovimientoSePuedeCerrarAManoConTotalesEnCero() {
        when(cierreRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        CierreDiario guardado = servicio(ART, "2026-12-11T20:00:00").cerrarManual(DIA_11, "Carlos");

        assertEquals(0, BigDecimal.ZERO.compareTo(guardado.getTotalOrdenesAlCerrar()));
        assertEquals(0, BigDecimal.ZERO.compareTo(guardado.getTotalExtrasAlCerrar()));
    }

    // ===================== Cierre automático =====================

    @Test
    void elCierreAutomaticoGuardaMedianocheDelDiaSiguienteAunqueElPedidoLlegueA_las8() {
        LocalDateTime medianoche = LocalDateTime.of(2026, 12, 12, 3, 0); // 00:00 ART en un servidor UTC
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(
                orden(finalizada, "300", null, medianoche.minusHours(1)),   // llegó antes de medianoche
                orden(finalizada, "100", null, medianoche.plusHours(5)),    // llegó a las 5 (UTC 08:00): ajuste
                orden(finalizada, "7", null, null)));                       // vieja sin dato: cuenta
        when(extraRepository.findByFechaOrderByCreadoEnAsc(DIA_11)).thenReturn(List.of(
                extra("50", medianoche.minusHours(2)), extra("20", medianoche.plusHours(1))));
        ArgumentCaptor<CierreDiario> guardado = ArgumentCaptor.forClass(CierreDiario.class);
        when(cierreRepository.saveAndFlush(guardado.capture())).thenAnswer(i -> i.getArgument(0));

        boolean cerro = servicio(UTC, "2026-12-12T08:00:00").cerrarAutomaticamente(DIA_11);

        assertTrue(cerro);
        CierreDiario c = guardado.getValue();
        assertEquals(CierreDiario.FORMA_AUTOMATICO, c.getForma());
        assertNull(c.getCerradoPor());
        assertEquals(medianoche, c.getCerradoEn());
        assertEquals(0, new BigDecimal("307").compareTo(c.getTotalOrdenesAlCerrar())); // sin las 100 que llegaron tarde
        assertEquals(0, new BigDecimal("50").compareTo(c.getTotalExtrasAlCerrar()));   // sin los 20 de después
    }

    @Test
    void calcularUnDiaViejoSinCierreYConMovimientoLoCierraAntes() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(orden(finalizada, "300", null, null)));
        when(cierreRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        servicio(ART, "2026-12-12T08:00:00").calcularDia(DIA_11);

        verify(cierreRepository).saveAndFlush(any());
    }

    @Test
    void calcularUnDiaViejoSinMovimientoNoCreaFila() {
        servicio(ART, "2026-12-12T08:00:00").calcularDia(DIA_11);

        verify(cierreRepository, never()).saveAndFlush(any());
    }

    @Test
    void calcularHoyNoCierraNada() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(orden(finalizada, "300", null, null)));

        servicio(ART, "2026-12-11T20:00:00").calcularDia(DIA_11);

        verify(cierreRepository, never()).saveAndFlush(any());
    }

    // ===================== Días pendientes =====================

    @Test
    void cerrarDiasPendientes_cierraSoloLosDiasAnterioresConMovimientoYSinCierre() {
        GastoDiarioService service = servicio(UTC, "2026-12-12T12:00:00"); // hoy = 12/12
        when(ordenRepository.fechasDeFinalizacionAntesDe(any())).thenReturn(List.of(
                LocalDateTime.of(2026, 12, 10, 15, 0),   // 10/12 (ya cerrado)
                LocalDateTime.of(2026, 12, 12, 2, 30),   // 23:30 ART del 11/12: cuenta para el 11
                LocalDateTime.of(2026, 12, 11, 20, 0))); // otra del 11/12: no repite el día
        when(extraRepository.fechasConGastosAntesDe(DIA_12)).thenReturn(List.of(LocalDate.of(2026, 12, 9)));
        when(cierreRepository.fechasCerradasAntesDe(DIA_12)).thenReturn(List.of(LocalDate.of(2026, 12, 10)));
        when(cierreRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        int cerrados = service.cerrarDiasPendientes();

        assertEquals(2, cerrados);
        ArgumentCaptor<CierreDiario> guardados = ArgumentCaptor.forClass(CierreDiario.class);
        verify(cierreRepository, times(2)).saveAndFlush(guardados.capture());
        assertEquals(List.of(LocalDate.of(2026, 12, 9), DIA_11),
                guardados.getAllValues().stream().map(CierreDiario::getFecha).toList()); // y no el 12 (hoy)
        // La consulta de OT pide solo lo anterior al comienzo de hoy (00:00 ART = 03:00 UTC)
        verify(ordenRepository).fechasDeFinalizacionAntesDe(LocalDateTime.of(2026, 12, 12, 3, 0));
    }

    @Test
    void cerrarDiasPendientes_esIdempotenteElMismoDia() {
        GastoDiarioService service = servicio(ART, "2026-12-12T12:00:00");

        service.cerrarDiasPendientes();
        int segunda = service.cerrarDiasPendientes();

        assertEquals(0, segunda);
        verify(ordenRepository, times(1)).fechasDeFinalizacionAntesDe(any()); // la segunda no consulta de nuevo
        verify(cierreRepository, times(1)).fechasCerradasAntesDe(any());
    }

    @Test
    void cerrarDiasPendientes_sinMovimientoNoCreaFilas() {
        assertEquals(0, servicio(ART, "2026-12-12T12:00:00").cerrarDiasPendientes());

        verify(cierreRepository, never()).saveAndFlush(any());
    }

    @Test
    void cerrarDiasPendientes_unaFechaRepetidaNoCortaLosDemasDias() {
        when(extraRepository.fechasConGastosAntesDe(DIA_12)).thenReturn(List.of(
                LocalDate.of(2026, 12, 9), LocalDate.of(2026, 12, 10), DIA_11));
        when(cierreRepository.saveAndFlush(any())).thenAnswer(inv -> {
            CierreDiario c = inv.getArgument(0);
            if (c.getFecha().equals(LocalDate.of(2026, 12, 10))) {
                throw new DataIntegrityViolationException("fecha repetida"); // otro ya lo cerró
            }
            return c;
        });

        int cerrados = servicio(ART, "2026-12-12T12:00:00").cerrarDiasPendientes();

        assertEquals(2, cerrados);
        verify(cierreRepository, times(3)).saveAndFlush(any());
    }

    @Test
    void alCambiarElDia_cerrarDiasPendientesVuelveARevisar() {
        // Dos servicios distintos no comparten memoria; acá se prueba con el reloj que avanza
        Instant[] ahora = {LocalDateTime.parse("2026-12-12T12:00:00").atZone(ART).toInstant()};
        Clock reloj = new Clock() {
            @Override public ZoneId getZone() { return ART; }
            @Override public Clock withZone(ZoneId zone) { return this; }
            @Override public Instant instant() { return ahora[0]; }
        };
        GastoDiarioService service = new GastoDiarioService(reloj, ordenRepository, extraRepository, cierreRepository,
                transactionManager);

        service.cerrarDiasPendientes();
        ahora[0] = LocalDateTime.parse("2026-12-13T00:01:00").atZone(ART).toInstant();
        service.cerrarDiasPendientes();

        verify(ordenRepository, times(2)).fechasDeFinalizacionAntesDe(any());
    }
}
