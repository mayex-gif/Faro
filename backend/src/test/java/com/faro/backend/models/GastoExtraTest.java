package com.faro.backend.models;

import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

/** El @PrePersist de GastoExtra: lo ejecuta Hibernate al guardar; acá se llama a mano, sin base de datos. */
class GastoExtraTest {

    private static void alCrear(GastoExtra gasto) throws Exception {
        Method metodo = GastoExtra.class.getDeclaredMethod("alCrear");
        metodo.setAccessible(true);
        metodo.invoke(gasto);
    }

    @Test
    void alGuardarSinCreadoEn_ponemosLaHoraDelServidor() throws Exception {
        GastoExtra gasto = new GastoExtra();
        LocalDateTime antes = LocalDateTime.now();

        alCrear(gasto);

        assertNotNull(gasto.getCreadoEn());
        assertFalse(gasto.getCreadoEn().isBefore(antes));
        assertFalse(gasto.getCreadoEn().isAfter(LocalDateTime.now()));
    }

    @Test
    void alGuardarConCreadoEn_noLoPisa() throws Exception {
        GastoExtra gasto = new GastoExtra();
        LocalDateTime puesta = LocalDateTime.of(2026, 12, 11, 9, 30);
        gasto.setCreadoEn(puesta);

        alCrear(gasto);

        assertEquals(puesta, gasto.getCreadoEn());
    }
}
