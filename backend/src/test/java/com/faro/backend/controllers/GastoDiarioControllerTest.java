package com.faro.backend.controllers;

import com.faro.backend.config.security.SecurityConfig;
import com.faro.backend.config.security.UsuarioDetalles;
import com.faro.backend.exceptions.OperacionNoPermitidaException;
import com.faro.backend.models.CierreDiario;
import com.faro.backend.models.GastoExtra;
import com.faro.backend.services.DiaDeGasto;
import com.faro.backend.services.GastoDiarioService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static com.faro.backend.config.security.UsuariosDePrueba.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** /api/gasto-diario con la seguridad real (@Import(SecurityConfig.class)); el service es un mock. */
@WebMvcTest(GastoDiarioController.class)
@Import(SecurityConfig.class)
class GastoDiarioControllerTest {

    private static final LocalDate HOY = LocalDate.of(2026, 12, 11);
    private static final String JSON_EXTRA = "{ \"concepto\": \"Nafta del camión\", \"monto\": 1500.50 }";

    @Autowired private MockMvc mockMvc;
    @MockitoBean private GastoDiarioService service;

    private static DiaDeGasto diaVacio() {
        return new DiaDeGasto(HOY, null, List.of(), List.of(), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, null, null);
    }

    private static DiaDeGasto.ExtraDelDia extra() {
        GastoExtra g = new GastoExtra();
        g.setId(9L);
        g.setFecha(HOY);
        g.setConcepto("Nafta del camión");
        g.setMonto(new BigDecimal("1500.50"));
        g.setCargadoPor("Carlos Rodríguez");
        g.setCreadoEn(LocalDateTime.of(2026, 12, 11, 10, 0));
        return new DiaDeGasto.ExtraDelDia(g, false);
    }

    private void prepararMocks() {
        when(service.hoy()).thenReturn(HOY);
        when(service.calcularDia(any())).thenReturn(diaVacio());
        when(service.resumenDeHoy()).thenReturn(diaVacio());
        when(service.misExtras(any())).thenReturn(List.of(extra()));
        when(service.crearExtra(any(), any())).thenReturn(extra());
    }

    private static MockHttpServletRequestBuilder conJson(MockHttpServletRequestBuilder pedido, String json) {
        return pedido.contentType(MediaType.APPLICATION_JSON).content(json);
    }

    // ===================== Sin sesión y mesa de entradas =====================

    private List<MockHttpServletRequestBuilder> todosLosPedidos() {
        return List.of(get("/api/gasto-diario"), get("/api/gasto-diario/hoy/resumen"), get("/api/gasto-diario/mis-extras"),
                conJson(post("/api/gasto-diario/extras"), JSON_EXTRA), delete("/api/gasto-diario/extras/9"),
                post("/api/gasto-diario/2026-12-11/cerrar"));
    }

    @Test
    void sinSesionTodoResponde401() throws Exception {
        for (MockHttpServletRequestBuilder pedido : todosLosPedidos()) {
            mockMvc.perform(pedido).andExpect(status().isUnauthorized());
        }
        verifyNoInteractions(service);
    }

    @Test
    void laMesaDeEntradasNoEntraANada_403() throws Exception {
        for (MockHttpServletRequestBuilder pedido : todosLosPedidos()) {
            mockMvc.perform(pedido.with(user(mesaDeEntradas()))).andExpect(status().isForbidden());
        }
        verifyNoInteractions(service);
    }

    // ===================== Capataz: solo carga =====================

