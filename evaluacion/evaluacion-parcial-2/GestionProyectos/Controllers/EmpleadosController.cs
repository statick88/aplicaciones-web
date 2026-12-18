using GestionProyectos.Data;
using GestionProyectos.Models;
using GestionProyectos.ViewModels;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace GestionProyectos.Controllers;

public sealed class EmpleadosController(ApplicationDbContext db, ILogger<EmpleadosController> logger) : Controller
{
    private const string CorreoDuplicado = "Ya existe un empleado con ese correo electrónico.";
    private const int SqliteConstraintUnique = 2067;

    [HttpGet]
    public async Task<IActionResult> Index(string? q)
    {
        ViewData["Busqueda"] = q;
        try
        {
            var empleados = db.Empleados.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(q))
            {
                var busqueda = q.Trim().ToLowerInvariant();
                empleados = empleados.Where(e => e.Nombre.ToLower().Contains(busqueda)
                    || e.Apellido.ToLower().Contains(busqueda));
            }

            return View(await empleados.OrderBy(e => e.Apellido).ThenBy(e => e.Nombre)
                .ThenBy(e => e.EmpleadoId).ToListAsync());
        }
        catch (SqliteException ex)
        {
            RegistrarError(ex, "No se pudo cargar la lista de empleados.");
            return View(Array.Empty<Empleado>());
        }
    }

    [HttpGet]
    public async Task<IActionResult> Details(int id)
    {
        try
        {
            var empleado = await db.Empleados.AsNoTracking()
                .Include(e => e.Asignaciones).ThenInclude(a => a.Proyecto)
                .SingleOrDefaultAsync(e => e.EmpleadoId == id);
            return empleado is null ? EmpleadoNoEncontrado() : View(empleado);
        }
        catch (SqliteException ex)
        {
            return ErrorDeLectura(ex);
        }
    }

    [HttpGet]
    public IActionResult Create() => View(new EmpleadosInput());

    [HttpPost]
    public async Task<IActionResult> Create(EmpleadosInput input)
    {
        if (!ModelState.IsValid)
            return View(input);

        try
        {
            if (await db.Empleados.AnyAsync(e => e.Email == input.Email))
                return MostrarCorreoDuplicado(input);

            var empleado = new Empleado
            {
                Nombre = input.Nombre,
                Apellido = input.Apellido,
                Email = input.Email,
                Posicion = input.Posicion
            };
            db.Empleados.Add(empleado);
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (EsConflictoUnico(ex))
        {
            return MostrarCorreoDuplicado(input);
        }
        catch (DbUpdateException ex)
        {
            return ErrorAlGuardar(ex, input);
        }
        catch (SqliteException ex)
        {
            return ErrorAlGuardar(ex, input);
        }

        TempData["Mensaje"] = "Empleado registrado correctamente.";
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public async Task<IActionResult> Edit(int id)
    {
        try
        {
            var empleado = await db.Empleados.AsNoTracking().SingleOrDefaultAsync(e => e.EmpleadoId == id);
            if (empleado is null)
                return EmpleadoNoEncontrado();

            ViewData["EmpleadoId"] = empleado.EmpleadoId;
            return View(new EmpleadosInput
            {
                Nombre = empleado.Nombre,
                Apellido = empleado.Apellido,
                Email = empleado.Email,
                Posicion = empleado.Posicion
            });
        }
        catch (SqliteException ex)
        {
            return ErrorDeLectura(ex);
        }
    }

    [HttpPost]
    public async Task<IActionResult> Edit([FromRoute] int id, EmpleadosInput input)
    {
        ViewData["EmpleadoId"] = id;
        try
        {
            var empleado = await db.Empleados.FindAsync(id);
            if (empleado is null)
                return EmpleadoNoEncontrado();

            if (!ModelState.IsValid)
                return View(input);

            if (await db.Empleados.AnyAsync(e => e.EmpleadoId != id && e.Email == input.Email))
                return MostrarCorreoDuplicado(input);

            empleado.Nombre = input.Nombre;
            empleado.Apellido = input.Apellido;
            empleado.Email = input.Email;
            empleado.Posicion = input.Posicion;
            await db.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return EmpleadoNoEncontrado();
        }
        catch (DbUpdateException ex) when (EsConflictoUnico(ex))
        {
            return MostrarCorreoDuplicado(input);
        }
        catch (DbUpdateException ex)
        {
            return ErrorAlGuardar(ex, input);
        }
        catch (SqliteException ex)
        {
            return ErrorAlGuardar(ex, input);
        }

        TempData["Mensaje"] = "Empleado actualizado correctamente.";
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public async Task<IActionResult> Delete(int id)
    {
        try
        {
            var empleado = await db.Empleados.AsNoTracking().SingleOrDefaultAsync(e => e.EmpleadoId == id);
            return empleado is null ? EmpleadoNoEncontrado() : View(empleado);
        }
        catch (SqliteException ex)
        {
            return ErrorDeLectura(ex);
        }
    }

    [HttpPost, ActionName(nameof(Delete))]
    public async Task<IActionResult> DeleteConfirmed([FromRoute] int id)
    {
        try
        {
            var empleado = await db.Empleados.FindAsync(id);
            if (empleado is null)
                return EmpleadoNoEncontrado();

            db.Empleados.Remove(empleado);
            await db.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return EmpleadoNoEncontrado();
        }
        catch (DbUpdateException ex)
        {
            RegistrarError(ex, "No se pudo eliminar el empleado. Comprueba si tiene asignaciones asociadas.");
            return RedirectToAction(nameof(Delete), new { id });
        }
        catch (SqliteException ex)
        {
            RegistrarError(ex, "No se pudo eliminar el empleado.");
            return RedirectToAction(nameof(Delete), new { id });
        }

        TempData["Mensaje"] = "Empleado eliminado correctamente.";
        return RedirectToAction(nameof(Index));
    }

    private IActionResult EmpleadoNoEncontrado() => NotFound("No se encontró el empleado.");

    private static bool EsConflictoUnico(DbUpdateException ex) =>
        ex.InnerException is SqliteException { SqliteExtendedErrorCode: SqliteConstraintUnique };

    private IActionResult MostrarCorreoDuplicado(EmpleadosInput input)
    {
        ModelState.AddModelError(nameof(EmpleadosInput.Email), CorreoDuplicado);
        return View(input);
    }

    private IActionResult ErrorAlGuardar(Exception ex, EmpleadosInput input)
    {
        const string mensaje = "No se pudo guardar el empleado. Inténtalo de nuevo.";
        logger.LogError(ex, "{Mensaje}", mensaje);
        ModelState.AddModelError(string.Empty, mensaje);
        return View(input);
    }

    private IActionResult ErrorDeLectura(SqliteException ex)
    {
        RegistrarError(ex, "No se pudieron consultar los datos del empleado.");
        return RedirectToAction(nameof(Index));
    }

    private void RegistrarError(Exception ex, string mensaje)
    {
        logger.LogError(ex, "{Mensaje}", mensaje);
        TempData["Error"] = mensaje;
    }
}
