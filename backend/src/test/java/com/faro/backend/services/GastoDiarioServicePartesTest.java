package com.faro.backend.services;

import com.faro.backend.exceptions.RangoReporteInvalidoException;
import com.faro.backend.models.*;
import com.faro.backend.repositories.CierreDiarioRepository;
import com.faro.backend.repositories.GastoExtraRepository;
import com.faro.backend.repositories.OrdenTrabajoRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Los partes diarios: tres consultas para todo el período, agrupadas por día de Argentina. Con mocks y reloj fijo. */
@ExtendWith(MockitoExtension.class)
class GastoDiarioServicePartesTest {

    private static final ZoneId UTC = ZoneId.of("UTC");
    private static final ZoneId ART = ZoneId.of("America/Argentina/Buenos_Aires");
    private static final LocalDate D10 = LocalDate.of(2026, 12, 10);
    private static final LocalDate D11 = LocalDate.of(2026, 12, 11);
    private static final LocalDate D12 = LocalDate.of(2026, 12, 12);

    @Mock private OrdenTrabajoRepository ordenRepository;
    @Mock private GastoExtraRepository extraRepository;
    @Mock private CierreDiarioRepository cierreRepository;
    @Mock private PlatformTransactionManager transactionManager;

    private final EstadoOrden finalizada = new EstadoOrden("Finalizada", "#000000", false, true, 4);
    private final EstadoOrden cancelada = new EstadoOrden("Cancelada", "#000000", false, true, 5);

    // Servidor en UTC; son las 08:00 ART del 12/12 (= 11:00 UTC)
    private GastoDiarioService servicio() {
        Instant ahora = LocalDateTime.parse("2026-12-12T08:00:00").atZone(ART).toInstant();
        return new GastoDiarioService(Clock.fixed(ahora, UTC), ordenRepository, extraRepository, cierreRepository,
                transactionManager);
    }

    private OrdenTrabajo orden(EstadoOrden estado, String gasto, String finalizacionArt, LocalDateTime recibida) {
        OrdenTrabajo o = new OrdenTrabajo();
        o.setEstado(estado);
        o.setGastoReal(new BigDecimal(gasto));
        o.setFechaFinalizacion(LocalDateTime.parse(finalizacionArt).atZone(ART).withZoneSameInstant(UTC).toLocalDateTime());
        o.setFinalizacionRecibidaEn(recibida);
        return o;
    }

    private static GastoExtra extra(LocalDate fecha, String monto, LocalDateTime creadoEn) {
        GastoExtra g = new GastoExtra();
        g.setFecha(fecha);
        g.setMonto(new BigDecimal(monto));
        g.setCreadoEn(creadoEn);
        return g;
    }

    private static CierreDiario cierre(LocalDate fecha, String forma, String por, LocalDateTime cerradoEn, String ordenes, String extras) {
        CierreDiario c = new CierreDiario();
        c.setFecha(fecha);
        c.setForma(forma);
        c.setCerradoPor(por);
        c.setCerradoEn(cerradoEn);
        c.setTotalOrdenesAlCerrar(new BigDecimal(ordenes));
        c.setTotalExtrasAlCerrar(new BigDecimal(extras));
        return c;
    }

    private static final LocalDateTime MEDIANOCHE_11 = LocalDateTime.of(2026, 12, 12, 3, 0); // 00:00 ART del 12 en UTC

