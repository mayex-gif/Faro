package com.faro.backend.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Una línea del parte diario: el resumen de un día con movimiento o con cierre (resultado interno del servicio).
 *
 * @param ajustesPosteriores null si el día está abierto
 * @param cantidadTardias    OT tardías + extras tardíos (llegaron después del cierre)
 */
public record ParteDiario(
        LocalDate fecha,
        boolean cerrado,
        String forma,
        String cerradoPor,
        LocalDateTime cerradoEn,
        BigDecimal totalOrdenes,
        BigDecimal totalExtras,
        BigDecimal total,
        BigDecimal ajustesPosteriores,
        int cantidadOrdenes,
        int cantidadTardias) {

    static ParteDiario desde(DiaDeGasto dia) {
        var cierre = dia.cierre();
        long tardias = dia.ordenes().stream().filter(DiaDeGasto.OrdenDelDia::tardia).count()
                + dia.extras().stream().filter(DiaDeGasto.ExtraDelDia::tardio).count();
        return new ParteDiario(dia.fecha(), dia.cerrado(),
                cierre == null ? null : cierre.getForma(),
                cierre == null ? null : cierre.getCerradoPor(),
                cierre == null ? null : cierre.getCerradoEn(),
                dia.totalOrdenes(), dia.totalExtras(), dia.total(), dia.ajustesPosteriores(),
                dia.ordenes().size(), (int) tardias);
    }
}
