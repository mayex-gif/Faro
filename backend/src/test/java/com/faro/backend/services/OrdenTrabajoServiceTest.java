package com.faro.backend.services;

import com.faro.backend.dto.OrdenTrabajoDTO;
import com.faro.backend.dto.OrdenTrabajoRequestDTO;
import com.faro.backend.exceptions.DatoInvalidoException;
import com.faro.backend.exceptions.RecursoNoEncontradoException;
import com.faro.backend.models.EstadoOrden;
import com.faro.backend.models.OrdenTrabajo;
import com.faro.backend.models.OrigenOrden;
import com.faro.backend.models.PrioridadOrden;
import com.faro.backend.models.PuntoInfraestructura;
import com.faro.backend.models.TipoTrabajo;
import com.faro.backend.repositories.CuadrillaRepository;
import com.faro.backend.repositories.EstadoOrdenRepository;
import com.faro.backend.repositories.OrdenTrabajoRepository;
import com.faro.backend.repositories.PuntoInfraestructuraRepository;
import com.faro.backend.repositories.TransicionEstadoRepository;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/**
 * Tests unitarios del OrdenTrabajoService.
 * Los dos repositories son mocks: no se usa la base de datos.
 */
@ExtendWith(MockitoExtension.class)
class OrdenTrabajoServiceTest {

    @Mock
    private OrdenTrabajoRepository ordenRepository;

    @Mock
    private PuntoInfraestructuraRepository lugarRepository;

    @Mock
    private EstadoOrdenRepository estadoRepository;

    @Mock
    private TransicionEstadoRepository transicionRepository;

    @Mock
    private CuadrillaRepository cuadrillaRepository;

    @InjectMocks
    private OrdenTrabajoService service;

    // ===================== Ayudantes =====================

    private PuntoInfraestructura lugar(Long id, String nombre) {
        PuntoInfraestructura lugar = new PuntoInfraestructura();
        lugar.setId(id);
        lugar.setNombre(nombre);
        return lugar;
    }

    private OrdenTrabajo orden(Long id, String descripcion, PuntoInfraestructura lugar) {
        OrdenTrabajo orden = new OrdenTrabajo();
        orden.setId(id);
        orden.setDescripcion(descripcion);
        orden.setTipo(TipoTrabajo.PODA);
        orden.setOrigen(OrigenOrden.ORDEN_DIRECTA);
        orden.setPrioridad(PrioridadOrden.MEDIA);
        orden.setLugar(lugar);
        orden.setFechaCreacion(LocalDateTime.of(2026, 10, 1, 10, 0));
        return orden;
    }

    // Lo que mandaría la pantalla
    private OrdenTrabajoRequestDTO pedido(String descripcion, Long lugarId) {
        return new OrdenTrabajoRequestDTO(descripcion, TipoTrabajo.CORTE_DE_PASTO,
                OrigenOrden.RECLAMO_VECINAL, PrioridadOrden.ALTA, lugarId);
    }

    // ===================== CONSULTAS =====================

    @Test
    void listar_devuelveLasOrdenesConElNombreDelLugar() {
        when(ordenRepository.findAll(any(Sort.class)))
                .thenReturn(List.of(orden(1L, "Podar el fresno", lugar(3L, "Plaza San Martín"))));

        List<OrdenTrabajoDTO> resultado = service.listar();

        assertEquals(1, resultado.size());
        assertEquals("Podar el fresno", resultado.get(0).descripcion());
        assertEquals(3L, resultado.get(0).lugarId());
        assertEquals("Plaza San Martín", resultado.get(0).lugarNombre());
    }

    @Test
    void listarPorLugar_existente_devuelveSoloSusOrdenes() {
        PuntoInfraestructura plaza = lugar(3L, "Plaza San Martín");
        when(lugarRepository.existsById(3L)).thenReturn(true);
        when(ordenRepository.findByLugarIdOrderByFechaCreacionDesc(3L))
                .thenReturn(List.of(orden(1L, "Podar", plaza), orden(2L, "Pintar bancos", plaza)));

        List<OrdenTrabajoDTO> resultado = service.listarPorLugar(3L);

        assertEquals(2, resultado.size());
    }

    @Test
    void listarPorLugar_inexistente_lanzaNoEncontrado() {
        when(lugarRepository.existsById(99L)).thenReturn(false);

        assertThrows(RecursoNoEncontradoException.class, () -> service.listarPorLugar(99L));
        // ni siquiera tiene que buscar las OT
        verify(ordenRepository, never()).findByLugarIdOrderByFechaCreacionDesc(any());
    }

    @Test
    void obtener_existente_devuelveLaOrden() {
        when(ordenRepository.findById(1L))
                .thenReturn(Optional.of(orden(1L, "Podar el fresno", lugar(3L, "Plaza"))));

        OrdenTrabajoDTO resultado = service.obtener(1L);

        assertEquals(1L, resultado.id());
        assertEquals("Podar el fresno", resultado.descripcion());
    }

