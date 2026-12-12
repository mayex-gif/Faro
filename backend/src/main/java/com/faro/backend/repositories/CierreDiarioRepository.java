package com.faro.backend.repositories;

import com.faro.backend.models.CierreDiario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

/** Los cierres de la caja del día: como mucho uno por fecha. */
public interface CierreDiarioRepository extends JpaRepository<CierreDiario, Long> {

    Optional<CierreDiario> findByFecha(LocalDate fecha);

    boolean existsByFecha(LocalDate fecha);
}
