package com.faro.backend.models;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Un renglón de la "bitácora" de una Orden de Trabajo: algo que le pasó, con su fecha.
 * La OT solo guarda cómo está AHORA (como un pizarrón que se borra y se reescribe);
 * los eventos guardan TODO lo que fue pasando, y nunca se modifican ni se borran.
 * Con estos renglones se arma la Ficha Histórica del Lugar.
 */
@Entity
@Table(name = "eventos_orden")
public class EventoOrden {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // A qué OT le pasó. Una OT puede tener MUCHOS eventos.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "orden_id", nullable = false, updatable = false)
    private OrdenTrabajo orden;

    @Enumerated(EnumType.STRING) // se guarda el NOMBRE ("CAMBIO_ESTADO"), no un número
    @Column(nullable = false, length = 30, updatable = false)
    private TipoEventoOrden tipo;

    // De qué estado venía la OT (ej: "Pendiente")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "estado_anterior_id", updatable = false)
    private EstadoOrden estadoAnterior;

    // A qué estado pasó (ej: "En curso")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "estado_nuevo_id", updatable = false)
    private EstadoOrden estadoNuevo;

    // En CUADRILLA_ASIGNADA y CUADRILLA_REASIGNADA: qué cuadrilla quedó a cargo (en los demás queda vacío)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cuadrilla_id", updatable = false)
    private Cuadrilla cuadrilla;

    // Solo en CUADRILLA_REASIGNADA: qué cuadrilla la tenía antes (en los demás queda vacío)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cuadrilla_anterior_id", updatable = false)
    private Cuadrilla cuadrillaAnterior;

    // Solo al FINALIZAR una OT (pop-up de "Finalizar"): cuánto se gastó en total (null = no se informó).
    // (La columna vieja "gasto_adicional" de #74 queda en la base: la pasa a esta InicializadorGastoReal.)
    @Column(name = "gasto_real", precision = 14, scale = 2, updatable = false)
    private BigDecimal gastoReal;

    // Solo al FINALIZAR una OT: qué pasó con el lugar.
    // true = estaba Fuera de servicio y volvió a funcionar · false = sigue Fuera de servicio
    // null = no corresponde (ya funcionaba, o no es un cierre)
    @Column(name = "lugar_funciona", updatable = false)
    private Boolean lugarFunciona;

    @Column(nullable = false, updatable = false)
    private LocalDateTime fecha;

    // Se ejecuta solo, justo antes de guardar el evento: le pone la fecha y hora de ese momento
    @PrePersist
    void alRegistrar() {
        // Si ya trae la hora real en que se hizo (un cambio hecho sin señal), se respeta.
        // Es la misma idea que OrdenTrabajo.alCrear() con la fecha de creación.
        if (fecha == null) {
            fecha = LocalDateTime.now();
        }
    }

    // JPA necesita un constructor vacío para poder armar el objeto cuando lee de la base
    protected EventoOrden() {
    }

    private EventoOrden(OrdenTrabajo orden, TipoEventoOrden tipo, EstadoOrden estadoAnterior,
                        EstadoOrden estadoNuevo, Cuadrilla cuadrilla, Cuadrilla cuadrillaAnterior) {
        this.orden = orden;
        this.tipo = tipo;
        this.estadoAnterior = estadoAnterior;
        this.estadoNuevo = estadoNuevo;
        this.cuadrilla = cuadrilla;
        this.cuadrillaAnterior = cuadrillaAnterior;
    }

    // ============ "Fábricas": la forma de crear cada tipo de evento ============

    /** La OT pasó de un estado a otro. Ej: cambioDeEstado(ot, pendiente, planificada) */
    public static EventoOrden cambioDeEstado(OrdenTrabajo orden, EstadoOrden anterior, EstadoOrden nuevo) {
        return new EventoOrden(orden, TipoEventoOrden.CAMBIO_ESTADO, anterior, nuevo, null, null);
    }

