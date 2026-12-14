package com.faro.backend.models;

import jakarta.persistence.*;
import org.locationtech.jts.geom.Geometry;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.math.BigDecimal;

/**
 * Orden de Trabajo (OT): un trabajo a realizar sobre un lugar del pueblo.
 * Cada OT pertenece a UN Punto de Infraestructura; un punto puede tener MUCHAS OT.
 * Cada OT está en un estado (Pendiente, En curso...): ver EstadoOrden y TransicionEstado.
 */
@Entity
@Table(name = "ordenes_trabajo")
public class OrdenTrabajo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 500)
    private String descripcion; // Ej: "Cortar el pasto del sector juegos"

    @Column(name = "calle_entre_1", length = 120)
    private String calleEntre1;
    @Column(name = "calle_entre_2", length = 120)
    private String calleEntre2;
    @Column(name = "altura", length = 20)
    private String altura;
    @Column(name = "monto_aproximado", precision = 14, scale = 2)
    private BigDecimal montoAproximado;
    // Lo que se gastó EN TOTAL (materiales, nafta, repuestos...). Lo declara quien finaliza la OT
    // (encargado o capataz) en el pop-up de "Finalizar": viene cargado con el monto aproximado y se corrige
    // hacia arriba o hacia abajo. Opcional (null = no se informó). La diferencia = gastoReal − montoAproximado.
    // (La columna vieja "gasto_adicional" de #74 queda en la base sin usar: InicializadorGastoReal la pasa acá.)
    @Column(name = "gasto_real", precision = 14, scale = 2)
    private BigDecimal gastoReal;

    // Parte de la calle donde se trabaja (línea sobre la calle). null = toda la calle o no es una calle.
    // Ver services/TramoDeCalle. Columna opcional: las OT viejas quedan con null.
    @Column(columnDefinition = "geometry(Geometry, 4326)")
    private Geometry tramo;

    @Enumerated(EnumType.STRING) // se guarda el NOMBRE ("PODA"), no un número
    @Column(nullable = false, length = 30)
    private TipoTrabajo tipo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private OrigenOrden origen;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PrioridadOrden prioridad;

    // Relación "muchos a uno": muchas OT pueden ser del mismo lugar
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "punto_infraestructura_id", nullable = false)
    private PuntoInfraestructura lugar;

    // Estado actual de la OT (Pendiente, En curso...). Muchas OT pueden estar en el mismo estado.
    // La columna admite vacío SOLO por las OT creadas antes de esta tarjeta:
    // el InicializadorEstados les pone el estado inicial cuando arranca el backend.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "estado_id")
    private EstadoOrden estado;

    // Cuadrilla asignada a la OT (opcional, null mientras no esté asignada)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cuadrilla_id")
    private Cuadrilla cuadrilla;

    // Regla de mantenimiento periódico que originó esta OT (opcional: solo si origen == PLAN_MANTENIMIENTO)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "regla_mantenimiento_id")
    private ReglaMantenimiento reglaMantenimiento;

    // Fecha en la que estaba planificada la realización de esta OT
    @Column(name = "fecha_planificada")
    private LocalDate fechaPlanificada;

    // Fecha y hora en la que se finalizó la OT (para el cálculo de desvíos planificado vs ejecutado)
    @Column(name = "fecha_finalizacion")
    private LocalDateTime fechaFinalizacion;

    // Cuándo se cargó la OT. En una OT cargada con señal es casi lo mismo que recibidaEn;
    // en una cargada sin señal es bastante antes (ver OrdenTrabajoService.horaDeCarga)
    @Column(name = "fecha_creacion", nullable = false, updatable = false)
    private LocalDateTime fechaCreacion;

    /*
     * Cuándo llegó la OT al servidor. Es el espejo de ComentarioOrden.recibidoEn, y con las dos
     * fechas juntas se puede decir "creada a las 8, sincronizada a las 18": una vez que
     * fechaCreacion tiene la hora real, sin este campo se perdería el dato de que llegó tarde.
     *
     * A diferencia del precedente va SIN nullable = false, a propósito. La tabla de comentarios
     * nació con ese campo; la de órdenes ya tiene OT guardadas, y la columna la agrega Hibernate
     * con ddl-auto=update (application.properties:16). Pedirla NOT NULL haría un
     * "alter table ... add column recibida_en ... not null" sobre filas que ya existen, y eso
     * Postgres lo rechaza. Las OT de antes de este cambio quedan con recibidaEn vacío, que además
     * es la verdad: de esas no sabemos cuándo llegaron.
     */
    @Column(name = "recibida_en", updatable = false)
    private LocalDateTime recibidaEn;

    /*
     * Cuándo llegó al servidor el CIERRE de la OT (que pase a Finalizada), con la hora del servidor.
     * No es lo mismo que fechaFinalizacion: esa es cuándo pasó (puede venir de la hora del celular, de
     * horas antes); esta es cuándo nos enteramos. Con las dos juntas el gasto del día sabe si una OT
     * llegó después del cierre de su día. recibidaEn no sirve para eso: es de cuando llegó el ALTA.
     * Vuelve a null si la OT se cancela o se reabre: ahí no hay un cierre que cuente para el gasto.
     *
     * Va SIN nullable = false, a propósito, por la misma razón que recibidaEn: la tabla ya tiene OT y
     * Postgres rechaza un "add column ... not null" sobre filas existentes. Las OT finalizadas antes de
     * este cambio quedan en null (= no se sabe cuándo llegó el cierre, y no se tratan como tardías).
     */
    @Column(name = "finalizacion_recibida_en")
    private LocalDateTime finalizacionRecibidaEn;

    // Se ejecuta solo, justo antes de guardar la OT por primera vez
    @PrePersist
    void alCrear() {
        if (fechaCreacion == null) {
            fechaCreacion = LocalDateTime.now();
        }
        // Esta siempre es la hora del servidor: es cuándo llegó, no cuándo se cargó
        recibidaEn = LocalDateTime.now();
    }

    // Getters y Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getDescripcion() { return descripcion; }
    public void setDescripcion(String descripcion) { this.descripcion = descripcion; }
    public String getCalleEntre1() { return calleEntre1; }
    public void setCalleEntre1(String calleEntre1) { this.calleEntre1 = calleEntre1; }
    public String getCalleEntre2() { return calleEntre2; }
    public void setCalleEntre2(String calleEntre2) { this.calleEntre2 = calleEntre2; }
    public String getAltura() { return altura; }
    public void setAltura(String altura) { this.altura = altura; }
    public BigDecimal getMontoAproximado() { return montoAproximado; }
    public void setMontoAproximado(BigDecimal montoAproximado) { this.montoAproximado = montoAproximado; }
    public BigDecimal getGastoReal() { return gastoReal; }
    public void setGastoReal(BigDecimal gastoReal) { this.gastoReal = gastoReal; }
    public Geometry getTramo() { return tramo; }
    public void setTramo(Geometry tramo) { this.tramo = tramo; }

    public TipoTrabajo getTipo() { return tipo; }
    public void setTipo(TipoTrabajo tipo) { this.tipo = tipo; }

    public OrigenOrden getOrigen() { return origen; }
    public void setOrigen(OrigenOrden origen) { this.origen = origen; }

    public PrioridadOrden getPrioridad() { return prioridad; }
    public void setPrioridad(PrioridadOrden prioridad) { this.prioridad = prioridad; }

    public PuntoInfraestructura getLugar() { return lugar; }
    public void setLugar(PuntoInfraestructura lugar) { this.lugar = lugar; }

    public EstadoOrden getEstado() { return estado; }
    public void setEstado(EstadoOrden estado) { this.estado = estado; }

    public Cuadrilla getCuadrilla() { return cuadrilla; }
    public void setCuadrilla(Cuadrilla cuadrilla) { this.cuadrilla = cuadrilla; }

    public ReglaMantenimiento getReglaMantenimiento() { return reglaMantenimiento; }
    public void setReglaMantenimiento(ReglaMantenimiento reglaMantenimiento) { this.reglaMantenimiento = reglaMantenimiento; }

    public LocalDate getFechaPlanificada() { return fechaPlanificada; }
    public void setFechaPlanificada(LocalDate fechaPlanificada) { this.fechaPlanificada = fechaPlanificada; }

    public LocalDateTime getFechaFinalizacion() { return fechaFinalizacion; }
    public void setFechaFinalizacion(LocalDateTime fechaFinalizacion) { this.fechaFinalizacion = fechaFinalizacion; }

    public LocalDateTime getFechaCreacion() { return fechaCreacion; }
    public void setFechaCreacion(LocalDateTime fechaCreacion) { this.fechaCreacion = fechaCreacion; }

    public LocalDateTime getRecibidaEn() { return recibidaEn; }

    // Solo para los tests: en la aplicación la pone alCrear() con la hora del servidor
    public void setRecibidaEn(LocalDateTime recibidaEn) { this.recibidaEn = recibidaEn; }

    public LocalDateTime getFinalizacionRecibidaEn() { return finalizacionRecibidaEn; }
    public void setFinalizacionRecibidaEn(LocalDateTime finalizacionRecibidaEn) { this.finalizacionRecibidaEn = finalizacionRecibidaEn; }
}
