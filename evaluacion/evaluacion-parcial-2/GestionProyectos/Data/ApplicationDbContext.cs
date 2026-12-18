using GestionProyectos.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionProyectos.Data;

public sealed class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : DbContext(options)
{
    public DbSet<Proyecto> Proyectos => Set<Proyecto>();
    public DbSet<Empleado> Empleados => Set<Empleado>();
    public DbSet<Asignacion> Asignaciones => Set<Asignacion>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        var proyectos = model.Entity<Proyecto>();
        proyectos.ToTable("Proyectos", t => t.HasCheckConstraint("CK_Proyectos_Fechas", "fecha_fin >= fecha_inicio"));
        proyectos.HasKey(p => p.ProyectoId);
        proyectos.Property(p => p.ProyectoId).HasColumnName("proyecto_id").ValueGeneratedOnAdd();
        proyectos.Property(p => p.Nombre).HasColumnName("nombre").HasMaxLength(150).IsRequired();
        proyectos.Property(p => p.Descripcion).HasColumnName("descripcion").HasMaxLength(500);
        proyectos.Property(p => p.FechaInicio).HasColumnName("fecha_inicio");
        proyectos.Property(p => p.FechaFin).HasColumnName("fecha_fin");

        var empleados = model.Entity<Empleado>();
        empleados.ToTable("Empleados");
        empleados.HasKey(e => e.EmpleadoId);
        empleados.Property(e => e.EmpleadoId).HasColumnName("empleado_id").ValueGeneratedOnAdd();
        empleados.Property(e => e.Nombre).HasColumnName("nombre").HasMaxLength(100).IsRequired();
        empleados.Property(e => e.Apellido).HasColumnName("apellido").HasMaxLength(100).IsRequired();
        empleados.Property(e => e.Email).HasColumnName("email").HasMaxLength(150).UseCollation("NOCASE").IsRequired();
        empleados.HasIndex(e => e.Email).IsUnique();
        empleados.Property(e => e.Posicion).HasColumnName("posicion").HasMaxLength(100).IsRequired();

        var asignaciones = model.Entity<Asignacion>();
        asignaciones.ToTable("Asignaciones");
        asignaciones.HasKey(a => new { a.ProyectoId, a.EmpleadoId });
        asignaciones.Property(a => a.ProyectoId).HasColumnName("proyecto_id");
        asignaciones.Property(a => a.EmpleadoId).HasColumnName("empleado_id");
        asignaciones.HasOne(a => a.Proyecto).WithMany(p => p.Asignaciones).HasForeignKey(a => a.ProyectoId);
        asignaciones.HasOne(a => a.Empleado).WithMany(e => e.Asignaciones).HasForeignKey(a => a.EmpleadoId);

        DatosDemo.Configurar(model);
    }
}
