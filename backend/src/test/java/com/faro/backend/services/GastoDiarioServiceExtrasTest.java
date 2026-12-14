package com.faro.backend.services;

import com.faro.backend.dto.GastoExtraRequestDTO;
import com.faro.backend.dto.GastoExtraSinSenalDTO;
import com.faro.backend.exceptions.DatoInvalidoException;
import com.faro.backend.exceptions.OperacionNoPermitidaException;
import com.faro.backend.exceptions.RecursoNoEncontradoException;
import com.faro.backend.exceptions.SinPermisoException;
import com.faro.backend.models.CierreDiario;
import com.faro.backend.models.GastoExtra;
import com.faro.backend.models.RolUsuario;
import com.faro.backend.models.Usuario;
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
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Los gastos extra del servicio del día: quién puede cargar y borrar, y la carga sin señal. Todo con mocks y reloj fijo. */
@ExtendWith(MockitoExtension.class)
class GastoDiarioServiceExtrasTest {

    private static final ZoneId ART = ZoneId.of("America/Argentina/Buenos_Aires");
    private static final LocalDate HOY = LocalDate.of(2026, 12, 11);
    private static final LocalDate AYER = LocalDate.of(2026, 12, 10);
    private static final UUID COMANDA = UUID.fromString("3f2b8c1e-7a4d-4e8b-9c1f-2a6d5e4b3c21");

    @Mock private OrdenTrabajoRepository ordenRepository;
    @Mock private GastoExtraRepository extraRepository;
    @Mock private CierreDiarioRepository cierreRepository;
    @Mock private PlatformTransactionManager transactionManager;

    // Son las 20:00 del 11/12 en Argentina, con el servidor en UTC (23:00)
    private static final Instant AHORA = LocalDateTime.parse("2026-12-11T20:00:00").atZone(ART).toInstant();
    private final GastoDiarioService service() {
        return new GastoDiarioService(Clock.fixed(AHORA, ZoneId.of("UTC")), ordenRepository, extraRepository,
                cierreRepository, transactionManager);
    }

    private static Usuario usuario(Long id, RolUsuario rol, Long cuadrillaId) {
        Usuario u = new Usuario("Carlos", "Rodríguez", "c@faro.ar", "x", rol, cuadrillaId, true);
        u.setId(id);
        return u;
    }

    private final Usuario capataz = usuario(5L, RolUsuario.CAPATAZ_CUADRILLA, 2L);
    private final Usuario encargado = usuario(1L, RolUsuario.ENCARGADO_CORRALON, null);

    private static GastoExtra extraDe(Long usuarioId, LocalDate fecha) {
        GastoExtra g = new GastoExtra();
        g.setId(9L);
        g.setUsuarioId(usuarioId);
        g.setFecha(fecha);
        g.setCreadoEn(LocalDateTime.of(2026, 12, 11, 10, 0));
        g.setConcepto("Nafta");
        g.setMonto(new BigDecimal("100"));
        return g;
    }

    private GastoExtra guardado() {
        ArgumentCaptor<GastoExtra> g = ArgumentCaptor.forClass(GastoExtra.class);
        verify(extraRepository).save(g.capture());
        return g.getValue();
    }

    // ===================== Cargar con señal =====================

