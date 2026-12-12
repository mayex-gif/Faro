package com.faro.backend.dto;

import com.faro.backend.services.DiaDeGasto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Un gasto extra tal como lo ve la pantalla. tardio = llegó al servidor después del cierre de su día. */
public record GastoExtraDTO(
        Long id,
        LocalDate fecha,
        String concepto,
        BigDecimal monto,
        String cargadoPor,
        LocalDateTime creadoEn,
        boolean tardio
) {
    public static GastoExtraDTO desde(DiaDeGasto.ExtraDelDia fila) {
        return new GastoExtraDTO(fila.extra().getId(), fila.extra().getFecha(), fila.extra().getConcepto(),
                fila.extra().getMonto(), fila.extra().getCargadoPor(), fila.extra().getCreadoEn(), fila.tardio());
    }
}
