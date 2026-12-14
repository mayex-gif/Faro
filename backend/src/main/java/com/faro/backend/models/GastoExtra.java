package com.faro.backend.models;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Un gasto del día que no es de ninguna OT (ej: la nafta del camión que pasó a buscar los desechos de varias OT).
 * Solo lleva concepto y monto. Se suma al gasto de las OT finalizadas ese día en la "caja del día".
 * Guarda ids sueltos (usuario, cuadrilla) y no relaciones: es un registro de quién lo cargó.
 */
@Entity
@Table(name = "gastos_extra")
public class GastoExtra {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // A qué día pertenece el gasto
    @Column(nullable = false)
    private LocalDate fecha;

    @Column(nullable = false, length = 120)
    private String concepto; // Ej: "Nafta del camión de residuos"

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal monto;

    // Nombre de quien lo cargó
    @Column(name = "cargado_por", nullable = false)
    private String cargadoPor;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    // Cuadrilla de quien lo cargó (null si no tiene, ej: el encargado)
    @Column(name = "cuadrilla_id")
    private Long cuadrillaId;

    // Cuándo llegó al servidor: sirve para saber si entró después del cierre de su día
    @Column(name = "creado_en", nullable = false, updatable = false)
    private LocalDateTime creadoEn;

    // Hora en que se cargó en el celular (solo si se cargó sin señal; puede ser bastante antes de que llegue)
    @Column(name = "hecho_en")
    private OffsetDateTime hechoEn;

    // Número de comanda del celular: único, así un reintento sin señal no duplica el gasto
    @Column(name = "operacion_id", unique = true)
    private UUID operacionId;

    // Se ejecuta solo, justo antes de guardar el gasto por primera vez
    @PrePersist
    void alCrear() {
        if (creadoEn == null) {
            creadoEn = LocalDateTime.now();
        }
    }

    // Getters y Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LocalDate getFecha() { return fecha; }
    public void setFecha(LocalDate fecha) { this.fecha = fecha; }

    public String getConcepto() { return concepto; }
    public void setConcepto(String concepto) { this.concepto = concepto; }

    public BigDecimal getMonto() { return monto; }
    public void setMonto(BigDecimal monto) { this.monto = monto; }

    public String getCargadoPor() { return cargadoPor; }
    public void setCargadoPor(String cargadoPor) { this.cargadoPor = cargadoPor; }

    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }

    public Long getCuadrillaId() { return cuadrillaId; }
    public void setCuadrillaId(Long cuadrillaId) { this.cuadrillaId = cuadrillaId; }

    public LocalDateTime getCreadoEn() { return creadoEn; }
    public void setCreadoEn(LocalDateTime creadoEn) { this.creadoEn = creadoEn; }

    public OffsetDateTime getHechoEn() { return hechoEn; }
    public void setHechoEn(OffsetDateTime hechoEn) { this.hechoEn = hechoEn; }

    public UUID getOperacionId() { return operacionId; }
    public void setOperacionId(UUID operacionId) { this.operacionId = operacionId; }
}