    @Test
    void lasOtDeLas2330YLas0030ArtCaenEnDiasDistintos_ordenadosDelMasNuevoAlMasViejo() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(
                orden(finalizada, "100", "2026-12-11T23:30:00", null),
                orden(finalizada, "200", "2026-12-12T00:30:00", null)));
        // El 11 ya tiene cierre, el 12 es hoy (abierto)
        when(cierreRepository.findByFechaBetween(any(), any())).thenReturn(List.of(
                cierre(D11, CierreDiario.FORMA_AUTOMATICO, null, MEDIANOCHE_11, "100", "0")));

        List<ParteDiario> partes = servicio().partes(D11, D12, null);

        assertEquals(2, partes.size());
        assertEquals(D12, partes.get(0).fecha());
        assertEquals(0, new BigDecimal("200").compareTo(partes.get(0).total()));
        assertFalse(partes.get(0).cerrado());
        assertNull(partes.get(0).ajustesPosteriores());
        assertEquals(D11, partes.get(1).fecha());
        assertEquals(0, new BigDecimal("100").compareTo(partes.get(1).total()));
        assertEquals(1, partes.get(1).cantidadOrdenes());
        // Una sola consulta de OT para todo el rango, en la zona del servidor (UTC): 03:00 del 11 a 03:00 del 13
        verify(ordenRepository).finalizadasEntre(LocalDateTime.of(2026, 12, 11, 3, 0), LocalDateTime.of(2026, 12, 13, 3, 0));
    }

    @Test
    void losDiasSinMovimientoNoAparecenYLasCanceladasNoCuentan() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(
                orden(cancelada, "999", "2026-12-10T10:00:00", null),
                orden(finalizada, "100", "2026-12-12T09:00:00", null)));

        List<ParteDiario> partes = servicio().partes(D10, D12, null);

        assertEquals(1, partes.size());
        assertEquals(D12, partes.get(0).fecha());
    }

    @Test
    void elCierreManualDeUnDiaVacioApareceConTotalesEnCero() {
        when(cierreRepository.findByFechaBetween(any(), any())).thenReturn(List.of(
                cierre(D10, CierreDiario.FORMA_MANUAL, "Martín Gómez", LocalDateTime.of(2026, 12, 10, 21, 0), "0", "0")));

        List<ParteDiario> partes = servicio().partes(D10, D12, null);

        assertEquals(1, partes.size());
        assertTrue(partes.get(0).cerrado());
        assertEquals("Martín Gómez", partes.get(0).cerradoPor());
        assertEquals(0, BigDecimal.ZERO.compareTo(partes.get(0).total()));
        assertEquals(0, BigDecimal.ZERO.compareTo(partes.get(0).ajustesPosteriores()));
    }

    @Test
    void seCuentanLasTardiasDeOtYExtrasYSeCalculanLosAjustes() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(
                orden(finalizada, "100", "2026-12-11T10:00:00", MEDIANOCHE_11.minusHours(1)),   // a tiempo
                orden(finalizada, "40", "2026-12-11T23:00:00", MEDIANOCHE_11.plusHours(5))));  // llegó tarde
        when(extraRepository.findByFechaBetweenOrderByCreadoEnAsc(any(), any())).thenReturn(List.of(
                extra(D11, "10", MEDIANOCHE_11.plusHours(6))));                                  // extra tardío
        when(cierreRepository.findByFechaBetween(any(), any())).thenReturn(List.of(
                cierre(D11, CierreDiario.FORMA_AUTOMATICO, null, MEDIANOCHE_11, "100", "0")));

        ParteDiario p = servicio().partes(D11, D11, null).get(0);

        assertEquals(2, p.cantidadOrdenes());
        assertEquals(2, p.cantidadTardias());
        assertEquals(0, new BigDecimal("150").compareTo(p.total()));
        assertEquals(0, new BigDecimal("50").compareTo(p.ajustesPosteriores()));
    }

    @Test
    void losDiasPasadosConMovimientoYSinCierreSeCierranYSeVuelvenALeerLosCierres() {
        when(ordenRepository.finalizadasEntre(any(), any())).thenReturn(List.of(
                orden(finalizada, "100", "2026-12-10T10:00:00", null),
                orden(finalizada, "200", "2026-12-12T07:00:00", null))); // hoy: no se cierra
        when(extraRepository.findByFechaBetweenOrderByCreadoEnAsc(any(), any())).thenReturn(List.of(
                extra(D11, "10", LocalDateTime.of(2026, 12, 11, 15, 0))));
        when(cierreRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        when(cierreRepository.findByFechaBetween(any(), any())).thenReturn(List.of(),
                List.of(cierre(D10, CierreDiario.FORMA_AUTOMATICO, null, LocalDateTime.of(2026, 12, 11, 3, 0), "100", "0"),
                        cierre(D11, CierreDiario.FORMA_AUTOMATICO, null, MEDIANOCHE_11, "0", "10")));

        List<ParteDiario> partes = servicio().partes(D10, D12, null);

        ArgumentCaptor<CierreDiario> guardados = ArgumentCaptor.forClass(CierreDiario.class);
        verify(cierreRepository, times(2)).saveAndFlush(guardados.capture());
        assertEquals(List.of(D10, D11), guardados.getAllValues().stream().map(CierreDiario::getFecha).toList());
        verify(cierreRepository, times(2)).findByFechaBetween(any(), any());
        assertEquals(List.of(D12, D11, D10), partes.stream().map(ParteDiario::fecha).toList());
        assertTrue(partes.get(1).cerrado());
        assertFalse(partes.get(0).cerrado());
    }

    @Test
    void desdePosteriorAHastaEs400() {
        assertThrows(RangoReporteInvalidoException.class, () -> servicio().partes(D12, D11, null));
    }

    @Test
    void unRangoDeMasDe366DiasEs400YDe366SeAcepta() {
        LocalDate hasta = LocalDate.of(2026, 12, 12);
        assertThrows(RangoReporteInvalidoException.class, () -> servicio().partes(hasta.minusDays(366), hasta, null));
        assertDoesNotThrow(() -> servicio().partes(hasta.minusDays(365), hasta, null));
    }

    @Test
    void sinNadaElPeriodoEsElMesEnCursoEnHoraDeArgentina() {
        servicio().partes(null, null, null);

        // 1/12 00:00 ART = 03:00 UTC; hasta el 12/12 inclusive
        verify(ordenRepository).finalizadasEntre(LocalDateTime.of(2026, 12, 1, 3, 0), LocalDateTime.of(2026, 12, 13, 3, 0));
    }
}