    @Test
    void elCapatazNoVeLaCajaNiElResumenNiCierra_403() throws Exception {
        mockMvc.perform(get("/api/gasto-diario").with(user(capataz(1L)))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/gasto-diario/hoy/resumen").with(user(capataz(1L)))).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/gasto-diario/2026-12-11/cerrar").with(user(capataz(1L)))).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test
    void elCapatazCargaYBorraYVeSusExtras() throws Exception {
        prepararMocks();
        UsuarioDetalles capataz = capataz(1L);

        mockMvc.perform(get("/api/gasto-diario/mis-extras").with(user(capataz)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].concepto").value("Nafta del camión"));
        mockMvc.perform(conJson(post("/api/gasto-diario/extras").with(user(capataz)), JSON_EXTRA))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.id").value(9));
        mockMvc.perform(delete("/api/gasto-diario/extras/9").with(user(capataz))).andExpect(status().isNoContent());

        verify(service).borrarExtra(eq(9L), any());
        verify(service, times(3)).cerrarDiasPendientesSinFallar();
    }

    // ===================== Encargado =====================

    @Test
    void elEncargadoVeLaCajaDeHoyYDeOtroDia() throws Exception {
        prepararMocks();

        mockMvc.perform(get("/api/gasto-diario").with(user(encargado())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.cerrado").value(false));
        mockMvc.perform(get("/api/gasto-diario").param("fecha", "2026-12-10").with(user(encargado())))
                .andExpect(status().isOk());

        verify(service).calcularDia(HOY);
        verify(service).calcularDia(LocalDate.of(2026, 12, 10));
        verify(service, times(2)).cerrarDiasPendientesSinFallar();
    }

    @Test
    void elResumenDeHoyTraeElTotalYLaCantidadDeOt() throws Exception {
        prepararMocks();

        mockMvc.perform(get("/api/gasto-diario/hoy/resumen").with(user(encargado())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0)).andExpect(jsonPath("$.cantidadOrdenes").value(0));
        verify(service).cerrarDiasPendientesSinFallar();
    }

    @Test
    void elEncargadoCierraElDia() throws Exception {
        CierreDiario cierre = new CierreDiario();
        cierre.setFecha(HOY);
        cierre.setCerradoEn(LocalDateTime.of(2026, 12, 11, 18, 40));
        cierre.setForma(CierreDiario.FORMA_MANUAL);
        cierre.setCerradoPor("Martín Gómez");
        cierre.setTotalOrdenesAlCerrar(new BigDecimal("300"));
        cierre.setTotalExtrasAlCerrar(new BigDecimal("50"));
        when(service.cerrarManual(eq(HOY), eq("Martín Gómez"))).thenReturn(cierre);

        mockMvc.perform(post("/api/gasto-diario/2026-12-11/cerrar").with(user(encargado())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.forma").value("MANUAL"))
                .andExpect(jsonPath("$.cerradoPor").value("Martín Gómez"))
                .andExpect(jsonPath("$.totalAlCerrar").value(350));
        verify(service).cerrarDiasPendientesSinFallar();
    }

    @Test
    void cerrarUnDiaYaCerradoResponde409() throws Exception {
        when(service.cerrarManual(any(), any())).thenThrow(new OperacionNoPermitidaException("El día 2026-12-11 ya está cerrado"));

        mockMvc.perform(post("/api/gasto-diario/2026-12-11/cerrar").with(user(encargado())))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.estado").value(409));
    }

    // ===================== Validaciones =====================

    @Test
    void unaFechaMalEscritaResponde400ConElFormatoDeSiempre() throws Exception {
        mockMvc.perform(post("/api/gasto-diario/ayer/cerrar").with(user(encargado())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.estado").value(400))
                .andExpect(jsonPath("$.errores.fecha").exists());
        mockMvc.perform(get("/api/gasto-diario").param("fecha", "11/12/2026").with(user(encargado())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.estado").value(400));
        verify(service, never()).cerrarManual(any(), any());
        verify(service, never()).calcularDia(any());
    }

    private void extraInvalido(String json, String campo) throws Exception {
        mockMvc.perform(conJson(post("/api/gasto-diario/extras").with(user(capataz(1L))), json))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores." + campo).exists());
        verify(service, never()).crearExtra(any(), any());
    }

    @Test
    void conceptoVacioEs400() throws Exception {
        extraInvalido("{ \"concepto\": \"   \", \"monto\": 10 }", "concepto");
    }

    @Test
    void conceptoDe121CaracteresEs400() throws Exception {
        extraInvalido("{ \"concepto\": \"" + "a".repeat(121) + "\", \"monto\": 10 }", "concepto");
    }

    @Test
    void conceptoDe120CaracteresSeAcepta() throws Exception {
        prepararMocks();
        mockMvc.perform(conJson(post("/api/gasto-diario/extras").with(user(capataz(1L))),
                "{ \"concepto\": \"" + "a".repeat(120) + "\", \"monto\": 10 }")).andExpect(status().isCreated());
    }

    @Test
    void montoEnCeroEs400() throws Exception {
        extraInvalido("{ \"concepto\": \"Nafta\", \"monto\": 0 }", "monto");
    }

    @Test
    void montoNegativoEs400() throws Exception {
        extraInvalido("{ \"concepto\": \"Nafta\", \"monto\": -5 }", "monto");
    }

    @Test
    void montoFaltanteEs400() throws Exception {
        extraInvalido("{ \"concepto\": \"Nafta\" }", "monto");
    }

    @Test
    void montoConTresDecimalesEs400() throws Exception {
        extraInvalido("{ \"concepto\": \"Nafta\", \"monto\": 10.123 }", "monto");
    }
}