    @Test
    void obtener_inexistente_lanzaNoEncontrado() {
        when(ordenRepository.findById(99L)).thenReturn(Optional.empty());

        RecursoNoEncontradoException error = assertThrows(RecursoNoEncontradoException.class,
                () -> service.obtener(99L));

        assertEquals("Orden de trabajo no encontrada", error.getMessage());
    }

    // ===================== ALTA =====================

    @Test
    void crear_conLugarExistente_guardaLaOrdenConSusDatos() {
        PuntoInfraestructura plaza = lugar(3L, "Plaza San Martín");
        when(lugarRepository.findById(3L)).thenReturn(Optional.of(plaza));
        EstadoOrden pendiente = new EstadoOrden("Pendiente", "#566A73", true, false, 1);
        pendiente.setId(1L);
        when(estadoRepository.findFirstByInicialTrue()).thenReturn(Optional.of(pendiente));
        // simulamos a la base: lo que llega a save() vuelve con id 10
        when(ordenRepository.save(any(OrdenTrabajo.class))).thenAnswer(invocacion -> {
            OrdenTrabajo guardada = invocacion.getArgument(0);
            guardada.setId(10L);
            return guardada;
        });

        // la descripción viene con espacios de más: el Service los tiene que sacar
        OrdenTrabajoDTO resultado = service.crear(pedido("  Cortar pasto  ", 3L));

        // Verificamos la respuesta
        assertEquals(10L, resultado.id());
        assertEquals("Cortar pasto", resultado.descripcion());
        assertEquals(TipoTrabajo.CORTE_DE_PASTO, resultado.tipo());
        assertEquals(OrigenOrden.RECLAMO_VECINAL, resultado.origen());
        assertEquals(PrioridadOrden.ALTA, resultado.prioridad());
        assertEquals("Plaza San Martín", resultado.lugarNombre());
        assertEquals("Pendiente", resultado.estadoNombre()); // arrancó en el estado inicial
        assertEquals("#566A73", resultado.estadoColor());

        // Y con el captor revisamos QUÉ se le pidió guardar a la base
        ArgumentCaptor<OrdenTrabajo> captor = ArgumentCaptor.forClass(OrdenTrabajo.class);
        verify(ordenRepository).save(captor.capture());
        assertSame(plaza, captor.getValue().getLugar()); // quedó atada al lugar correcto
    }

    // ===================== FECHA DE CREACIÓN (hora en que se cargó) =====================
    // OJO: el repository es un mock, así que el @PrePersist NO corre. Cuando no hay que
    // creerle al celular, lo único que se puede afirmar es que la orden se manda a guardar
    // con fechaCreacion en null; después el @PrePersist le pone la del servidor.

    private OrdenTrabajo ordenQueSeMandoAGuardar(Consumer<OrdenTrabajoService> alta) {
        when(lugarRepository.findById(3L)).thenReturn(Optional.of(lugar(3L, "Plaza San Martín")));
        EstadoOrden pendiente = new EstadoOrden("Pendiente", "#566A73", true, false, 1);
        pendiente.setId(1L);
        when(estadoRepository.findFirstByInicialTrue()).thenReturn(Optional.of(pendiente));
        when(ordenRepository.save(any(OrdenTrabajo.class))).thenAnswer(invocacion -> {
            OrdenTrabajo guardada = invocacion.getArgument(0);
            guardada.setId(10L);
            return guardada;
        });

        alta.accept(service);

        ArgumentCaptor<OrdenTrabajo> captor = ArgumentCaptor.forClass(OrdenTrabajo.class);
        verify(ordenRepository).save(captor.capture());
        return captor.getValue();
    }

    @Test
    void crear_conHechoEnDeAyer_guardaLaOrdenConLaFechaDeAyer() {
        OffsetDateTime ayer = OffsetDateTime.now().minusDays(1);

        OrdenTrabajo capturada = ordenQueSeMandoAGuardar(
                s -> s.crear(pedido("Cortar pasto", 3L), ayer));

        assertNotNull(capturada.getFechaCreacion());
        assertEquals(LocalDateTime.ofInstant(ayer.toInstant(), ZoneId.systemDefault()),
                capturada.getFechaCreacion());
        assertTrue(capturada.getFechaCreacion().isBefore(LocalDateTime.now().minusHours(23)));
    }

    @Test
    void crear_sinHechoEn_guardaLaOrdenSinFechaYLaPoneElPrePersist() {
        // Con el repository mockeado el @PrePersist no corre: acá solo se prueba que
        // no se inventó ninguna fecha; la del servidor la pone la base al persistir.
        OrdenTrabajo capturada = ordenQueSeMandoAGuardar(
                s -> s.crear(pedido("Cortar pasto", 3L), null));

        assertNull(capturada.getFechaCreacion());
    }

    @Test
    void crear_conHechoEnEnElFuturo_noLeCreeAlCelular() {
        // Reloj del celular adelantado: una orden "del futuro" no tiene sentido.
        // Igual que sin fecha: va a guardarse con null y el @PrePersist pone la del servidor.
        OffsetDateTime enElFuturo = OffsetDateTime.now().plusDays(2);

        OrdenTrabajo capturada = ordenQueSeMandoAGuardar(
                s -> s.crear(pedido("Cortar pasto", 3L), enElFuturo));

        assertNull(capturada.getFechaCreacion());
    }

