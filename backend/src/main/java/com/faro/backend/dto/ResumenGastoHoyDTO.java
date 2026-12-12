package com.faro.backend.dto;

import java.math.BigDecimal;

/** Lo mínimo del gasto de hoy: para el botón "Gasto de hoy $ ..." y el menú. */
public record ResumenGastoHoyDTO(BigDecimal total, int cantidadOrdenes) {
}
