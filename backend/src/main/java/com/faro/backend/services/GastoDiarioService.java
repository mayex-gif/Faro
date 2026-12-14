package com.faro.backend.services;

import com.faro.backend.exceptions.DatoInvalidoException;
import com.faro.backend.dto.GastoExtraRequestDTO;
import com.faro.backend.dto.GastoExtraSinSenalDTO;
import com.faro.backend.dto.reportes.AtajoTemporalReporte;
import com.faro.backend.exceptions.OperacionNoPermitidaException;
import com.faro.backend.exceptions.RangoReporteInvalidoException;
import com.faro.backend.exceptions.RecursoNoEncontradoException;
import com.faro.backend.exceptions.SinPermisoException;
import com.faro.backend.models.CierreDiario;
import com.faro.backend.models.GastoExtra;
import com.faro.backend.models.OrdenTrabajo;
import com.faro.backend.models.RolUsuario;
import com.faro.backend.models.Usuario;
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
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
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
        return armarDia(fecha, cierre, ordenesDelDia(fecha), extraRepository.findByFechaOrderByCreadoEnAsc(fecha));
    }

    /**
     * Arma la caja de un día con lo que ya se leyó. Es el único lugar con las reglas (gasto de cada OT, tardías,
     * totales y ajustes): lo usan calcularDia (un día) y partes (muchos días con las mismas tres consultas).
     */
    private DiaDeGasto armarDia(LocalDate fecha, CierreDiario cierre, List<OrdenTrabajo> ordenes, List<GastoExtra> extras) {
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

    // ===================== Partes diarios =====================

    private static final int MAX_DIAS_DE_PARTES = 366;

    /**
     * Los días con movimiento (o con cierre) de un período, del más nuevo al más viejo. Con tres consultas para todo
     * el rango (OT, extras y cierres), sin una por día. El período se resuelve como en Reportes (desde/hasta o atajo).
     * Antes de armar, cierra los días pasados del período que tuvieron movimiento y siguen sin cierre.
     */
    public List<ParteDiario> partes(LocalDate desde, LocalDate hasta, AtajoTemporalReporte atajo) {
        LocalDate hoy = hoy();
        LocalDate[] rango = ReporteService.resolverRango(desde, hasta, atajo, hoy);
        if (ChronoUnit.DAYS.between(rango[0], rango[1]) >= MAX_DIAS_DE_PARTES) {
            throw new RangoReporteInvalidoException("El período no puede ser de más de " + MAX_DIAS_DE_PARTES + " días");
        }

        Map<LocalDate, List<OrdenTrabajo>> ordenesPorDia = ordenRepository
                .finalizadasEntre(inicioDelDia(rango[0]), inicioDelDia(rango[1].plusDays(1))).stream()
                .filter(o -> !OrdenTrabajoService.esCancelacion(o.getEstado()))
                .collect(Collectors.groupingBy(o -> diaDeArgentina(o.getFechaFinalizacion())));
        Map<LocalDate, List<GastoExtra>> extrasPorDia = extraRepository
                .findByFechaBetweenOrderByCreadoEnAsc(rango[0], rango[1]).stream()
                .collect(Collectors.groupingBy(GastoExtra::getFecha));
        Map<LocalDate, CierreDiario> cierres = cierresDe(rango);

        // Los días pasados con movimiento y sin cierre se cierran ahora (igual que calcularDia)
        Set<LocalDate> conMovimiento = new TreeSet<>(ordenesPorDia.keySet());
        conMovimiento.addAll(extrasPorDia.keySet());
        boolean intentoCerrar = false;
        for (LocalDate dia : conMovimiento) {
            if (dia.isBefore(hoy) && !cierres.containsKey(dia)) {
                cerrarAutomaticamente(dia);
                intentoCerrar = true;
            }
        }
        if (intentoCerrar) {
            cierres = cierresDe(rango);
        }

        Set<LocalDate> dias = new TreeSet<>(Comparator.reverseOrder());
        dias.addAll(conMovimiento);
        dias.addAll(cierres.keySet());
        List<ParteDiario> partes = new ArrayList<>();
        for (LocalDate dia : dias) {
            if (dia.isBefore(rango[0]) || dia.isAfter(rango[1])) {
                continue;
            }
            partes.add(ParteDiario.desde(armarDia(dia, cierres.get(dia), ordenesPorDia.getOrDefault(dia, List.of()),
                    extrasPorDia.getOrDefault(dia, List.of()))));
        }
        return partes;
    }

    private Map<LocalDate, CierreDiario> cierresDe(LocalDate[] rango) {
        return cierreRepository.findByFechaBetween(rango[0], rango[1]).stream()
                .collect(Collectors.toMap(CierreDiario::getFecha, c -> c, (a, b) -> a));
    }

    // El día (en hora de Argentina) de una fecha guardada en la zona del servidor
    private LocalDate diaDeArgentina(LocalDateTime enZonaDelServidor) {
        return enZonaDelServidor.atZone(clock.getZone()).withZoneSameInstant(ZONA_FARO).toLocalDate();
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
            dias.add(diaDeArgentina(fin));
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

    /** Lo que usan los pedidos del usuario: un error en el cierre perezoso no puede hacer fallar el pedido. */
    public void cerrarDiasPendientesSinFallar() {
        try {
            cerrarDiasPendientes();
        } catch (Exception e) {
            log.error("No se pudieron cerrar los días pendientes del gasto del día: {}", e.getMessage(), e);
        }
    }

    // ===================== Resumen de hoy =====================

    /** La caja de hoy (para el botón "Gasto de hoy" y el menú: el total y la cantidad de OT). */
    public DiaDeGasto resumenDeHoy() {
        return calcularDia(hoy());
    }

    // ===================== Gastos extra =====================

    /**
     * Carga un gasto extra con señal. El capataz siempre carga en el día de hoy (se ignora la fecha que mande).
     * El encargado puede elegir el día (null = hoy), nunca uno futuro; si el día ya está cerrado, el gasto
     * entra igual y queda como "llegó después del cierre" (ajuste posterior).
     */
    public DiaDeGasto.ExtraDelDia crearExtra(GastoExtraRequestDTO pedido, Usuario usuario) {
        if (usuario == null || (usuario.getRol() != RolUsuario.CAPATAZ_CUADRILLA
                && usuario.getRol() != RolUsuario.ENCARGADO_CORRALON)) {
            throw new SinPermisoException("Tu rol no puede cargar gastos extra");
        }
        LocalDate fecha = hoy();
        if (usuario.getRol() == RolUsuario.ENCARGADO_CORRALON && pedido.fecha() != null) {
            if (pedido.fecha().isAfter(fecha)) {
                throw new DatoInvalidoException("fecha", "No se puede cargar un gasto en un día que todavía no llegó");
            }
            fecha = pedido.fecha();
        }
        return conTardio(extraRepository.save(nuevoExtra(usuario, fecha, pedido.concepto(), pedido.monto())));
    }

    /** Los gastos extra que cargó este usuario hoy (la pantalla del capataz). */
    public List<DiaDeGasto.ExtraDelDia> misExtras(Usuario usuario) {
        LocalDate hoy = hoy();
        CierreDiario cierre = cierreRepository.findByFecha(hoy).orElse(null);
        return extraRepository.findByFechaAndUsuarioIdOrderByCreadoEnAsc(hoy, usuario.getId()).stream()
                .map(e -> new DiaDeGasto.ExtraDelDia(e, esTardia(cierre, e.getCreadoEn())))
                .toList();
    }

    /**
     * Borra un gasto extra. El encargado, cualquiera. El capataz, solo uno suyo y mientras su día siga abierto
     * (si no, el cierre ya lo contó y borrarlo cambiaría un día cerrado).
     */
    public void borrarExtra(Long id, Usuario usuario) {
        GastoExtra extra = extraRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Gasto extra no encontrado"));
        if (usuario == null) {
            throw new SinPermisoException("Hay que iniciar sesión para borrar un gasto extra");
        }
        if (usuario.getRol() == RolUsuario.CAPATAZ_CUADRILLA) {
            if (!Objects.equals(extra.getUsuarioId(), usuario.getId())) {
                throw new SinPermisoException("Este gasto extra no lo cargaste vos");
            }
            if (cierreRepository.existsByFecha(extra.getFecha())) {
                throw new OperacionNoPermitidaException("El día de este gasto ya está cerrado: no se puede borrar");
            }
        } else if (usuario.getRol() != RolUsuario.ENCARGADO_CORRALON) {
            throw new SinPermisoException("Tu rol no puede borrar gastos extra");
        }
        extraRepository.delete(extra);
    }

    /**
     * Un gasto extra cargado sin señal. El número de comanda (operacionId) es único: si llega dos veces
     * (el celular reintenta sin saber si la primera llegó) se devuelve el que ya estaba, sin duplicar.
     * Si ese número ya lo usó OTRA persona es un error (409).
     * El día sale de hechoEn (en hora de Argentina); si no viene o tiene el reloj adelantado, es hoy
     * (mismo criterio que OrdenTrabajoService.horaDeCarga). Si ese día ya se cerró, entra igual como tardío.
     */
    public DiaDeGasto.ExtraDelDia crearExtraSinSenal(UUID operacionId, GastoExtraSinSenalDTO pedido, Usuario usuario) {
        Optional<GastoExtra> previo = extraRepository.findByOperacionId(operacionId);
        if (previo.isPresent()) {
            return repetido(previo.get(), usuario);
        }
        boolean hechoEnCreible = pedido.hechoEn() != null && !pedido.hechoEn().isAfter(OffsetDateTime.now(clock));
        LocalDate fecha = hechoEnCreible ? LocalDate.ofInstant(pedido.hechoEn().toInstant(), ZONA_FARO) : hoy();
        GastoExtra extra = nuevoExtra(usuario, fecha, pedido.concepto(), pedido.monto());
        extra.setOperacionId(operacionId);
        extra.setHechoEn(hechoEnCreible ? pedido.hechoEn() : null);
        try {
            return conTardio(extraRepository.saveAndFlush(extra));
        } catch (DataIntegrityViolationException choque) {
            // Dos reintentos a la vez: el otro ganó. Se responde el que quedó guardado.
            GastoExtra guardado = extraRepository.findByOperacionId(operacionId).orElseThrow(() -> choque);
            return repetido(guardado, usuario);
        }
    }

    private DiaDeGasto.ExtraDelDia repetido(GastoExtra existente, Usuario usuario) {
        if (!Objects.equals(existente.getUsuarioId(), usuario.getId())) {
            throw new OperacionNoPermitidaException("Ese número de operación ya lo usó otra persona");
        }
        return conTardio(existente);
    }

    // creadoEn es la hora del servidor, puesta acá y no en el @PrePersist para que dependa del Clock (y se pueda probar)
    private GastoExtra nuevoExtra(Usuario usuario, LocalDate fecha, String concepto, BigDecimal monto) {
        GastoExtra extra = new GastoExtra();
        extra.setFecha(fecha);
        extra.setConcepto(concepto.trim());
        extra.setMonto(monto);
        extra.setCargadoPor(usuario.getNombre() + " " + usuario.getApellido());
        extra.setUsuarioId(usuario.getId());
        extra.setCuadrillaId(usuario.getCuadrillaId());
        extra.setCreadoEn(LocalDateTime.now(clock));
        return extra;
    }

    private DiaDeGasto.ExtraDelDia conTardio(GastoExtra extra) {
        CierreDiario cierre = cierreRepository.findByFecha(extra.getFecha()).orElse(null);
        return new DiaDeGasto.ExtraDelDia(extra, esTardia(cierre, extra.getCreadoEn()));
    }
}
