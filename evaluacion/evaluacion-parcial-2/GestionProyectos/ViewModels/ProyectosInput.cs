using System.ComponentModel.DataAnnotations;

namespace GestionProyectos.ViewModels;

public sealed class ProyectosInput : IValidatableObject
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(150, ErrorMessage = "El nombre no puede superar los {1} caracteres.")]
    public string? Nombre { get; set; }

    [Display(Name = "Descripción")]
    [StringLength(500, ErrorMessage = "La descripción no puede superar los {1} caracteres.")]
    public string? Descripcion { get; set; }

    [Display(Name = "Fecha de inicio")]
    [Required(ErrorMessage = "La fecha de inicio es obligatoria.")]
    public DateOnly? FechaInicio { get; set; }

    [Display(Name = "Fecha de fin")]
    [Required(ErrorMessage = "La fecha de fin es obligatoria.")]
    public DateOnly? FechaFin { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (FechaInicio is { } inicio && FechaFin is { } fin && fin < inicio)
        {
            yield return new ValidationResult(
                "La fecha de fin debe ser igual o posterior a la fecha de inicio.",
                [nameof(FechaFin)]);
        }
    }
}
