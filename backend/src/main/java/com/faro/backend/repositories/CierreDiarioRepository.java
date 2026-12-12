package com.faro.backend.repositories;

import com.faro.backend.models.CierreDiario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Los cierres de la caja del día: como mucho uno por fecha. */
public interface CierreDiarioRepository extends JpaRepository<CierreDiario, Long> {

    Optional<CierreDiario> findByFecha(LocalDate fecha);

    boolean existsByFecha(LocalDate fecha);

    // Solo las fechas ya cerradas anteriores a un día (para saber cuáles faltan)
    @Query("select c.fecha from CierreDiario c where c.fecha < :antesDe")
    List<LocalDate> fechasCerradasAntesDe(@Param("antesDe") LocalDate antesDe);

    // Los cierres de un rango de días (los dos incluidos)
    List<CierreDiario> findByFechaBetween(LocalDate desde, LocalDate hasta);
}
