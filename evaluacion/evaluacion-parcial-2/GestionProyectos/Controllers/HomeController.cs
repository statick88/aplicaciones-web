using GestionProyectos.Data;
using GestionProyectos.ViewModels;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GestionProyectos.Controllers;

public sealed class HomeController(ApplicationDbContext db) : Controller
{
    public async Task<IActionResult> Index(CancellationToken cancellationToken) => View(new Resumen(
        await db.Proyectos.CountAsync(cancellationToken),
        await db.Empleados.CountAsync(cancellationToken),
        await db.Asignaciones.CountAsync(cancellationToken)));

    public IActionResult Error()
    {
        Response.StatusCode = StatusCodes.Status500InternalServerError;
        return View();
    }
}
