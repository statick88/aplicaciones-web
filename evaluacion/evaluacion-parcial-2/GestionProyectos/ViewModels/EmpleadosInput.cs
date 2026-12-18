using System.ComponentModel.DataAnnotations;

namespace GestionProyectos.ViewModels;

public sealed class EmpleadosInput
{
    private string _nombre = string.Empty;
    private string _apellido = string.Empty;
    private string _email = string.Empty;
    private string _posicion = string.Empty;

    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede superar los {1} caracteres.")]
    public string Nombre
    {
        get => _nombre;
        set => _nombre = value?.Trim() ?? string.Empty;
    }

    [Required(ErrorMessage = "El apellido es obligatorio.")]
    [StringLength(100, ErrorMessage = "El apellido no puede superar los {1} caracteres.")]
    public string Apellido
    {
        get => _apellido;
        set => _apellido = value?.Trim() ?? string.Empty;
    }

    [Display(Name = "Correo electrónico")]
    [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
    [StringLength(150, ErrorMessage = "El correo electrónico no puede superar los {1} caracteres.")]
    [EmailAddress(ErrorMessage = "Escribe un correo electrónico válido.")]
    public string Email
    {
        get => _email;
        set => _email = value?.Trim().ToLowerInvariant() ?? string.Empty;
    }

    [Display(Name = "Posición")]
    [Required(ErrorMessage = "La posición es obligatoria.")]
    [StringLength(100, ErrorMessage = "La posición no puede superar los {1} caracteres.")]
    public string Posicion
    {
        get => _posicion;
        set => _posicion = value?.Trim() ?? string.Empty;
    }
}
