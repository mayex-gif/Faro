package com.faro.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

/**
 * La zona horaria de Faro y el reloj del servidor.
 *
 * ZONA_FARO decide QUÉ DÍA es (el día del pueblo va de 00:00 a 24:00 hora de Argentina).
 * Las fechas guardadas (fechaFinalizacion, cerradoEn...) están en la zona del SERVIDOR (la JVM),
 * que en Render y en docker-compose se fija con TZ=America/Argentina/Buenos_Aires, pero no hay que darlo por
 * hecho: por eso el rango de un día se calcula en ZONA_FARO y se convierte a la zona del servidor
 * antes de consultar (ver "Notas de la investigación" en diseno/gasto-diario/PLAN.md).
 *
 * El Clock es un bean para poder probar con relojes fijos. Su zona hace de "zona del servidor".
 */
@Configuration
public class ZonaHorariaFaro {

    public static final ZoneId ZONA_FARO = ZoneId.of("America/Argentina/Buenos_Aires");

    @Bean
    public Clock reloj() {
        return Clock.systemDefaultZone();
    }
}
