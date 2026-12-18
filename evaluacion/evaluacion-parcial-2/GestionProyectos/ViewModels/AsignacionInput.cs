using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Mvc.Rendering;

namespace GestionProyectos.ViewModels;

public sealed class AsignacionInput
{
    [Display(Name = "Proyecto")]
    [Required(ErrorMessage = "Selecciona un proyecto.")]
    public int? ProyectoId { get; set; }

    [Display(Name = "Empleado")]
    [Required(ErrorMessage = "Selecciona un empleado.")]
    public int? EmpleadoId { get; set; }

    [BindNever] public IEnumerable<SelectListItem> Proyectos { get; set; } = [];
    [BindNever] public IEnumerable<SelectListItem> Empleados { get; set; } = [];
}
