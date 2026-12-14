package com.faro.backend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * Un gasto extra que se cargó en el celular sin señal y llega cuando vuelve la red.
 * El número de operación no va acá: va en la dirección (PUT /api/sincronizacion/gastos-extra/{operacionId}).
 */
public record GastoExtraSinSenalDTO(

        // Cuándo se cargó en el celular (opcional, ej: "2026-12-11T10:32:00-03:00"). De ahí sale el día del gasto
        OffsetDateTime hechoEn,

        @NotBlank(message = "El concepto es obligatorio")
        @Size(max = 120, message = "El concepto admite hasta 120 caracteres")
        String concepto,

        @NotNull(message = "El monto es obligatorio")
        @DecimalMin(value = "0", inclusive = false, message = "El monto tiene que ser mayor a 0")
        @Digits(integer = 12, fraction = 2, message = "El monto admite hasta 12 enteros y 2 decimales")
        BigDecimal monto
) {
}
