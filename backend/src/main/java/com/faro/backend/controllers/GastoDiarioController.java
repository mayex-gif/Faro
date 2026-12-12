package com.faro.backend.controllers;

import com.faro.backend.config.security.UsuarioDetalles;
import com.faro.backend.dto.CierreDiarioDTO;
import com.faro.backend.dto.DiaDeGastoDTO;
import com.faro.backend.dto.GastoExtraDTO;
import com.faro.backend.dto.GastoExtraRequestDTO;
import com.faro.backend.dto.ParteDiarioDTO;
import com.faro.backend.dto.reportes.AtajoTemporalReporte;
import com.faro.backend.dto.ResumenGastoHoyDTO;
import com.faro.backend.exceptions.DatoInvalidoException;
import com.faro.backend.services.DiaDeGasto;
import com.faro.backend.services.ExportacionCsvService;
import com.faro.backend.services.ParteDiario;
import com.faro.backend.services.GastoDiarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

/**
 * El gasto del día: la caja de cada día (OT finalizadas + gastos extra) y su cierre.
 * El encargado ve todo y cierra el día; el capataz solo carga gastos extra y ve los suyos de hoy.
 * Al principio de CADA pedido se cierran los días pendientes (el cierre automático "perezoso": Render se duerme
 * y el reloj de medianoche puede no haber corrido). Si eso falla, el pedido sigue igual.
 */
@RestController
@RequestMapping("/api/gasto-diario")
@Tag(name = "Gasto del día",
        description = "La caja de cada día: gasto de las OT finalizadas + gastos extra. Se cierra a las 00:00 (hora de Argentina) o a mano.")
public class GastoDiarioController {

    private final GastoDiarioService service;
    private final ExportacionCsvService exportacionCsvService;

    public GastoDiarioController(GastoDiarioService service, ExportacionCsvService exportacionCsvService) {
        this.service = service;
        this.exportacionCsvService = exportacionCsvService;
    }

    @GetMapping
    @PreAuthorize("hasRole('ENCARGADO_CORRALON')")
    @Operation(summary = "La caja de un día",
            description = "OT finalizadas ese día (hora de Argentina, sin canceladas), gastos extra, totales y, si el día está "
                    + "cerrado, cuánto había al cerrar y los ajustes posteriores. Sin fecha = hoy.")
    public DiaDeGastoDTO dia(@Parameter(description = "AAAA-MM-DD; sin fecha = hoy") @RequestParam(required = false) String fecha) {
        service.cerrarDiasPendientesSinFallar();
        LocalDate dia = fecha == null ? service.hoy() : leerFecha(fecha);
        return DiaDeGastoDTO.desde(service.calcularDia(dia));
    }

    @GetMapping("/hoy/resumen")
    @PreAuthorize("hasRole('ENCARGADO_CORRALON')")
    @Operation(summary = "Resumen del gasto de hoy", description = "El total y la cantidad de OT de hoy (botón \"Gasto de hoy\").")
    public ResumenGastoHoyDTO resumenDeHoy() {
        service.cerrarDiasPendientesSinFallar();
        DiaDeGasto hoy = service.resumenDeHoy();
        return new ResumenGastoHoyDTO(hoy.total(), hoy.ordenes().size());
    }

    @GetMapping("/mis-extras")
    @PreAuthorize("hasAnyRole('ENCARGADO_CORRALON', 'CAPATAZ_CUADRILLA')")
    @Operation(summary = "Mis gastos extra de hoy", description = "Los que cargó la persona que hace el pedido, en el día de hoy.")
    public List<GastoExtraDTO> misExtras(@Parameter(hidden = true) @AuthenticationPrincipal UsuarioDetalles usuario) {
        service.cerrarDiasPendientesSinFallar();
        return service.misExtras(usuario.getUsuario()).stream().map(GastoExtraDTO::desde).toList();
    }

    @PostMapping("/extras")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ENCARGADO_CORRALON', 'CAPATAZ_CUADRILLA')")
    @Operation(summary = "Cargar un gasto extra",
            description = "Concepto y monto. El capataz siempre carga en hoy; el encargado puede elegir un día (no futuro), "
                    + "incluso uno cerrado (entra como ajuste posterior).")
    public GastoExtraDTO crearExtra(@Valid @RequestBody GastoExtraRequestDTO pedido,
                                    @Parameter(hidden = true) @AuthenticationPrincipal UsuarioDetalles usuario) {
        service.cerrarDiasPendientesSinFallar();
        return GastoExtraDTO.desde(service.crearExtra(pedido, usuario.getUsuario()));
    }

