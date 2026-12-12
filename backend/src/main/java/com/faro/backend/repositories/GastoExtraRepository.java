package com.faro.backend.repositories;

import com.faro.backend.models.GastoExtra;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    // Los días anteriores a uno que tienen gastos extra (para encontrar los días que faltan cerrar)
    @Query("select distinct g.fecha from GastoExtra g where g.fecha < :antesDe")
    List<LocalDate> fechasConGastosAntesDe(@Param("antesDe") LocalDate antesDe);

    // Todos los extras de un rango de días (los dos incluidos): una sola consulta para los partes diarios
    List<GastoExtra> findByFechaBetweenOrderByCreadoEnAsc(LocalDate desde, LocalDate hasta);
}
