package com.faro.backend.services;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Dispara el cierre automático del gasto del día: a las 00:00 (hora de Argentina) si el servidor está despierto,
 * y al arrancar el backend (por si estaba dormido a medianoche). Se apaga con
 * faro.gasto-diario.cierre-automatico.enabled=false.
 * Un error acá NUNCA puede impedir que el backend arranque: se anota en el log y listo
 * (el próximo pedido a /api/gasto-diario vuelve a intentarlo).
 */
@Component
@ConditionalOnProperty(name = "faro.gasto-diario.cierre-automatico.enabled", havingValue = "true", matchIfMissing = true)
public class CierreDiarioScheduler implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CierreDiarioScheduler.class);

    private final GastoDiarioService service;

    public CierreDiarioScheduler(GastoDiarioService service) {
        this.service = service;
    }

    @Scheduled(cron = "0 0 0 * * *", zone = "America/Argentina/Buenos_Aires")
    public void cerrarALaMedianoche() {
        cerrarPendientes("a medianoche");
    }

    @Override
    public void run(ApplicationArguments args) {
        cerrarPendientes("al arrancar");
    }

    private void cerrarPendientes(String cuando) {
        try {
            int cerrados = service.cerrarDiasPendientes();
            log.info("Cierre automático del gasto del día ({}): {} días cerrados", cuando, cerrados);
        } catch (Exception e) {
            log.error("No se pudo hacer el cierre automático del gasto del día ({}): {}", cuando, e.getMessage(), e);
        }
    }
}