    /**
     * El mismo cambio de estado, pero con la hora real en que se hizo. La usa el camino sin señal:
     * el renglón de la bitácora tiene que decir cuándo se tocó el botón, no cuándo volvió el
     * internet. Si "cuando" viene null, la pone alRegistrar() con la hora del servidor.
     *
     * La fecha se pone acá, en la fábrica, y NO con setFecha, que sigue siendo solo para los tests:
     * un renglón de la bitácora se arma con su fecha y después ya no se cambia.
     */
    public static EventoOrden cambioDeEstado(OrdenTrabajo orden, EstadoOrden anterior, EstadoOrden nuevo,
                                             LocalDateTime cuando) {
        EventoOrden evento = cambioDeEstado(orden, anterior, nuevo);
        evento.fecha = cuando;
        return evento;
    }

    /**
     * La OT se FINALIZÓ: además del cambio de estado, se anota lo que dijo el pop-up de "Finalizar"
     * (cuánto se gastó en total y si el lugar volvió a funcionar), para mostrarlo en la ficha del lugar.
     */
    public static EventoOrden finalizacion(OrdenTrabajo orden, EstadoOrden anterior, EstadoOrden nuevo,
                                           BigDecimal gastoReal, Boolean lugarFunciona) {
        EventoOrden evento = cambioDeEstado(orden, anterior, nuevo);
        evento.gastoReal = gastoReal;
        evento.lugarFunciona = lugarFunciona;
        return evento;
    }

    /** La misma finalización, con la hora real en que se hizo (ver cambioDeEstado de cuatro datos). */
    public static EventoOrden finalizacion(OrdenTrabajo orden, EstadoOrden anterior, EstadoOrden nuevo,
                                           BigDecimal gastoReal, Boolean lugarFunciona, LocalDateTime cuando) {
        EventoOrden evento = finalizacion(orden, anterior, nuevo, gastoReal, lugarFunciona);
        evento.fecha = cuando;
        return evento;
    }

    /** A la OT se le asignó una cuadrilla, y con eso pasó de un estado a otro. */
    public static EventoOrden asignacionDeCuadrilla(OrdenTrabajo orden, Cuadrilla cuadrilla,
                                                    EstadoOrden anterior, EstadoOrden nuevo) {
        return new EventoOrden(orden, TipoEventoOrden.CUADRILLA_ASIGNADA, anterior, nuevo, cuadrilla, null);
    }

    /**
     * La OT pasó de una cuadrilla a otra. Su estado NO cambia: se anota el estado que tenía
     * como anterior y como nuevo (ej: En curso → En curso), así la línea de tiempo sabe de qué color pintarlo.
     */
    public static EventoOrden reasignacionDeCuadrilla(OrdenTrabajo orden, Cuadrilla anterior, Cuadrilla nueva) {
        EstadoOrden estado = orden.getEstado();
        return new EventoOrden(orden, TipoEventoOrden.CUADRILLA_REASIGNADA, estado, estado, nueva, anterior);
    }

    // Getters (sin setters: un renglón de la bitácora no se cambia)
    public Long getId() { return id; }
    public OrdenTrabajo getOrden() { return orden; }
    public TipoEventoOrden getTipo() { return tipo; }
    public EstadoOrden getEstadoAnterior() { return estadoAnterior; }
    public EstadoOrden getEstadoNuevo() { return estadoNuevo; }
    public Cuadrilla getCuadrilla() { return cuadrilla; }
    public Cuadrilla getCuadrillaAnterior() { return cuadrillaAnterior; }
    public BigDecimal getGastoReal() { return gastoReal; }
    public Boolean getLugarFunciona() { return lugarFunciona; }
    public LocalDateTime getFecha() { return fecha; }

    // Solo para los tests: en la aplicación la fecha la pone alRegistrar() y el id la base
    public void setId(Long id) { this.id = id; }
    public void setFecha(LocalDateTime fecha) { this.fecha = fecha; }
}