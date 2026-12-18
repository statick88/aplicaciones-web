using GestionProyectos.Data;
using GestionProyectos.Models;
using GestionProyectos.ViewModels;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Rendering;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace GestionProyectos.Controllers;

public sealed class AsignacionesController(ApplicationDbContext db, ILogger<AsignacionesController> logger) : Controller
{
    private IQueryable<Asignacion> ConNombres() => db.Asignaciones.AsNoTracking()
        .Include(a => a.Proyecto).Include(a => a.Empleado);

    public async Task<IActionResult> Index(CancellationToken ct) => View(await ConNombres()
        .OrderBy(a => a.Proyecto.Nombre).ThenBy(a => a.Empleado.Apellido).ThenBy(a => a.Empleado.Nombre).ToListAsync(ct));

    public async Task<IActionResult> Create(CancellationToken ct) => await Formulario(new(), ct);

    [HttpPost]
    public async Task<IActionResult> Create(AsignacionInput input, CancellationToken ct)
    {
        if (!ModelState.IsValid) return await Formulario(input, ct);
        var proyectoId = input.ProyectoId!.Value;
        var empleadoId = input.EmpleadoId!.Value;
        if (!await db.Proyectos.AnyAsync(p => p.ProyectoId == proyectoId, ct))
            ModelState.AddModelError(nameof(input.ProyectoId), "El proyecto seleccionado no existe.");
        if (!await db.Empleados.AnyAsync(e => e.EmpleadoId == empleadoId, ct))
            ModelState.AddModelError(nameof(input.EmpleadoId), "El empleado seleccionado no existe.");
        if (!ModelState.IsValid) return await Formulario(input, ct);

        if (await db.Asignaciones.AnyAsync(a => a.ProyectoId == proyectoId && a.EmpleadoId == empleadoId, ct))
        {
            ModelState.AddModelError(string.Empty, "La asignación ya existe.");
            return await Formulario(input, ct);
        }
        db.Asignaciones.Add(new Asignacion { ProyectoId = proyectoId, EmpleadoId = empleadoId });
        try
        {
            await db.SaveChangesAsync(ct);
            TempData["Mensaje"] = "Asignación registrada correctamente.";
            return RedirectToAction(nameof(Index));
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqliteException { SqliteExtendedErrorCode: 1555 or 2067 })
        {
            ModelState.AddModelError(string.Empty, "La asignación ya existe.");
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqliteException { SqliteExtendedErrorCode: 787 })
        {
            ModelState.AddModelError(string.Empty, "El proyecto o empleado seleccionado ya no existe.");
        }
        catch (DbUpdateException ex)
        {
            logger.LogWarning(ex, "No se pudo registrar la asignación.");
            ModelState.AddModelError(string.Empty, "No se pudo guardar la asignación. Intenta nuevamente.");
        }
        return await Formulario(input, ct);
    }

    public async Task<IActionResult> Delete(int proyectoId, int empleadoId, CancellationToken ct)
    {
        var asignacion = await ConNombres().SingleOrDefaultAsync(a => a.ProyectoId == proyectoId && a.EmpleadoId == empleadoId, ct);
        return asignacion is null ? NotFound() : View(asignacion);
    }

    [HttpPost, ActionName(nameof(Delete))]
    public async Task<IActionResult> ConfirmarBorrado(int proyectoId, int empleadoId, CancellationToken ct)
    {
        var asignacion = await db.Asignaciones.FindAsync([proyectoId, empleadoId], ct);
        if (asignacion is null) return NotFound();
        db.Asignaciones.Remove(asignacion);
        try
        {
            await db.SaveChangesAsync(ct);
            TempData["Mensaje"] = "Asignación eliminada correctamente.";
        }
        catch (DbUpdateException ex)
        {
            logger.LogWarning(ex, "No se pudo eliminar la asignación.");
            TempData["Error"] = "No se pudo eliminar la asignación. Actualiza el listado e intenta nuevamente.";
        }
        return RedirectToAction(nameof(Index));
    }

    private async Task<IActionResult> Formulario(AsignacionInput input, CancellationToken ct)
    {
        input.Proyectos = await db.Proyectos.OrderBy(p => p.Nombre)
            .Select(p => new SelectListItem(p.Nombre, p.ProyectoId.ToString())).ToListAsync(ct);
        input.Empleados = await db.Empleados.OrderBy(e => e.Apellido).ThenBy(e => e.Nombre)
            .Select(e => new SelectListItem(e.Nombre + " " + e.Apellido, e.EmpleadoId.ToString())).ToListAsync(ct);
        return View(nameof(Create), input);
    }
}
