package com.faro.backend.services;

import com.faro.backend.exceptions.DatoInvalidoException;
import com.faro.backend.exceptions.OperacionNoPermitidaException;
import com.faro.backend.models.CierreDiario;
import com.faro.backend.models.GastoExtra;
import com.faro.backend.models.OrdenTrabajo;
import com.faro.backend.repositories.CierreDiarioRepository;
import com.faro.backend.repositories.GastoExtraRepository;
import com.faro.backend.repositories.OrdenTrabajoRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.atomic.AtomicReference;

import static com.faro.backend.config.ZonaHorariaFaro.ZONA_FARO;

/**
 * El gasto del día: suma lo gastado en las OT finalizadas ese día + los gastos extra, y cierra el día.
 *
 * Qué día es: lo decide ZONA_FARO (hora de Argentina). Las fechas guardadas están en la zona del servidor
 * (la del Clock), así que el rango [00:00, 24:00) de un día se convierte a la zona del servidor antes de consultar.
 *
 * Cierre automático "perezoso": Render free se duerme y un reloj del backend no corre si está dormido.
 * Por eso cerrarDiasPendientes() se llama a medianoche, al arrancar y al principio de cada pedido; es
 * idempotente. Siempre guarda cerradoEn = 00:00 del día siguiente, aunque lo dispare un pedido a las 8:00.
 */
@Service
public class GastoDiarioService {

    private static final Logger log = LoggerFactory.getLogger(GastoDiarioService.class);

    private final Clock clock;
    private final OrdenTrabajoRepository ordenRepository;
    private final GastoExtraRepository extraRepository;
    private final CierreDiarioRepository cierreRepository;
    // Cada cierre automático va en su propia transacción: si dos pedidos cierran el mismo día a la vez,
    // el que pierde falla por la fecha repetida sin arrastrar a los demás días.
    private final TransactionTemplate transaccionNueva;

    // El último "hoy" en que se revisaron los días pendientes: así no se recorre la historia en cada pedido
    private final AtomicReference<LocalDate> ultimoHoyRevisado = new AtomicReference<>();

