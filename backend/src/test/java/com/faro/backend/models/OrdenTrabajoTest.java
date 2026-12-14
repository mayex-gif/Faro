package com.faro.backend.models;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Prueba las dos fechas que la OT se pone sola al guardarse por primera vez.
 * Son las que sostienen el arreglo de la hora de las OT cargadas sin señal:
 * fechaCreacion es cuándo se cargó (y puede venir del celular), recibidaEn es cuándo llegó.
 */
class OrdenTrabajoTest {

    @Test
    void alCrear_sinFecha_lePoneLaDelServidor() {
        OrdenTrabajo orden = new OrdenTrabajo();
        LocalDateTime antes = LocalDateTime.now();

        orden.alCrear();

        assertThat(orden.getFechaCreacion()).isNotNull().isAfterOrEqualTo(antes);
    }

    @Test
    void alCrear_conUnaFechaYaPuesta_laRespeta() {
        // De esto depende todo el arreglo: el alta sin señal le pone la hora del celular ANTES
        // de guardar, y si el @PrePersist la pisara, la OT volvería a quedar con la hora
        // en que volvió el internet.
        OrdenTrabajo orden = new OrdenTrabajo();
        LocalDateTime cuandoLaCargaron = LocalDateTime.of(2026, 10, 26, 8, 0);
        orden.setFechaCreacion(cuandoLaCargaron);

        orden.alCrear();

        assertThat(orden.getFechaCreacion()).isEqualTo(cuandoLaCargaron);
    }

    @Test
    void alCrear_siempreAnotaCuandoLlego() {
        OrdenTrabajo orden = new OrdenTrabajo();
        LocalDateTime antes = LocalDateTime.now();

        orden.alCrear();

        assertThat(orden.getRecibidaEn()).isNotNull().isAfterOrEqualTo(antes);
    }

    @Test
    void alCrear_deUnaOrdenCargadaSinSenal_guardaLasDosFechasYSonDistintas() {
        // El caso que motivó todo: cargada a las 8 de la mañana en un barrio sin señal,
        // llega cuando vuelve el internet. Las dos cosas quedan anotadas por separado.
        OrdenTrabajo orden = new OrdenTrabajo();
        orden.setFechaCreacion(LocalDateTime.of(2026, 10, 26, 8, 0));

        orden.alCrear();

        assertThat(orden.getFechaCreacion()).isEqualTo(LocalDateTime.of(2026, 10, 26, 8, 0));
        assertThat(orden.getRecibidaEn()).isAfter(orden.getFechaCreacion());
    }

    @Test
    void alCrear_noLePisaElRecibidaEnQueYaTenia_porqueEsCuandoLlegoDeVerdad() {
        // recibidaEn no se respeta como fechaCreacion: nadie de afuera decide cuándo llegó
        // una OT al servidor. El setter existe solo para los tests.
        OrdenTrabajo orden = new OrdenTrabajo();
        orden.setRecibidaEn(LocalDateTime.of(2020, 1, 1, 0, 0));

        orden.alCrear();

        assertThat(orden.getRecibidaEn()).isNotEqualTo(LocalDateTime.of(2020, 1, 1, 0, 0));
    }
}
