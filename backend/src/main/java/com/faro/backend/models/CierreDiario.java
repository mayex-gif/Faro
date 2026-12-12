package com.faro.backend.models;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * El cierre de la caja de un día: deja asentado que ese día se cerró, cuándo, cómo y cuánto había gastado.
 * Hay UNA fila por día cerrado (la fecha es única). Los días sin movimiento no llevan fila.
 * Guarda una "foto" de los totales al cerrar, así después se puede mostrar cuánto cambió
 * si llega una OT o un gasto extra después del cierre.
 */
@Entity
@Table(name = "cierres_diarios")
public class CierreDiario {

    // La forma es un String y no un enum, a propósito: con enums Hibernate 7 + ddl-auto=update arma un CHECK
    // que después no se actualiza solo si se agrega un valor (misma razón que OperacionSincronizada.motivo).
    public static final String FORMA_AUTOMATICO = "AUTOMATICO";
    public static final String FORMA_MANUAL = "MANUAL";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // El día que se cerró (único: un día no se cierra dos veces)
    @Column(nullable = false, unique = true)
    private LocalDate fecha;

    // Cuándo se cerró, en la zona del servidor (igual que las fechas de la OT, para poder compararlas)
    @Column(name = "cerrado_en", nullable = false)
    private LocalDateTime cerradoEn;

    // "AUTOMATICO" (a medianoche) o "MANUAL" (lo cerró el encargado)
    @Column(nullable = false, length = 20)
    private String forma;

    // Nombre de quien lo cerró; vacío si fue automático
    @Column(name = "cerrado_por")
    private String cerradoPor;

    // La foto de los totales en el momento de cerrar
    @Column(name = "total_ordenes_al_cerrar", nullable = false, precision = 14, scale = 2)
    private BigDecimal totalOrdenesAlCerrar;

    @Column(name = "total_extras_al_cerrar", nullable = false, precision = 14, scale = 2)
    private BigDecimal totalExtrasAlCerrar;

    // Getters y Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LocalDate getFecha() { return fecha; }
    public void setFecha(LocalDate fecha) { this.fecha = fecha; }

    public LocalDateTime getCerradoEn() { return cerradoEn; }
    public void setCerradoEn(LocalDateTime cerradoEn) { this.cerradoEn = cerradoEn; }

    public String getForma() { return forma; }
    public void setForma(String forma) { this.forma = forma; }

    public String getCerradoPor() { return cerradoPor; }
    public void setCerradoPor(String cerradoPor) { this.cerradoPor = cerradoPor; }

    public BigDecimal getTotalOrdenesAlCerrar() { return totalOrdenesAlCerrar; }
    public void setTotalOrdenesAlCerrar(BigDecimal totalOrdenesAlCerrar) { this.totalOrdenesAlCerrar = totalOrdenesAlCerrar; }

    public BigDecimal getTotalExtrasAlCerrar() { return totalExtrasAlCerrar; }
    public void setTotalExtrasAlCerrar(BigDecimal totalExtrasAlCerrar) { this.totalExtrasAlCerrar = totalExtrasAlCerrar; }
}