    @Test
    void crear_conUnSoloArgumento_seComportaComoAntesYNoPoneFecha() {
        OrdenTrabajo capturada = ordenQueSeMandoAGuardar(
                s -> s.crear(pedido("Cortar pasto", 3L)));

        assertNull(capturada.getFechaCreacion());
    }

    @Test
    void crear_conHechoEnEnOtroHuso_guardaElMismoInstanteEnLaHoraDelServidor() {
        // El huso es +09:00 y NO -03:00 a propósito: esta máquina (y el servidor) están en -03:00,
        // así que con -03:00 el test pasaría igual aunque la conversión estuviera mal
        // (toLocalDateTime() da lo mismo que la conversión correcta). Con un huso lejano
        // la diferencia se nota. No "simplificar" a -03:00.
        OffsetDateTime hechoEn = OffsetDateTime.now(ZoneOffset.ofHours(9)).minusHours(5);

        OrdenTrabajo capturada = ordenQueSeMandoAGuardar(
                s -> s.crear(pedido("Cortar pasto", 3L), hechoEn));

        // Lo esperado se calcula por otro camino que el de la implementación
        assertEquals(LocalDateTime.ofInstant(hechoEn.toInstant(), ZoneId.systemDefault()),
                capturada.getFechaCreacion());

        // Y no se guardó la hora literal que mostraba la pantalla del celular.
        // Si el servidor justo está en +09:00 ambas coinciden y la afirmación no tiene sentido.
        Assumptions.assumeFalse(
                ZoneId.systemDefault().getRules().getOffset(hechoEn.toInstant()).equals(ZoneOffset.ofHours(9)),
                "El servidor está en +09:00: no se puede distinguir de la hora del celular");
        assertNotEquals(hechoEn.toLocalDateTime(), capturada.getFechaCreacion());
    }

    @Test
    void crear_conLugarInexistente_lanzaErrorYNoGuarda() {
        when(lugarRepository.findById(99L)).thenReturn(Optional.empty());

        RecursoNoEncontradoException error = assertThrows(RecursoNoEncontradoException.class,
                () -> service.crear(pedido("Cortar pasto", 99L)));

        assertEquals("Lugar no encontrado", error.getMessage());
        verify(ordenRepository, never()).save(any());
    }

    @Test
    void crear_enUnaLuminariaAFuturo_lanzaDatoInvalidoYNoGuarda() {
        PuntoInfraestructura aFuturo = lugar(8L, "Luminaria plan 2027");
        aFuturo.setTipo("LUMINARIA");
        aFuturo.setInstalada(false);
        when(lugarRepository.findById(8L)).thenReturn(Optional.of(aFuturo));

        DatoInvalidoException error = assertThrows(DatoInvalidoException.class,
                () -> service.crear(pedido("Cambiar lámpara", 8L)));

        assertEquals("lugarId", error.getCampo());
        assertEquals(PuntoInfraestructuraService.SIN_TRABAJOS_A_FUTURO, error.getMessage());
        verify(ordenRepository, never()).save(any());
    }

    @Test
    void crear_sinEstadoInicialConfigurado_lanzaErrorYNoGuarda() {
        when(lugarRepository.findById(3L)).thenReturn(Optional.of(lugar(3L, "Plaza")));
        when(estadoRepository.findFirstByInicialTrue()).thenReturn(Optional.empty());

        IllegalStateException error = assertThrows(IllegalStateException.class,
                () -> service.crear(pedido("Cortar pasto", 3L)));

        assertEquals("No hay un estado inicial configurado", error.getMessage());
        verify(ordenRepository, never()).save(any());
    }

    // ===================== MODIFICACIÓN =====================

    @Test
    void modificar_existente_actualizaLosDatosYPuedeCambiarDeLugar() {
        OrdenTrabajo existente = orden(5L, "Descripción vieja", lugar(3L, "Plaza San Martín"));
        PuntoInfraestructura otroLugar = lugar(4L, "Plazoleta Belgrano");
        when(ordenRepository.findById(5L)).thenReturn(Optional.of(existente));
        when(lugarRepository.findById(4L)).thenReturn(Optional.of(otroLugar));
        when(ordenRepository.save(any(OrdenTrabajo.class))).thenAnswer(invocacion -> invocacion.getArgument(0));

        OrdenTrabajoDTO resultado = service.modificar(5L, pedido("Descripción nueva", 4L));

        assertEquals(5L, resultado.id()); // el id no cambia
        assertEquals("Descripción nueva", resultado.descripcion());
        assertEquals(PrioridadOrden.ALTA, resultado.prioridad());
        assertEquals(4L, resultado.lugarId());
        assertEquals("Plazoleta Belgrano", resultado.lugarNombre());
    }

    @Test
    void modificar_inexistente_lanzaErrorYNoGuarda() {
        when(ordenRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class,
                () -> service.modificar(99L, pedido("Da igual", 3L)));

        verify(ordenRepository, never()).save(any());
    }
}