using GestionProyectos.Data;
using GestionProyectos.Models;
using GestionProyectos.ViewModels;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace GestionProyectos.Controllers;

public sealed class ProyectosController(ApplicationDbContext db, ILogger<ProyectosController> logger) : Controller
{
    [HttpGet]
    public async Task<IActionResult> Index(string? q, CancellationToken cancellationToken)
    {
        var filtro = q?.Trim();
        ViewData["Busqueda"] = filtro;
        var consulta = db.Proyectos.AsNoTracking();

        if (!string.IsNullOrEmpty(filtro))
        {
            var literal = filtro.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
            var patron = $"%{literal}%";
            consulta = consulta.Where(p => EF.Functions.Like(p.Nombre, patron, "\\"));
        }

        var proyectos = await consulta.OrderBy(p => p.Nombre).ThenBy(p => p.ProyectoId)
            .ToListAsync(cancellationToken);
        return View(proyectos);
    }

    [HttpGet]
    public async Task<IActionResult> Details(int id, CancellationToken cancellationToken)
    {
        var proyecto = await db.Proyectos.AsNoTracking()
            .Include(p => p.Asignaciones)
            .ThenInclude(a => a.Empleado)
            .SingleOrDefaultAsync(p => p.ProyectoId == id, cancellationToken);

        return proyecto is null ? ProyectoNoEncontrado() : View(proyecto);
    }

    [HttpGet]
    public IActionResult Create() => View(new ProyectosInput());

    [HttpPost]
    public async Task<IActionResult> Create([FromForm] ProyectosInput entrada, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
            return View(entrada);

        var proyecto = new Proyecto();
        AplicarEntrada(proyecto, entrada);
        db.Proyectos.Add(proyecto);

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
        {
            logger.LogError(ex, "Error al registrar un proyecto.");
            ModelState.AddModelError(string.Empty, "No se pudo registrar el proyecto. Inténtelo de nuevo.");
            return View(entrada);
        }

        TempData["Mensaje"] = "Proyecto registrado correctamente.";
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public async Task<IActionResult> Edit(int id, CancellationToken cancellationToken)
    {
        var proyecto = await BuscarProyecto(id, cancellationToken);
        if (proyecto is null)
            return ProyectoNoEncontrado();

        ViewData["ProyectoId"] = id;
        return View(new ProyectosInput
        {
            Nombre = proyecto.Nombre,
            Descripcion = proyecto.Descripcion,
            FechaInicio = proyecto.FechaInicio,
            FechaFin = proyecto.FechaFin
        });
    }

    [HttpPost]
    public async Task<IActionResult> Edit([FromRoute] int id, [FromForm] ProyectosInput entrada, CancellationToken cancellationToken)
    {
        var proyecto = await db.Proyectos.SingleOrDefaultAsync(p => p.ProyectoId == id, cancellationToken);
        if (proyecto is null)
            return ProyectoNoEncontrado();

        ViewData["ProyectoId"] = id;
        if (!ModelState.IsValid)
            return View(entrada);

        AplicarEntrada(proyecto, entrada);

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ProyectoNoEncontrado();
        }
        catch (DbUpdateException ex)
        {
            logger.LogError(ex, "Error al editar el proyecto {ProyectoId}.", id);
            ModelState.AddModelError(string.Empty, "No se pudieron guardar los cambios del proyecto. Inténtelo de nuevo.");
            return View(entrada);
        }

        TempData["Mensaje"] = "Proyecto actualizado correctamente.";
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var proyecto = await BuscarProyecto(id, cancellationToken);
        return proyecto is null ? ProyectoNoEncontrado() : View(proyecto);
    }

    [HttpPost, ActionName(nameof(Delete))]
    public async Task<IActionResult> DeleteConfirmed([FromRoute] int id, CancellationToken cancellationToken)
    {
        var proyecto = await db.Proyectos.SingleOrDefaultAsync(p => p.ProyectoId == id, cancellationToken);
        if (proyecto is null)
            return ProyectoNoEncontrado();

        db.Proyectos.Remove(proyecto);

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ProyectoNoEncontrado();
        }
        catch (DbUpdateException ex)
        {
            logger.LogError(ex, "Error al eliminar el proyecto {ProyectoId}.", id);
            TempData["Error"] = "No se pudo eliminar el proyecto. Compruebe sus asignaciones o inténtelo de nuevo.";
            return RedirectToAction(nameof(Delete), new { id });
        }

        TempData["Mensaje"] = "Proyecto eliminado correctamente.";
        return RedirectToAction(nameof(Index));
    }

    public override void OnActionExecuted(ActionExecutedContext context)
    {
        if (context.Exception is SqliteException ex)
        {
            logger.LogError(ex, "No se pudo acceder a la base de datos de proyectos.");
            context.ExceptionHandled = true;
            context.Result = StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                "No se pudo acceder a la base de datos de proyectos. Inténtelo de nuevo.");
        }
    }

    private Task<Proyecto?> BuscarProyecto(int id, CancellationToken cancellationToken) =>
        db.Proyectos.AsNoTracking().SingleOrDefaultAsync(p => p.ProyectoId == id, cancellationToken);

    private IActionResult ProyectoNoEncontrado() => NotFound("No se encontró el proyecto solicitado.");

    private static void AplicarEntrada(Proyecto proyecto, ProyectosInput entrada)
    {
        proyecto.Nombre = entrada.Nombre!.Trim();
        proyecto.Descripcion = string.IsNullOrWhiteSpace(entrada.Descripcion) ? null : entrada.Descripcion.Trim();
        proyecto.FechaInicio = entrada.FechaInicio!.Value;
        proyecto.FechaFin = entrada.FechaFin!.Value;
    }
}
