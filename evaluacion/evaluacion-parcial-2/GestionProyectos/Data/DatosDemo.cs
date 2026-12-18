using GestionProyectos.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionProyectos.Data;

internal static class DatosDemo
{
    internal static void Configurar(ModelBuilder model)
    {
        string[] proyectos = ["Biblioteca digital", "Portal de servicios", "Inventario escolar", "Agenda comunitaria", "Laboratorio web"];
        model.Entity<Proyecto>().HasData(proyectos.Select((nombre, i) => new Proyecto
        {
            ProyectoId = i + 1, Nombre = nombre, Descripcion = "Proyecto ficticio para la evaluación.",
            FechaInicio = new DateOnly(2027, i + 1, 1), FechaFin = new DateOnly(2027, i + 2, 1)
        }));
        (string Nombre, string Apellido, string Posicion)[] empleados =
        [
            ("Ana", "Ríos", "Analista"), ("Luis", "Vega", "Desarrollador"),
            ("Sara", "Luna", "Diseñadora"), ("Iván", "Cruz", "Probador"),
            ("Elena", "Paz", "Coordinadora"), ("Marco", "León", "Analista"),
            ("Noelia", "Mora", "Desarrolladora"), ("Pablo", "Soto", "Soporte"),
            ("Julia", "Reyes", "Diseñadora"), ("Hugo", "Silva", "Probador")
        ];
        model.Entity<Empleado>().HasData(empleados.Select((e, i) => new Empleado
        {
            EmpleadoId = i + 1, Nombre = e.Nombre, Apellido = e.Apellido,
            Email = $"empleado{i + 1}@example.com", Posicion = e.Posicion
        }));
        (int Proyecto, int Empleado)[] pares = [(1, 1), (1, 2), (1, 3), (2, 1), (2, 4), (2, 5),
            (3, 6), (3, 7), (4, 8), (4, 9), (5, 2), (5, 10)];
        model.Entity<Asignacion>().HasData(pares.Select(p => new Asignacion { ProyectoId = p.Proyecto, EmpleadoId = p.Empleado }));
    }
}
