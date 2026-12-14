package com.faro.backend.repositories;

import com.faro.backend.models.*;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.Point;
import org.locationtech.jts.geom.PrecisionModel;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Prueba las consultas del gasto del día contra PostgreSQL real: el rango [desde, hasta) con el final excluido,
 * y el filtro de canceladas (nombre que empieza con "cancel", sin importar mayúsculas ni espacios).
 * Requiere FARO_POSTGRES_INTEGRATION_URL apuntando a una base de datos desechable,
 * ya que Hibernate crea y elimina su esquema durante esta prueba.
 */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=create-drop")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIfEnvironmentVariable(named = "FARO_POSTGRES_INTEGRATION_URL", matches = "jdbc:postgresql:.*")
class OrdenTrabajoRepositoryGastoDiarioPostgresIntegrationTest {

    @Autowired private OrdenTrabajoRepository repository;
    @Autowired private EntityManager entityManager;

    private PuntoInfraestructura lugar;
    private EstadoOrden enCurso;
    private EstadoOrden finalizada;
    private EstadoOrden cancelada;

    private static final LocalDateTime DESDE = LocalDateTime.of(2026, 12, 11, 3, 0);
    private static final LocalDateTime HASTA = LocalDateTime.of(2026, 12, 12, 3, 0);

    @DynamicPropertySource
    static void postgresProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("FARO_POSTGRES_INTEGRATION_URL"));
        registry.add("spring.datasource.username", () -> System.getenv().getOrDefault("FARO_POSTGRES_INTEGRATION_USERNAME", "faro"));
        registry.add("spring.datasource.password", () -> System.getenv().getOrDefault("FARO_POSTGRES_INTEGRATION_PASSWORD", "faro"));
    }

    @BeforeEach
    void cargarDatos() {
        lugar = new PuntoInfraestructura();
        lugar.setNombre("Plaza de prueba gasto diario");
        lugar.setTipo("ESPACIO_VERDE");
        Point ubicacion = new GeometryFactory(new PrecisionModel(), 4326).createPoint(new Coordinate(-64.14, -31.13));
        ubicacion.setSRID(4326);
        lugar.setUbicacion(ubicacion);
        entityManager.persist(lugar);

        enCurso = new EstadoOrden("En curso", "#9A4A12", false, false, 3);
        finalizada = new EstadoOrden("Finalizada", "#22633E", false, true, 4);
        cancelada = new EstadoOrden("  CANCELADA ", "#A52A27", false, true, 5);
        entityManager.persist(enCurso);
        entityManager.persist(finalizada);
        entityManager.persist(cancelada);

        orden(finalizada, DESDE);                    // entra: el inicio del rango está incluido
        orden(finalizada, HASTA.minusMinutes(1));    // entra
        orden(finalizada, HASTA);                    // NO entra: el final está excluido
        orden(finalizada, DESDE.minusMinutes(1));    // NO entra: del día anterior
        orden(cancelada, DESDE.plusHours(1));        // la trae la consulta del día (se filtra en Java)
        orden(enCurso, null);                        // no entra: no está cerrada
        entityManager.flush();
    }

    private void orden(EstadoOrden estado, LocalDateTime finalizacion) {
        OrdenTrabajo orden = new OrdenTrabajo();
        orden.setDescripcion("OT de prueba gasto diario");
        orden.setTipo(TipoTrabajo.PODA);
        orden.setOrigen(OrigenOrden.ORDEN_DIRECTA);
        orden.setPrioridad(PrioridadOrden.MEDIA);
        orden.setLugar(lugar);
        orden.setEstado(estado);
        orden.setFechaFinalizacion(finalizacion);
        entityManager.persist(orden);
    }

    @Test
    void finalizadasEntre_incluyeElInicioYExcluyeElFinal() {
        List<OrdenTrabajo> ordenes = repository.finalizadasEntre(DESDE, HASTA);

        assertThat(ordenes).extracting(OrdenTrabajo::getFechaFinalizacion)
                .containsExactlyInAnyOrder(DESDE, DESDE.plusHours(1), HASTA.minusMinutes(1));
    }

    @Test
    void fechasDeFinalizacionAntesDe_descartaLasCanceladasAunqueTengaMayusculasYEspacios() {
        List<LocalDateTime> fechas = repository.fechasDeFinalizacionAntesDe(HASTA.plusDays(1));

        assertThat(fechas).containsExactlyInAnyOrder(DESDE, HASTA.minusMinutes(1), HASTA, DESDE.minusMinutes(1));
    }
}
