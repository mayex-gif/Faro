package com.faro.backend.services;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** El CSV de partes diarios: mismo estilo que los otros (BOM, ";", CRLF, fecha DD/MM/AAAA, números sin notación científica). */
class ExportacionCsvServicePartesTest {

    private final ExportacionCsvService service = new ExportacionCsvService(null);

    private static ParteDiario parte(LocalDate fecha, boolean cerrado, String forma, String por, String ordenes, String extras,
                                     String ajustes) {
        BigDecimal o = new BigDecimal(ordenes);
        BigDecimal e = new BigDecimal(extras);
        return new ParteDiario(fecha, cerrado, forma, por, cerrado ? LocalDateTime.of(2026, 12, 12, 0, 0) : null,
                o, e, o.add(e), ajustes == null ? null : new BigDecimal(ajustes), 3, 0);
    }

    private String csv(ParteDiario... partes) {
        return new String(service.generarCsvPartes(List.of(partes)), StandardCharsets.UTF_8);
    }

    @Test
    void tieneBomYElEncabezado() {
        assertEquals("﻿Fecha;Estado;Cerrado por;OTs;Gasto OTs;Gastos extra;Total;Ajustes posteriores\r\n", csv());
    }

    @Test
    void unaFilaDeCadaEstado() {
        String texto = csv(
                parte(LocalDate.of(2026, 12, 12), false, null, null, "200.50", "0", null),
                parte(LocalDate.of(2026, 12, 11), true, "AUTOMATICO", null, "300", "50.25", "-10"),
                parte(LocalDate.of(2026, 12, 10), true, "MANUAL", "Martín Gómez", "0", "0", "0"));

        assertEquals("﻿Fecha;Estado;Cerrado por;OTs;Gasto OTs;Gastos extra;Total;Ajustes posteriores\r\n"
                + "12/12/2026;Abierto;;3;200.50;0;200.50;\r\n"
                + "11/12/2026;Cerrado (automático);;3;300;50.25;350.25;-10\r\n"
                + "10/12/2026;Cerrado (manual);Martín Gómez;3;0;0;0;0\r\n", texto);
    }

    @Test
    void elNombreConSeparadorOComillasSeEncierraEntreComillas() {
        String texto = csv(parte(LocalDate.of(2026, 12, 10), true, "MANUAL", "Gómez; \"Tito\"", "0", "0", "0"));

        assertEquals(true, texto.contains(";\"Gómez; \"\"Tito\"\"\";"));
    }
}