    @Test
    void elCapatazSiempreCargaEnHoyAunqueMandeOtraFecha() {
        when(extraRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        service().crearExtra(new GastoExtraRequestDTO("Nafta", new BigDecimal("500"), AYER), capataz);

        GastoExtra g = guardado();
        assertEquals(HOY, g.getFecha());
        assertEquals(5L, g.getUsuarioId());
        assertEquals(2L, g.getCuadrillaId());
        assertEquals("Carlos Rodríguez", g.getCargadoPor());
        assertEquals(LocalDateTime.of(2026, 12, 11, 23, 0), g.getCreadoEn()); // hora del servidor (UTC) con el reloj fijo
    }

    @Test
    void elConceptoSeGuardaSinEspaciosDeLosCostados() {
        when(extraRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        service().crearExtra(new GastoExtraRequestDTO("  Nafta del camión  ", new BigDecimal("500"), null), encargado);

        assertEquals("Nafta del camión", guardado().getConcepto());
    }

    @Test
    void elEncargadoSinFechaCargaEnHoy() {
        when(extraRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        service().crearExtra(new GastoExtraRequestDTO("Nafta", new BigDecimal("500"), null), encargado);

        assertEquals(HOY, guardado().getFecha());
        assertNull(guardado().getCuadrillaId());
    }

    @Test
    void elEncargadoConFechaFuturaEsUnDatoInvalido() {
        assertThrows(DatoInvalidoException.class, () -> service().crearExtra(
                new GastoExtraRequestDTO("Nafta", new BigDecimal("500"), HOY.plusDays(1)), encargado));
        verify(extraRepository, never()).save(any());
    }

    @Test
    void elEncargadoPuedeCargarEnUnDiaCerradoYQuedaTardio() {
        CierreDiario cierre = new CierreDiario();
        cierre.setCerradoEn(LocalDateTime.of(2026, 12, 10, 3, 0));
        when(cierreRepository.findByFecha(AYER)).thenReturn(Optional.of(cierre));
        when(extraRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        DiaDeGasto.ExtraDelDia resultado = service().crearExtra(
                new GastoExtraRequestDTO("Nafta", new BigDecimal("500"), AYER), encargado);

        assertEquals(AYER, resultado.extra().getFecha());
        assertTrue(resultado.tardio());
    }

    @Test
    void misExtrasSonLosDeHoyDeEsaPersona() {
        GastoExtra mio = extraDe(5L, HOY);
        when(extraRepository.findByFechaAndUsuarioIdOrderByCreadoEnAsc(HOY, 5L)).thenReturn(List.of(mio));

        List<DiaDeGasto.ExtraDelDia> lista = service().misExtras(capataz);

        assertEquals(1, lista.size());
        assertFalse(lista.get(0).tardio());
    }

    // ===================== Borrar =====================

    @Test
    void borrarUnExtraQueNoExisteEs404() {
        when(extraRepository.findById(9L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> service().borrarExtra(9L, encargado));
    }

    @Test
    void elCapatazNoPuedeBorrarElExtraDeOtro() {
        when(extraRepository.findById(9L)).thenReturn(Optional.of(extraDe(77L, HOY)));

        assertThrows(SinPermisoException.class, () -> service().borrarExtra(9L, capataz));
        verify(extraRepository, never()).delete(any());
    }

    @Test
    void elCapatazNoPuedeBorrarSuExtraSiElDiaEstaCerrado() {
        when(extraRepository.findById(9L)).thenReturn(Optional.of(extraDe(5L, AYER)));
        when(cierreRepository.existsByFecha(AYER)).thenReturn(true);

        assertThrows(OperacionNoPermitidaException.class, () -> service().borrarExtra(9L, capataz));
        verify(extraRepository, never()).delete(any());
    }

    @Test
    void elCapatazBorraSuExtraConElDiaAbierto() {
        GastoExtra suyo = extraDe(5L, HOY);
        when(extraRepository.findById(9L)).thenReturn(Optional.of(suyo));

        service().borrarExtra(9L, capataz);

        verify(extraRepository).delete(suyo);
    }

    @Test
    void elEncargadoBorraCualquieraAunqueElDiaEstéCerrado() {
        GastoExtra ajeno = extraDe(77L, AYER);
        when(extraRepository.findById(9L)).thenReturn(Optional.of(ajeno));

        service().borrarExtra(9L, encargado);

        verify(extraRepository).delete(ajeno);
    }

    // ===================== Sin señal =====================

    private static GastoExtraSinSenalDTO sinSenal(OffsetDateTime hechoEn) {
        return new GastoExtraSinSenalDTO(hechoEn, " Nafta ", new BigDecimal("500"));
    }

    private GastoExtra guardadoSinSenal() {
        ArgumentCaptor<GastoExtra> g = ArgumentCaptor.forClass(GastoExtra.class);
        verify(extraRepository).saveAndFlush(g.capture());
        return g.getValue();
    }

    @Test
    void sinSenalConHechoEnDeAyer_elGastoEsDeAyer() {
        when(extraRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        OffsetDateTime hechoEn = OffsetDateTime.parse("2026-12-10T15:00:00-03:00");

        service().crearExtraSinSenal(COMANDA, sinSenal(hechoEn), capataz);

        GastoExtra g = guardadoSinSenal();
        assertEquals(AYER, g.getFecha());
        assertEquals(hechoEn, g.getHechoEn());
        assertEquals(COMANDA, g.getOperacionId());
        assertEquals("Nafta", g.getConcepto());
    }

    @Test
    void sinSenalElDiaEsElDeArgentinaAunqueEnUtcYaSeaOtro() {
        when(extraRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        // 23:30 ART del 10/12 = 02:30Z del 11/12
        service().crearExtraSinSenal(COMANDA, sinSenal(OffsetDateTime.parse("2026-12-11T02:30:00Z")), capataz);

        assertEquals(AYER, guardadoSinSenal().getFecha());
    }

    @Test
    void sinSenalConHechoEnFuturoOSinElSeUsaHoy() {
        when(extraRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        service().crearExtraSinSenal(COMANDA, sinSenal(OffsetDateTime.parse("2026-12-13T10:00:00-03:00")), capataz);

        GastoExtra g = guardadoSinSenal();
        assertEquals(HOY, g.getFecha());
        assertNull(g.getHechoEn()); // un reloj adelantado no se cree
    }

    @Test
    void sinSenalSinHechoEnSeUsaHoy() {
        when(extraRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        service().crearExtraSinSenal(COMANDA, sinSenal(null), capataz);

        assertEquals(HOY, guardadoSinSenal().getFecha());
    }

    @Test
    void sinSenalEnUnDiaCerradoEntraComoTardio() {
        CierreDiario cierre = new CierreDiario();
        cierre.setCerradoEn(LocalDateTime.of(2026, 12, 10, 3, 0));
        when(cierreRepository.findByFecha(AYER)).thenReturn(Optional.of(cierre));
        when(extraRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        DiaDeGasto.ExtraDelDia r = service().crearExtraSinSenal(COMANDA,
                sinSenal(OffsetDateTime.parse("2026-12-10T15:00:00-03:00")), capataz);

        assertTrue(r.tardio());
    }

    @Test
    void laMismaComandaDelMismoUsuarioNoDuplica() {
        GastoExtra yaEstaba = extraDe(5L, HOY);
        when(extraRepository.findByOperacionId(COMANDA)).thenReturn(Optional.of(yaEstaba));

        DiaDeGasto.ExtraDelDia r = service().crearExtraSinSenal(COMANDA, sinSenal(null), capataz);

        assertSame(yaEstaba, r.extra());
        verify(extraRepository, never()).saveAndFlush(any());
    }

    @Test
    void laMismaComandaDeOtroUsuarioEsUnConflicto() {
        when(extraRepository.findByOperacionId(COMANDA)).thenReturn(Optional.of(extraDe(77L, HOY)));

        assertThrows(OperacionNoPermitidaException.class,
                () -> service().crearExtraSinSenal(COMANDA, sinSenal(null), capataz));
        verify(extraRepository, never()).saveAndFlush(any());
    }

    @Test
    void siDosReintentosChocan_seDevuelveElQueQuedoGuardado() {
        GastoExtra ganador = extraDe(5L, HOY);
        when(extraRepository.findByOperacionId(COMANDA)).thenReturn(Optional.empty(), Optional.of(ganador));
        when(extraRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("operacion repetida"));

        DiaDeGasto.ExtraDelDia r = service().crearExtraSinSenal(COMANDA, sinSenal(null), capataz);

        assertSame(ganador, r.extra());
    }

    // ===================== Cierre perezoso =====================

    @Test
    void unErrorEnElCierrePerezosoNoHaceFallarElPedido() {
        when(ordenRepository.fechasDeFinalizacionAntesDe(any())).thenThrow(new IllegalStateException("la base no responde"));

        assertDoesNotThrow(() -> service().cerrarDiasPendientesSinFallar());
    }
}
