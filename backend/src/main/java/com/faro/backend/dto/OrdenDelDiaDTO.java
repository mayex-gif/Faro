package com.faro.backend.dto;

import com.faro.backend.services.DiaDeGasto;

import java.math.BigDecimal;

/** Una OT finalizada en el día, con lo que gastó. */
public record OrdenDelDiaDTO(
        Long id,
        String tipoTrabajo,     // el nombre del enum ("PODA"): la pantalla lo usa para el color
        String lugarNombre,
        String cuadrilla,       // null si la OT no tiene cuadrilla
        BigDecimal gasto,
        boolean gastoInformado, // false = no tiene gasto ni monto aproximado: suma 0
        boolean tardia          // llegó al servidor después del cierre de su día
) {
    public static OrdenDelDiaDTO desde(DiaDeGasto.OrdenDelDia fila) {
        var orden = fila.orden();
        return new OrdenDelDiaDTO(orden.getId(), orden.getTipo() == null ? null : orden.getTipo().name(),
                orden.getLugar() == null ? null : orden.getLugar().getNombre(),
                orden.getCuadrilla() == null ? null : orden.getCuadrilla().getNombre(),
                fila.gasto(), fila.gastoInformado(), fila.tardia());
    }
}
