package com.faro.backend.dto;

import com.faro.backend.services.DiaDeGasto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** La caja del día: las OT finalizadas, los gastos extra, los totales y, si está cerrado, cuánto había al cerrar. */
public record DiaDeGastoDTO(
        LocalDate fecha,
        boolean cerrado,
        LocalDateTime cerradoEn,   // null si no está cerrado
        String forma,              // "AUTOMATICO" / "MANUAL"; null si no está cerrado
        String cerradoPor,         // null si fue automático o no está cerrado
        List<OrdenDelDiaDTO> ordenes,
        List<GastoExtraDTO> extras,
        BigDecimal totalOrdenes,
        BigDecimal totalExtras,
        BigDecimal total,
        BigDecimal totalAlCerrar,       // null si no está cerrado
        BigDecimal ajustesPosteriores   // total - totalAlCerrar; null si no está cerrado; puede ser negativo
) {
    public static DiaDeGastoDTO desde(DiaDeGasto dia) {
        var cierre = dia.cierre();
        return new DiaDeGastoDTO(dia.fecha(), dia.cerrado(),
                cierre == null ? null : cierre.getCerradoEn(),
                cierre == null ? null : cierre.getForma(),
                cierre == null ? null : cierre.getCerradoPor(),
                dia.ordenes().stream().map(OrdenDelDiaDTO::desde).toList(),
                dia.extras().stream().map(GastoExtraDTO::desde).toList(),
                dia.totalOrdenes(), dia.totalExtras(), dia.total(), dia.totalAlCerrar(), dia.ajustesPosteriores());
    }
}
