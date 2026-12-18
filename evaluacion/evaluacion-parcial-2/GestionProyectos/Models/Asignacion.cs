namespace GestionProyectos.Models;

public sealed class Asignacion
{
    public int ProyectoId { get; set; }
    public int EmpleadoId { get; set; }
    public Proyecto Proyecto { get; set; } = null!;
    public Empleado Empleado { get; set; } = null!;
}
