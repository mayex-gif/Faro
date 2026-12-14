package com.faro.backend.services;

import com.faro.backend.dto.CambioEstadoRequestDTO;
import com.faro.backend.dto.OrdenTrabajoDTO;
import com.faro.backend.dto.OrdenTrabajoRequestDTO;
import com.faro.backend.exceptions.OperacionNoPermitidaException;
import com.faro.backend.exceptions.RecursoNoEncontradoException;
import com.faro.backend.exceptions.SinPermisoException;
import com.faro.backend.exceptions.DatoInvalidoException;
import com.faro.backend.models.Cuadrilla;
import com.faro.backend.models.EstadoOrden;
import com.faro.backend.models.EventoOrden;
import com.faro.backend.models.OrdenTrabajo;
import com.faro.backend.models.PuntoInfraestructura;
import com.faro.backend.models.RolUsuario;
import com.faro.backend.models.TransicionEstado;
import com.faro.backend.models.Usuario;
import com.faro.backend.repositories.CuadrillaRepository;
import com.faro.backend.repositories.EstadoOrdenRepository;
import com.faro.backend.repositories.EventoOrdenRepository;
import com.faro.backend.repositories.OrdenTrabajoRepository;
import com.faro.backend.repositories.PuntoInfraestructuraRepository;
import com.faro.backend.repositories.TransicionEstadoRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Lógica de negocio de las Órdenes de Trabajo: crear, modificar, consultar, asignar y reasignar.
 * Cada cambio de estado, cada asignación y cada reasignación de cuadrilla se anota en la bitácora (EventoOrden),
 * que es la base de la Ficha Histórica del Lugar.
 */
@Service
public class OrdenTrabajoService {

    // Estado en el que queda una OT cuando se le asigna una cuadrilla (ver buscarEstadoDestinoAsignacion).
    private static final String ESTADO_AL_ASIGNAR = "Planificada";

    private final OrdenTrabajoRepository ordenRepository;
    private final PuntoInfraestructuraRepository lugarRepository;
    private final EstadoOrdenRepository estadoRepository;
    private final TransicionEstadoRepository transicionRepository;
    private final CuadrillaRepository cuadrillaRepository;
    private final EventoOrdenRepository eventoRepository;

    public OrdenTrabajoService(OrdenTrabajoRepository ordenRepository,
                               PuntoInfraestructuraRepository lugarRepository,
                               EstadoOrdenRepository estadoRepository,
                               TransicionEstadoRepository transicionRepository,
                               CuadrillaRepository cuadrillaRepository,
                               EventoOrdenRepository eventoRepository) {
        this.ordenRepository = ordenRepository;
        this.lugarRepository = lugarRepository;
        this.estadoRepository = estadoRepository;
        this.transicionRepository = transicionRepository;
        this.cuadrillaRepository = cuadrillaRepository;
        this.eventoRepository = eventoRepository;
    }

    // ===================== CONSULTAS =====================

    /** Todas las OT, de la más nueva a la más vieja. */
    @Transactional(readOnly = true)
    public List<OrdenTrabajoDTO> listar() {
        return ordenRepository.findAll(Sort.by(Sort.Direction.DESC, "fechaCreacion")).stream()
                .map(this::convertirADto)
                .toList();
    }

    /** Las OT de un lugar (la base de la futura "ficha histórica del lugar"). */
    @Transactional(readOnly = true)
    public List<OrdenTrabajoDTO> listarPorLugar(Long lugarId) {
        if (!lugarRepository.existsById(lugarId)) {
            throw new RecursoNoEncontradoException("Lugar no encontrado");
        }
        return ordenRepository.findByLugarIdOrderByFechaCreacionDesc(lugarId).stream()
                .map(this::convertirADto)
                .toList();
    }

    /** Una OT por su id. */
    @Transactional(readOnly = true)
    public OrdenTrabajoDTO obtener(Long id) {
        return convertirADto(buscarOrden(id));
    }

    // ===================== ALTA Y MODIFICACIÓN =====================

    /** Alta normal, con señal: la fecha de creación es la del servidor, como siempre. */
    @Transactional
    public OrdenTrabajoDTO crear(OrdenTrabajoRequestDTO request) {
        return crear(request, null);
    }

