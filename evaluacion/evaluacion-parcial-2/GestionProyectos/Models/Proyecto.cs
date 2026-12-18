namespace GestionProyectos.Models;

public sealed class Proyecto
{
    public int ProyectoId { get; set; }
    public string Nombre { get; set; } = "";
    public string? Descripcion { get; set; }
    public DateOnly FechaInicio { get; set; }
    public DateOnly FechaFin { get; set; }
    public ICollection<Asignacion> Asignaciones { get; } = new List<Asignacion>();
}