    public GastoDiarioService(Clock clock, OrdenTrabajoRepository ordenRepository,
                              GastoExtraRepository extraRepository, CierreDiarioRepository cierreRepository,
                              PlatformTransactionManager transactionManager) {
        this.clock = clock;
        this.ordenRepository = ordenRepository;
        this.extraRepository = extraRepository;
        this.cierreRepository = cierreRepository;
        this.transaccionNueva = new TransactionTemplate(transactionManager);
        this.transaccionNueva.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    // ===================== Qué día es =====================

    public LocalDate hoy() {
        return LocalDate.ofInstant(clock.instant(), ZONA_FARO);
    }

    /** Las 00:00 de ese día en Argentina, expresadas en la zona del servidor (el inicio del rango, incluido). */
    LocalDateTime inicioDelDia(LocalDate fecha) {
        return fecha.atStartOfDay(ZONA_FARO).withZoneSameInstant(clock.getZone()).toLocalDateTime();
    }

    // ===================== Calcular el día =====================

    /**
     * La caja de un día. Si el día ya pasó, no tiene cierre y tuvo movimiento, antes se cierra solo
     * (así un día viejo al que le llegó movimiento tarde también queda cerrado).
     */
    public DiaDeGasto calcularDia(LocalDate fecha) {
        if (fecha.isBefore(hoy()) && !cierreRepository.existsByFecha(fecha) && tieneMovimiento(fecha)) {
            cerrarAutomaticamente(fecha);
        }
        CierreDiario cierre = cierreRepository.findByFecha(fecha).orElse(null);
        List<OrdenTrabajo> ordenes = ordenesDelDia(fecha);
        List<GastoExtra> extras = extraRepository.findByFechaOrderByCreadoEnAsc(fecha);

        List<DiaDeGasto.OrdenDelDia> filasOrdenes = ordenes.stream().map(o -> {
            BigDecimal gasto = gastoDe(o);
            return new DiaDeGasto.OrdenDelDia(o, gasto == null ? BigDecimal.ZERO : gasto, gasto != null,
                    esTardia(cierre, o.getFinalizacionRecibidaEn()));
        }).toList();
        List<DiaDeGasto.ExtraDelDia> filasExtras = extras.stream()
                .map(e -> new DiaDeGasto.ExtraDelDia(e, esTardia(cierre, e.getCreadoEn())))
                .toList();

        BigDecimal totalOrdenes = filasOrdenes.stream().map(DiaDeGasto.OrdenDelDia::gasto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalExtras = extras.stream().map(GastoExtra::getMonto).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal total = totalOrdenes.add(totalExtras);
        BigDecimal totalAlCerrar = cierre == null ? null
                : cierre.getTotalOrdenesAlCerrar().add(cierre.getTotalExtrasAlCerrar());
        BigDecimal ajustes = cierre == null ? null : total.subtract(totalAlCerrar);
        return new DiaDeGasto(fecha, cierre, filasOrdenes, filasExtras, totalOrdenes, totalExtras, total,
                totalAlCerrar, ajustes);
    }

    // Tardía = el día está cerrado y la cosa llegó al servidor después del cierre (null = no se sabe: no es tardía)
    private static boolean esTardia(CierreDiario cierre, LocalDateTime llegoEn) {
        return cierre != null && llegoEn != null && llegoEn.isAfter(cierre.getCerradoEn());
    }

    // Lo mismo que Reportes (#75): gastoReal, si no el monto aproximado, si no nada (null = sin gasto informado)
    private static BigDecimal gastoDe(OrdenTrabajo orden) {
        return orden.getGastoReal() != null ? orden.getGastoReal() : orden.getMontoAproximado();
    }

    // Las OT finalizadas ese día, sin las canceladas
    private List<OrdenTrabajo> ordenesDelDia(LocalDate fecha) {
        return ordenRepository.finalizadasEntre(inicioDelDia(fecha), inicioDelDia(fecha.plusDays(1))).stream()
                .filter(o -> !OrdenTrabajoService.esCancelacion(o.getEstado()))
                .toList();
    }

    private boolean tieneMovimiento(LocalDate fecha) {
        return !ordenesDelDia(fecha).isEmpty() || !extraRepository.findByFechaOrderByCreadoEnAsc(fecha).isEmpty();
    }

    // ===================== Cierre manual =====================

    /** El encargado cierra hoy, o un día anterior que todavía no se cerró. Un día sin movimiento también (totales 0). */
    public CierreDiario cerrarManual(LocalDate fecha, String nombreUsuario) {
        if (fecha.isAfter(hoy())) {
            throw new DatoInvalidoException("fecha", "No se puede cerrar un día que todavía no llegó");
        }
        if (cierreRepository.existsByFecha(fecha)) {
            throw yaCerrado(fecha);
        }
        CierreDiario cierre = nuevoCierre(fecha, CierreDiario.FORMA_MANUAL, nombreUsuario,
                LocalDateTime.now(clock), null);
        try {
            return cierreRepository.saveAndFlush(cierre);
        } catch (DataIntegrityViolationException choque) {
            // Otro pedido lo cerró justo antes (la fecha es única)
            throw yaCerrado(fecha);
        }
    }

    private static OperacionNoPermitidaException yaCerrado(LocalDate fecha) {
        return new OperacionNoPermitidaException("El día " + fecha + " ya está cerrado");
    }

    // ===================== Cierre automático =====================

    /**
     * Cierra un día en automático: forma AUTOMATICO, sin "cerradoPor", y cerradoEn = 00:00 del día siguiente
     * (NO "ahora"). La foto de totales cuenta solo lo que llegó hasta ese momento: lo que llegó después de
     * medianoche aparece como ajuste posterior aunque el cierre lo haya disparado un pedido a las 8:00.
     *
     * @return true si lo cerró; false si otro pedido se adelantó (la fecha es única)
     */
    public boolean cerrarAutomaticamente(LocalDate fecha) {
        LocalDateTime cerradoEn = inicioDelDia(fecha.plusDays(1));
        try {
            transaccionNueva.executeWithoutResult(estado -> cierreRepository.saveAndFlush(
                    nuevoCierre(fecha, CierreDiario.FORMA_AUTOMATICO, null, cerradoEn, cerradoEn)));
            return true;
        } catch (DataIntegrityViolationException choque) {
            log.debug("El día {} ya lo había cerrado otro pedido", fecha);
            return false;
        }
    }

    // Arma el cierre con la foto de totales. limite = hasta cuándo se cuenta lo que llegó (null = todo lo que haya).
    private CierreDiario nuevoCierre(LocalDate fecha, String forma, String cerradoPor,
                                     LocalDateTime cerradoEn, LocalDateTime limite) {
        BigDecimal totalOrdenes = ordenesDelDia(fecha).stream()
                .filter(o -> limite == null || o.getFinalizacionRecibidaEn() == null
                        || !o.getFinalizacionRecibidaEn().isAfter(limite))
                .map(o -> gastoDe(o) == null ? BigDecimal.ZERO : gastoDe(o))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalExtras = extraRepository.findByFechaOrderByCreadoEnAsc(fecha).stream()
                .filter(e -> limite == null || !e.getCreadoEn().isAfter(limite))
                .map(GastoExtra::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        CierreDiario cierre = new CierreDiario();
        cierre.setFecha(fecha);
        cierre.setForma(forma);
        cierre.setCerradoPor(cerradoPor);
        cierre.setCerradoEn(cerradoEn);
        cierre.setTotalOrdenesAlCerrar(totalOrdenes);
        cierre.setTotalExtrasAlCerrar(totalExtras);
        return cierre;
    }

    // ===================== Días pendientes =====================

    /**
     * Cierra en automático todos los días anteriores a hoy que tuvieron movimiento y no tienen cierre.
     * Si ya se revisó con este mismo "hoy", no hace nada (a medianoche "hoy" cambia y vuelve a revisar).
     * Un día viejo que recibe movimiento tarde lo cubre calcularDia.
     *
     * @return cuántos días cerró
     */
    public int cerrarDiasPendientes() {
        LocalDate hoy = hoy();
        if (hoy.equals(ultimoHoyRevisado.get())) {
            return 0;
        }
        // Días con OT finalizadas (sin canceladas: la consulta ya las descarta), en hora de Argentina
        Set<LocalDate> dias = new TreeSet<>();
        for (LocalDateTime fin : ordenRepository.fechasDeFinalizacionAntesDe(inicioDelDia(hoy))) {
            dias.add(fin.atZone(clock.getZone()).withZoneSameInstant(ZONA_FARO).toLocalDate());
        }
        dias.addAll(extraRepository.fechasConGastosAntesDe(hoy));
        dias.removeAll(cierreRepository.fechasCerradasAntesDe(hoy));
        dias.removeIf(dia -> !dia.isBefore(hoy)); // por si la conversión de zonas dejara pasar el día de hoy

        int cerrados = 0;
        for (LocalDate dia : dias) {
            if (cerrarAutomaticamente(dia)) {
                cerrados++;
            }
        }
        // Recién ahora: si algo falló antes, la próxima vez se vuelve a intentar
        ultimoHoyRevisado.set(hoy);
        return cerrados;
    }
}
