namespace GestionProyectos.Models;

public sealed class Empleado
{
    public int EmpleadoId { get; set; }
    public string Nombre { get; set; } = "";
    public string Apellido { get; set; } = "";
    public string Email { get; set; } = "";
    public string Posicion { get; set; } = "";
    public ICollection<Asignacion> Asignaciones { get; } = new List<Asignacion>();
}
