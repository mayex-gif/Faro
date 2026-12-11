package com.faro.backend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * Un cambio de estado que se hizo en el celular sin señal y llega cuando vuelve la red.
 * El número de operación no va acá: va en la dirección (PUT /api/sincronizacion/cambios-estado/{operacionId}).
 */
public record CambioEstadoSinSenalDTO(

        @NotNull(message = "La orden es obligatoria")
        Long ordenId,

        @NotNull(message = "El estado nuevo es obligatorio")
        Long estadoId,

        // En qué estado estaba la OT en el celular cuando se tocó el botón ("yo la vi en Planificada").
        // Si en el servidor ya está en otro estado, el cambio NO se aplica: es un conflicto.
        // Opcional: si no viene, no se compara.
        Long estadoAnteriorId,

        // Cuándo se hizo en el celular (opcional, ej: "2026-10-26T10:32:00-03:00")
        OffsetDateTime hechoEn,

        // Los datos del pop-up de "Finalizar" (opcionales, iguales a los de CambioEstadoRequestDTO).
        // Las comandas que quedaron en la cola antes del pop-up no los traen: llegan como null.
        // Las que quedaron con el pop-up de #74 traen gastoAdicional (el dato viejo) en vez de gastoReal.
        Boolean lugarFunciona,

        @DecimalMin(value = "0.00", message = "El gasto total no puede ser negativo")
        @Digits(integer = 12, fraction = 2, message = "El gasto total admite hasta 12 enteros y 2 decimales")
        BigDecimal gastoReal,

        @DecimalMin(value = "0.00", message = "El gasto adicional no puede ser negativo")
        @Digits(integer = 12, fraction = 2, message = "El gasto adicional admite hasta 12 enteros y 2 decimales")
        BigDecimal gastoAdicional,

        // "¿A qué hora terminó el trabajo?", si la persona la completó en el pop-up.
        // Ojo: es distinta de hechoEn. hechoEn es cuándo se cargó el cierre en el celular;
        // terminadoEn es cuándo terminó el trabajo de verdad, que puede ser bastante antes.
        OffsetDateTime terminadoEn
) {
    /** Un cambio de estado sin los datos del cierre (como llegaban antes del pop-up de "Finalizar"). */
    public CambioEstadoSinSenalDTO(Long ordenId, Long estadoId, Long estadoAnteriorId, OffsetDateTime hechoEn) {
        this(ordenId, estadoId, estadoAnteriorId, hechoEn, null, null, null, null);
    }

    /** Compatibilidad con las comandas anteriores a la hora de cierre (las que ya esperan en un celular). */
    public CambioEstadoSinSenalDTO(Long ordenId, Long estadoId, Long estadoAnteriorId, OffsetDateTime hechoEn,
                                   Boolean lugarFunciona, BigDecimal gastoReal, BigDecimal gastoAdicional) {
        this(ordenId, estadoId, estadoAnteriorId, hechoEn, lugarFunciona, gastoReal, gastoAdicional, null);
    }

    /** El pedido de siempre, con los datos del cierre (lo que recibe OrdenTrabajoService). */
    public CambioEstadoRequestDTO comoPedido() {
        return new CambioEstadoRequestDTO(estadoId, lugarFunciona, gastoReal, gastoAdicional, terminadoEn);
    }
}