    @DeleteMapping("/extras/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ENCARGADO_CORRALON', 'CAPATAZ_CUADRILLA')")
    @Operation(summary = "Borrar un gasto extra",
            description = "El encargado, cualquiera. El capataz, solo uno suyo y mientras el día no esté cerrado.")
    public void borrarExtra(@PathVariable Long id,
                            @Parameter(hidden = true) @AuthenticationPrincipal UsuarioDetalles usuario) {
        service.cerrarDiasPendientesSinFallar();
        service.borrarExtra(id, usuario.getUsuario());
    }

    @PostMapping("/{fecha}/cerrar")
    @PreAuthorize("hasRole('ENCARGADO_CORRALON')")
    @Operation(summary = "Cerrar el día a mano",
            description = "Se puede cerrar hoy o un día anterior que no se cerró. 409 si ya está cerrado; 400 si la fecha es futura.")
    public CierreDiarioDTO cerrar(@PathVariable String fecha,
                                  @Parameter(hidden = true) @AuthenticationPrincipal UsuarioDetalles usuario) {
        service.cerrarDiasPendientesSinFallar();
        LocalDate dia = leerFecha(fecha);
        String nombre = usuario.getUsuario().getNombre() + " " + usuario.getUsuario().getApellido();
        return CierreDiarioDTO.desde(service.cerrarManual(dia, nombre));
    }

    @GetMapping("/partes")
    @PreAuthorize("hasRole('ENCARGADO_CORRALON')")
    @Operation(summary = "Partes diarios",
            description = "Los días con movimiento (o con cierre) del período, del más nuevo al más viejo. "
                    + "El período se pide como en Reportes: desde/hasta (AAAA-MM-DD) o atajo HOY, SEMANA, MES o AÑO "
                    + "(sin nada = el mes en curso). Máximo 366 días.")
    public List<ParteDiarioDTO> partes(@RequestParam(required = false) String desde,
                                       @RequestParam(required = false) String hasta,
                                       @RequestParam(required = false) String atajo) {
        service.cerrarDiasPendientesSinFallar();
        return service.partes(leerFechaOpcional(desde), leerFechaOpcional(hasta), leerAtajo(atajo)).stream()
                .map(ParteDiarioDTO::desde).toList();
    }

    @GetMapping("/partes/csv")
    @PreAuthorize("hasRole('ENCARGADO_CORRALON')")
    @Operation(summary = "Exportar los partes diarios a CSV",
            description = "El mismo período que /partes. Columnas: Fecha, Estado, Cerrado por, OTs, Gasto OTs, Gastos extra, "
                    + "Total, Ajustes posteriores.")
    public ResponseEntity<byte[]> partesCsv(@RequestParam(required = false) String desde,
                                            @RequestParam(required = false) String hasta,
                                            @RequestParam(required = false) String atajo) {
        service.cerrarDiasPendientesSinFallar();
        List<ParteDiario> partes = service.partes(leerFechaOpcional(desde), leerFechaOpcional(hasta), leerAtajo(atajo));
        byte[] csv = exportacionCsvService.generarCsvPartes(partes);
        String nombreArchivo = "partes-diarios-" + service.hoy() + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + nombreArchivo + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .contentLength(csv.length)
                .body(csv);
    }

    private static LocalDate leerFechaOpcional(String texto) {
        return texto == null || texto.isBlank() ? null : leerFecha(texto);
    }

    // El atajo también se lee a mano, por el mismo motivo que la fecha
    private static AtajoTemporalReporte leerAtajo(String texto) {
        if (texto == null || texto.isBlank()) {
            return null;
        }
        try {
            return AtajoTemporalReporte.valueOf(texto.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new DatoInvalidoException("atajo", "El atajo tiene que ser HOY, SEMANA, MES o AÑO");
        }
    }

    // La fecha se lee a mano para que una mal escrita responda 400 con el formato de siempre {estado, mensaje, errores}
    private static LocalDate leerFecha(String texto) {
        try {
            return LocalDate.parse(texto);
        } catch (DateTimeParseException e) {
            throw new DatoInvalidoException("fecha", "La fecha tiene que ser AAAA-MM-DD (ej: 2026-12-11)");
        }
    }
}
