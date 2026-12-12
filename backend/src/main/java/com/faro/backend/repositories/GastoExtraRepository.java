package com.faro.backend.repositories;

import com.faro.backend.models.GastoExtra;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Los gastos extra (los que no son de ninguna OT), del día que se pida. */
public interface GastoExtraRepository extends JpaRepository<GastoExtra, Long> {

    List<GastoExtra> findByFechaOrderByCreadoEnAsc(LocalDate fecha);

    // Para el capataz: solo los que cargó él
    List<GastoExtra> findByFechaAndUsuarioIdOrderByCreadoEnAsc(LocalDate fecha, Long usuarioId);

    // Para que un reintento sin señal (misma comanda) no duplique el gasto
    Optional<GastoExtra> findByOperacionId(UUID operacionId);
}
