package com.faro.backend.dto;

import com.faro.backend.services.ParteDiario;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Una línea de "Partes diarios": el resumen de un día para el listado de Reportes. */
public record ParteDiarioDTO(
        LocalDate fecha,
        boolean cerrado,
        String forma,                 // "AUTOMATICO" / "MANUAL"; null si está abierto
        String cerradoPor,            // null si fue automático o está abierto
        LocalDateTime cerradoEn,
        BigDecimal totalOrdenes,
        BigDecimal totalExtras,
        BigDecimal total,
        BigDecimal ajustesPosteriores, // null si está abierto; puede ser negativo
        int cantidadOrdenes,
        int cantidadTardias           // OT + extras que llegaron después del cierre
) {
    public static ParteDiarioDTO desde(ParteDiario p) {
        return new ParteDiarioDTO(p.fecha(), p.cerrado(), p.forma(), p.cerradoPor(), p.cerradoEn(), p.totalOrdenes(),
                p.totalExtras(), p.total(), p.ajustesPosteriores(), p.cantidadOrdenes(), p.cantidadTardias());
    }
}