    /**
     * Alta que puede traer la hora real en que se cargó la OT en el celular (`hechoEn`).
     * La usa el camino sin señal: una OT cargada a las 8 de la mañana en un barrio sin
     * internet, que sincroniza a las 18, tiene que quedar con la hora en que se cargó.
     * Si `hechoEn` viene null no cambia nada respecto del alta normal.
     */
    @Transactional
    public OrdenTrabajoDTO crear(OrdenTrabajoRequestDTO request, OffsetDateTime hechoEn) {
        OrdenTrabajo orden = new OrdenTrabajo();
        copiarDatos(request, orden);
        orden.setEstado(buscarEstadoInicial()); // toda OT nueva arranca en el estado inicial
        LocalDateTime cargadaEn = horaDeCarga(hechoEn);
        if (cargadaEn != null) {
            orden.setFechaCreacion(cargadaEn);
        }
        // Si quedó en null, la pone OrdenTrabajo.alCrear() con la hora del servidor
        return convertirADto(ordenRepository.save(orden));
    }

    /**
     * La hora en que se cargó la OT en el celular, pasada a la zona del servidor.
     * Devuelve null cuando hay que usar la hora del servidor.
     *
     * No se le cree al celular si no manda la hora o si tiene el reloj adelantado: misma
     * regla que ComentarioService.horaValida, que ya hace esto con los comentarios. Se
     * repite acá a propósito: son tres líneas, y mover la de los comentarios, que ya
     * funciona, es más riesgoso que repetirla.
     */
    private LocalDateTime horaDeCarga(OffsetDateTime hechoEn) {
        if (hechoEn == null || hechoEn.isAfter(OffsetDateTime.now())) {
            return null;
        }
        return enHoraDelServidor(hechoEn);
    }

    /**
     * Un instante que mandó el celular, pasado a la zona del servidor. **Al MISMO instante**, no a
     * la hora que mostraba la pantalla del celular: las fechas de la aplicación son LocalDateTime
     * en la zona del servidor y se comparan con LocalDateTime.now() en todas partes. Con un
     * momento.toLocalDateTime() el dato quedaría corrido tantas horas como diferencia haya entre
     * el huso del celular y el del servidor, no se vería en pantalla y aparecería meses después en
     * un número de un reporte que nadie puede explicar.
     *
     * Acá, en un solo lugar, para las tres fechas que vienen del celular: la de creación, la de
     * finalización y la del renglón de la bitácora.
     */
    private static LocalDateTime enHoraDelServidor(OffsetDateTime momento) {
        return momento.atZoneSameInstant(ZoneId.systemDefault()).toLocalDateTime();
    }

    @Transactional
    public OrdenTrabajoDTO modificar(Long id, OrdenTrabajoRequestDTO request) {
        OrdenTrabajo orden = buscarOrden(id);
        // Una OT cerrada (Finalizada, Cancelada) ya es historia: no se edita más
        if (orden.getEstado() != null && orden.getEstado().isCierre()) {
            throw new OperacionNoPermitidaException(
                    "No se puede modificar una orden en estado " + orden.getEstado().getNombre());
        }
        copiarDatos(request, orden);
        return convertirADto(ordenRepository.save(orden));
    }

    // ===================== CAMBIO DE ESTADO (el "árbitro") =====================

    /**
     * Pasa una OT a otro estado, SOLO si existe el camino en la tabla de transiciones.
     * Cambio hecho con señal: las fechas son las del servidor, como siempre.
     */
    @Transactional
    public OrdenTrabajoDTO cambiarEstado(Long id, CambioEstadoRequestDTO request, Usuario quienLaCambia) {
        return cambiarEstado(id, request, quienLaCambia, null);
    }

