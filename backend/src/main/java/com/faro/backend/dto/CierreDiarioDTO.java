package com.faro.backend.dto;

import com.faro.backend.models.CierreDiario;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** La respuesta del cierre manual de un día. totalAlCerrar = OT + gastos extra al momento de cerrar. */
public record CierreDiarioDTO(
        LocalDate fecha,
        LocalDateTime cerradoEn,
        String forma,
        String cerradoPor,
        BigDecimal totalAlCerrar
) {
    public static CierreDiarioDTO desde(CierreDiario cierre) {
        return new CierreDiarioDTO(cierre.getFecha(), cierre.getCerradoEn(), cierre.getForma(), cierre.getCerradoPor(),
                cierre.getTotalOrdenesAlCerrar().add(cierre.getTotalExtrasAlCerrar()));
    }
}
