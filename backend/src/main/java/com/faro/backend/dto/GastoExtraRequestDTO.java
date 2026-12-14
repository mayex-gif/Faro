package com.faro.backend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Un gasto extra que se carga con señal: solo concepto y monto.
 * La fecha la usa únicamente el encargado (el capataz siempre carga en el día de hoy).
 */
public record GastoExtraRequestDTO(

        @NotBlank(message = "El concepto es obligatorio")
        @Size(max = 120, message = "El concepto admite hasta 120 caracteres")
        String concepto, // Ej: "Nafta del camión de residuos"

        @NotNull(message = "El monto es obligatorio")
        @DecimalMin(value = "0", inclusive = false, message = "El monto tiene que ser mayor a 0")
        @Digits(integer = 12, fraction = 2, message = "El monto admite hasta 12 enteros y 2 decimales")
        BigDecimal monto,

        // Opcional: null = hoy. Solo la respeta el encargado; no puede ser futura
        LocalDate fecha
) {
}