    /**
     * El mismo cambio de estado, pero con la hora real en que se hizo en el celular (`hechoEn`).
     * La usa el camino sin señal: un capataz que termina un trabajo a las 10 de la mañana en un
     * barrio sin señal y se conecta a las 18 tiene que quedar registrado cerrando a las 10.
     * Si `hechoEn` viene null no cambia nada respecto del cambio de estado normal.
     */
    @Transactional
    public OrdenTrabajoDTO cambiarEstado(Long id, CambioEstadoRequestDTO request, Usuario quienLaCambia,
                                         OffsetDateTime hechoEn) {
        OrdenTrabajo orden = buscarOrden(id);
        validarQuePuedeCambiarElEstado(orden, quienLaCambia);
        EstadoOrden nuevo = estadoRepository.findById(request.estadoId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Estado no encontrado"));
        EstadoOrden actual = orden.getEstado();

        // La pregunta clave del motor: ¿existe la flecha de "actual" a "nuevo"?
        if (actual == null || !transicionRepository.existsByOrigenIdAndDestinoId(actual.getId(), nuevo.getId())) {
            String desde = (actual == null) ? "sin estado" : actual.getNombre();
            throw new OperacionNoPermitidaException(
                    "No se puede pasar una orden de " + desde + " a " + nuevo.getNombre());
        }

        boolean finaliza = nuevo.isCierre() && !esCancelacion(nuevo);
        validarDatosDelCierre(request, finaliza);

        // Cuándo pasó esto, de la fuente que más sabe a la que menos:
        // 1) la hora que escribió la persona ("terminé a las 10"), que es la única que puede saberlo;
        // 2) la hora en que se cargó el cambio en el celular, si llegó y es creíble;
        // 3) la del servidor. null quiere decir esta última, y la ponen los @PrePersist.
        LocalDateTime declarada = horaDeCierreDeclarada(orden, request.terminadoEn());
        LocalDateTime cuando = declarada != null ? declarada : horaDeCarga(hechoEn);

        orden.setEstado(nuevo);
        if (nuevo.isCierre()) {
            orden.setFechaFinalizacion(cuando != null ? cuando : LocalDateTime.now());
        } else if (actual != null && actual.isCierre()) {
            orden.setFechaFinalizacion(null);
        }
        // Cuándo llegó el cierre al servidor: siempre la hora del servidor, nunca `cuando` (esa es cuándo
        // pasó). Una cancelación o volver a un estado abierto no es un cierre que cuente para el gasto.
        orden.setFinalizacionRecibidaEn(finaliza ? LocalDateTime.now() : null);
        if (!finaliza) {
            // Si la OT se canceló (o pasó a cualquier otro estado), el lugar queda como estaba
            OrdenTrabajo guardada = ordenRepository.save(orden);
            // Anotamos en la bitácora lo que pasó: de qué estado a qué estado, y cuándo
            eventoRepository.save(EventoOrden.cambioDeEstado(orden, actual, nuevo, cuando));
            return convertirADto(guardada);
        }

        // Pop-up de "Finalizar": la casilla "El lugar quedó funcionando" y "¿Cuánto se gastó en total?"
        PuntoInfraestructura lugar = orden.getLugar();
        boolean estabaFueraDeServicio = lugar != null && Boolean.FALSE.equals(lugar.getEstadoOperativo());
        dejarElLugarComoDijeron(lugar, request.lugarFunciona());
        // El gasto total (o, si llegó el dato viejo "gasto adicional", lo declarado + el adicional)
        BigDecimal gastoReal = request.gastoTotal(orden.getMontoAproximado());
        if (gastoReal != null) {
            orden.setGastoReal(gastoReal);
        }
        OrdenTrabajo guardada = ordenRepository.save(orden);
        // En la bitácora va el cambio de estado + lo del pop-up (para la ficha del lugar)
        Boolean volvioAFuncionar = estabaFueraDeServicio ? Boolean.TRUE.equals(lugar.getEstadoOperativo()) : null;
        eventoRepository.save(EventoOrden.finalizacion(orden, actual, nuevo, gastoReal, volvioAFuncionar, cuando));
        return convertirADto(guardada);
    }

    // La casilla y el gasto son del pop-up de "Finalizar": en otro cambio de estado no tienen sentido.
    private static void validarDatosDelCierre(CambioEstadoRequestDTO request, boolean finaliza) {
        if (finaliza) {
            return;
        }
        if (request.gastoReal() != null) {
            throw new DatoInvalidoException("gastoReal", "El gasto total se carga solo al finalizar la orden");
        }
        if (request.gastoAdicional() != null) {
            throw new DatoInvalidoException("gastoAdicional", "El gasto adicional se carga solo al finalizar la orden");
        }
        if (request.lugarFunciona() != null) {
            throw new DatoInvalidoException("lugarFunciona", "Si el lugar quedó funcionando se indica solo al finalizar la orden");
        }
        if (request.terminadoEn() != null) {
            throw new DatoInvalidoException("terminadoEn", "La hora en que terminó el trabajo se carga solo al finalizar la orden");
        }
    }

    /**
     * La hora en que la persona dice que terminó el trabajo, pasada a la zona del servidor.
     * Devuelve null si no la completó, y entonces se usa la hora en que se cargó el cierre.
     *
     * Las dos reglas son las que piden que el dato sea creíble: nadie termina un trabajo en el
     * futuro, y nadie lo termina antes de que la orden exista. Acá sí se rechaza con un error en
     * vez de usar la del servidor en silencio, porque este dato lo escribió una persona: si se
     * equivocó, tiene que poder corregirlo.
     */
    private LocalDateTime horaDeCierreDeclarada(OrdenTrabajo orden, OffsetDateTime terminadoEn) {
        if (terminadoEn == null) {
            return null;
        }
        LocalDateTime cuando = enHoraDelServidor(terminadoEn);
        if (cuando.isAfter(LocalDateTime.now())) {
            throw new DatoInvalidoException("terminadoEn", "La hora en que terminó el trabajo no puede ser futura");
        }
        if (orden.getFechaCreacion() != null && cuando.isBefore(orden.getFechaCreacion())) {
            throw new DatoInvalidoException("terminadoEn",
                    "La hora en que terminó el trabajo no puede ser anterior a la creación de la orden");
        }
        return cuando;
    }

    // Los estados son configurables: "Cancelada" se reconoce por el nombre (igual que en los reportes).
    // (Sin "private": también lo usa SincronizacionService.)
    static boolean esCancelacion(EstadoOrden estado) {
        return estado.getNombre() != null && estado.getNombre().trim().toLowerCase().startsWith("cancel");
    }

    /**
     * La casilla "El lugar quedó funcionando" del pop-up de "Finalizar" (sirve para todos los tipos de lugar):
     * - true  → el lugar vuelve a "Funciona".
     * - false → el lugar queda como está (ej: tiene otro trabajo abierto).
     * - null  → no vino la casilla (pantallas viejas, comandas sin señal de antes): lo de siempre,
     *           una luminaria vuelve sola a "Funciona" y los demás lugares quedan como están.
     * El lugar lo trajo Hibernate junto con la OT: al cambiarle los datos acá, se guarda solo al terminar
     * la transacción (y el cambio queda en la Auditoría).
     * Una luminaria a futuro no tiene OT, así que acá nunca se la marca como instalada: eso lo hace el encargado.
     */
    private static void dejarElLugarComoDijeron(PuntoInfraestructura lugar, Boolean lugarFunciona) {
        if (lugar == null || Boolean.FALSE.equals(lugar.getInstalada())) {
            return;
        }
        boolean ponerloEnFunciona = (lugarFunciona == null)
                ? PuntoInfraestructuraService.TIPO_LUMINARIA.equals(lugar.getTipo())
                : lugarFunciona;
        if (ponerloEnFunciona) {
            lugar.setEstadoOperativo(true);
        }
    }

    /**
     * ¿Esta persona puede mover esta orden?
     * - Encargado del corralón: cualquier orden.
     * - Capataz: solo las órdenes asignadas a SU cuadrilla (si no tiene cuadrilla o es de otra → 403).
     * - Cualquier otro rol: no (el controller ya lo frena; acá se repite por las dudas).
     */
    private void validarQuePuedeCambiarElEstado(OrdenTrabajo orden, Usuario usuario) {
        if (usuario == null) {
            throw new SinPermisoException("Hay que iniciar sesión para cambiar el estado de una orden");
        }
        if (usuario.getRol() == RolUsuario.ENCARGADO_CORRALON) {
            return;
        }
        if (usuario.getRol() == RolUsuario.CAPATAZ_CUADRILLA) {
            Cuadrilla cuadrilla = orden.getCuadrilla();
            if (cuadrilla == null || !Objects.equals(cuadrilla.getId(), usuario.getCuadrillaId())) {
                throw new SinPermisoException("Esta orden no es de tu cuadrilla");
            }
            return;
        }
        throw new SinPermisoException("Tu rol no puede cambiar el estado de las órdenes");
    }

    // ===================== ASIGNACIÓN A CUADRILLAS =====================

    /**
     * Asigna una OT a una cuadrilla.
     * 1. Verifica que la orden esté pendiente (en estado inicial).
     * 2. Verifica que la cuadrilla exista y esté disponible (en servicio).
     * 3. Verifica que la cuadrilla cubra el tipo de trabajo de la OT.
     * 4. Deja la orden "Planificada": ya tiene quién la haga, pero todavía no empezó.
     *    El capataz la pasa a "En curso" cuando arranca (desde Mis tareas).
     */
    @Transactional
    public OrdenTrabajoDTO asignarCuadrilla(Long id, Long cuadrillaId) {
        OrdenTrabajo orden = buscarOrden(id);

        if (orden.getEstado() == null || !orden.getEstado().isInicial()) {
            throw new OperacionNoPermitidaException("La orden de trabajo ya no está pendiente");
        }

        Cuadrilla cuadrilla = buscarCuadrilla(cuadrillaId);
        validarQuePuedeHacerla(cuadrilla, orden);

        EstadoOrden estadoAnterior = orden.getEstado();
        EstadoOrden estadoDestino = buscarEstadoDestinoAsignacion(estadoAnterior);

        orden.setCuadrilla(cuadrilla);
        orden.setEstado(estadoDestino);

        OrdenTrabajo guardada = ordenRepository.save(orden);
        // Anotamos en la bitácora: qué cuadrilla se asignó y cómo cambió el estado
        eventoRepository.save(EventoOrden.asignacionDeCuadrilla(orden, cuadrilla, estadoAnterior, estadoDestino));
        return convertirADto(guardada);
    }

    /**
     * Pasa una OT que ya tiene cuadrilla a OTRA cuadrilla (tarjeta 18).
     * 1. Verifica que la orden no esté cerrada (Finalizada, Cancelada).
     * 2. Verifica que la orden ya tenga una cuadrilla (si no, lo que corresponde es asignarla).
     * 3. Verifica que la cuadrilla nueva exista y sea distinta de la actual.
     * 4. Verifica que la cuadrilla nueva esté disponible y cubra el tipo de trabajo (igual que al asignar).
     * 5. Cambia la cuadrilla SIN tocar el estado y lo anota en la bitácora.
     */
    @Transactional
    public OrdenTrabajoDTO reasignarCuadrilla(Long id, Long cuadrillaId) {
        OrdenTrabajo orden = buscarOrden(id);

        EstadoOrden estado = orden.getEstado();
        if (estado != null && estado.isCierre()) {
            throw new OperacionNoPermitidaException(
                    "No se puede reasignar una orden en estado " + estado.getNombre());
        }

        Cuadrilla anterior = orden.getCuadrilla();
        if (anterior == null) {
            throw new OperacionNoPermitidaException("La orden de trabajo no tiene una cuadrilla asignada");
        }

        Cuadrilla nueva = buscarCuadrilla(cuadrillaId);
        if (Objects.equals(anterior.getId(), nueva.getId())) {
            throw new OperacionNoPermitidaException(
                    "La orden de trabajo ya está asignada a " + nueva.getNombre());
        }
        validarQuePuedeHacerla(nueva, orden);

        orden.setCuadrilla(nueva); // el estado queda como estaba

        OrdenTrabajo guardada = ordenRepository.save(orden);
        // Anotamos en la bitácora: de qué cuadrilla a qué cuadrilla pasó
        eventoRepository.save(EventoOrden.reasignacionDeCuadrilla(orden, anterior, nueva));
        return convertirADto(guardada);
    }

    // Las reglas que comparten asignar y reasignar: la cuadrilla tiene que estar en servicio
    // y saber hacer ese tipo de trabajo.
    private void validarQuePuedeHacerla(Cuadrilla cuadrilla, OrdenTrabajo orden) {
        if (!cuadrilla.isDisponible()) {
            throw new OperacionNoPermitidaException(
                    "La cuadrilla " + cuadrilla.getNombre() + " no se encuentra disponible");
        }

        if (!cuadrilla.getTiposTrabajo().contains(orden.getTipo())) {
            throw new OperacionNoPermitidaException(
                    "La cuadrilla " + cuadrilla.getNombre() + " no realiza trabajos de tipo " + orden.getTipo());
        }
    }

    // Al asignar, la OT queda "Planificada" (aunque el flujo también permita ir directo a "En curso"):
    // tener cuadrilla no es lo mismo que haber empezado. Si el flujo configurado no tiene el camino
    // a "Planificada", se usa el primer estado permitido que no cierre la orden.
    private EstadoOrden buscarEstadoDestinoAsignacion(EstadoOrden estadoActual) {
        List<TransicionEstado> transiciones = transicionRepository.findByOrigenId(estadoActual.getId());

        Optional<EstadoOrden> planificada = transiciones.stream()
                .map(TransicionEstado::getDestino)
                .filter(destino -> ESTADO_AL_ASIGNAR.equalsIgnoreCase(destino.getNombre()))
                .findFirst();

        if (planificada.isPresent()) {
            return planificada.get();
        }

        return transiciones.stream()
                .map(TransicionEstado::getDestino)
                .filter(destino -> !destino.isCierre())
                .findFirst()
                .orElseThrow(() -> new OperacionNoPermitidaException(
                        "No hay un camino permitido para avanzar la orden desde su estado actual"));
    }

    // ===================== AYUDANTES =====================

    private OrdenTrabajo buscarOrden(Long id) {
        return ordenRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Orden de trabajo no encontrada"));
    }

    private Cuadrilla buscarCuadrilla(Long id) {
        return cuadrillaRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Cuadrilla no encontrada"));
    }

    private EstadoOrden buscarEstadoInicial() {
        return estadoRepository.findFirstByInicialTrue()
                .orElseThrow(() -> new IllegalStateException("No hay un estado inicial configurado"));
    }

    // Pasa los datos de la "comanda" a la entidad. Verifica que el lugar exista.
    private void copiarDatos(OrdenTrabajoRequestDTO request, OrdenTrabajo orden) {
        PuntoInfraestructura lugar = lugarRepository.findById(request.lugarId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Lugar no encontrado"));
        PuntoInfraestructuraService.validarQueAdmiteTrabajos(lugar); // las luminarias a futuro no llevan OT

        orden.setDescripcion(request.descripcion().trim());
        orden.setTipo(request.tipo());
        orden.setOrigen(request.origen());
        orden.setPrioridad(request.prioridad());
        orden.setLugar(lugar);
        boolean entreCalles = request.calleEntre1() != null && !request.calleEntre1().isBlank()
                && request.calleEntre2() != null && !request.calleEntre2().isBlank();
        boolean conAltura = request.altura() != null && !request.altura().isBlank();
        if ((request.calleEntre1() != null && !request.calleEntre1().isBlank())
                != (request.calleEntre2() != null && !request.calleEntre2().isBlank())) {
            throw new DatoInvalidoException("calleEntre1", "Completá las dos calles para indicar el tramo");
        }
        if (entreCalles && conAltura) throw new DatoInvalidoException("altura", "Elegí un tramo entre calles o una altura");
        if ((entreCalles || conAltura) && !"CALLE".equalsIgnoreCase(lugar.getTipo())) {
            throw new DatoInvalidoException("lugarId", "El detalle de altura o tramo solo se puede indicar para una infraestructura de tipo calle");
        }
        orden.setCalleEntre1(entreCalles ? request.calleEntre1().trim() : null);
        orden.setCalleEntre2(entreCalles ? request.calleEntre2().trim() : null);
        orden.setAltura(conAltura ? request.altura().trim() : null);
        // Tramo de calle: "por altura" no lleva tramo; sin tramo = toda la calle.
        // El PUT reemplaza todo: si la pantalla no manda el tramo, se borra.
        if (conAltura && request.tramo() != null) {
            throw new DatoInvalidoException("tramo", "Una OT por altura no lleva tramo marcado");
        }
        orden.setTramo(TramoDeCalle.validar(request.tramo(), lugar));
        orden.setMontoAproximado(request.montoAproximado());
    }

    private OrdenTrabajoDTO convertirADto(OrdenTrabajo orden) {
        EstadoOrden estado = orden.getEstado(); // puede ser null solo en OT viejas, antes del inicializador
        Cuadrilla cuadrilla = orden.getCuadrilla();
        return new OrdenTrabajoDTO(
                orden.getId(),
                orden.getDescripcion(),
                orden.getTipo(),
                orden.getOrigen(),
                orden.getPrioridad(),
                orden.getLugar().getId(),
                orden.getLugar().getNombre(),
                orden.getFechaCreacion(),
                estado != null ? estado.getId() : null,
                estado != null ? estado.getNombre() : null,
                estado != null ? estado.getColor() : null,
                cuadrilla != null ? cuadrilla.getId() : null,
                cuadrilla != null ? cuadrilla.getNombre() : null,
                orden.getFechaPlanificada(),
                orden.getFechaFinalizacion(),
                orden.getReglaMantenimiento() != null ? orden.getReglaMantenimiento().getId() : null,
                orden.getCalleEntre1(), orden.getCalleEntre2(), orden.getAltura(), orden.getMontoAproximado(),
                orden.getTramo(),
                orden.getGastoReal(),
                orden.getRecibidaEn()
        );
    }
}
