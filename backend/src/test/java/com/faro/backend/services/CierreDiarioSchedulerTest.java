package com.faro.backend.services;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.*;

/** Un error en el cierre automático nunca puede tirar abajo el arranque ni la tarea programada. */
class CierreDiarioSchedulerTest {

    private final GastoDiarioService service = mock(GastoDiarioService.class);
    private final CierreDiarioScheduler scheduler = new CierreDiarioScheduler(service);

    @Test
    void alArrancar_llamaAlServicio() {
        when(service.cerrarDiasPendientes()).thenReturn(2);

        assertDoesNotThrow(() -> scheduler.run(null));

        verify(service).cerrarDiasPendientes();
    }

    @Test
    void alArrancar_siElServicioFallaNoSePropaga() {
        when(service.cerrarDiasPendientes()).thenThrow(new IllegalStateException("la base no responde"));

        assertDoesNotThrow(() -> scheduler.run(null));
    }

    @Test
    void ALaMedianoche_siElServicioFallaNoSePropaga() {
        when(service.cerrarDiasPendientes()).thenThrow(new IllegalStateException("la base no responde"));

        assertDoesNotThrow(scheduler::cerrarALaMedianoche);
    }
}
