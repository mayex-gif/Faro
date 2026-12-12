package com.faro.backend.services;

import com.faro.backend.models.CierreDiario;
import com.faro.backend.models.GastoExtra;
import com.faro.backend.models.OrdenTrabajo;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * La caja de un día, ya calculada (resultado interno del servicio; el DTO de la API es del paso siguiente).
 *
 * @param cierre              el cierre del día, o null si el día sigue abierto (o no tuvo movimiento)
 * @param totalAlCerrar       lo que había al cerrar; null si no hay cierre
 * @param ajustesPosteriores  total - totalAlCerrar; null si no hay cierre. Puede ser negativo (se borró un extra)
 */
public record DiaDeGasto(
        LocalDate fecha,
        CierreDiario cierre,
        List<OrdenDelDia> ordenes,
        List<ExtraDelDia> extras,
        BigDecimal totalOrdenes,
        BigDecimal totalExtras,
        BigDecimal total,
        BigDecimal totalAlCerrar,
        BigDecimal ajustesPosteriores) {

    public boolean cerrado() {
        return cierre != null;
    }

    /** Una OT finalizada ese día. gastoInformado = false cuando no tiene ni gasto real ni monto aproximado (suma 0). */
    public record OrdenDelDia(OrdenTrabajo orden, BigDecimal gasto, boolean gastoInformado, boolean tardia) {
    }

    /** Un gasto extra de ese día. tardio = entró al servidor después del cierre. */
    public record ExtraDelDia(GastoExtra extra, boolean tardio) {
    }
}
