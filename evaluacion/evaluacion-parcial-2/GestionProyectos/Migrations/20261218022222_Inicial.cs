using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace GestionProyectos.Migrations
{
    /// <inheritdoc />
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Empleados",
                columns: table => new
                {
                    empleado_id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    nombre = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                    apellido = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                    email = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false, collation: "NOCASE"),
                    posicion = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Empleados", x => x.empleado_id);
                });

            migrationBuilder.CreateTable(
                name: "Proyectos",
                columns: table => new
                {
                    proyecto_id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    nombre = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                    descripcion = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    fecha_inicio = table.Column<DateOnly>(type: "TEXT", nullable: false),
                    fecha_fin = table.Column<DateOnly>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Proyectos", x => x.proyecto_id);
                    table.CheckConstraint("CK_Proyectos_Fechas", "fecha_fin >= fecha_inicio");
                });

            migrationBuilder.CreateTable(
                name: "Asignaciones",
                columns: table => new
                {
                    proyecto_id = table.Column<int>(type: "INTEGER", nullable: false),
                    empleado_id = table.Column<int>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Asignaciones", x => new { x.proyecto_id, x.empleado_id });
                    table.ForeignKey(
                        name: "FK_Asignaciones_Empleados_empleado_id",
                        column: x => x.empleado_id,
                        principalTable: "Empleados",
                        principalColumn: "empleado_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Asignaciones_Proyectos_proyecto_id",
                        column: x => x.proyecto_id,
                        principalTable: "Proyectos",
                        principalColumn: "proyecto_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "Empleados",
                columns: new[] { "empleado_id", "apellido", "email", "nombre", "posicion" },
                values: new object[,]
                {
                    { 1, "Ríos", "empleado1@example.com", "Ana", "Analista" },
                    { 2, "Vega", "empleado2@example.com", "Luis", "Desarrollador" },
                    { 3, "Luna", "empleado3@example.com", "Sara", "Diseñadora" },
                    { 4, "Cruz", "empleado4@example.com", "Iván", "Probador" },
                    { 5, "Paz", "empleado5@example.com", "Elena", "Coordinadora" },
                    { 6, "León", "empleado6@example.com", "Marco", "Analista" },
                    { 7, "Mora", "empleado7@example.com", "Noelia", "Desarrolladora" },
                    { 8, "Soto", "empleado8@example.com", "Pablo", "Soporte" },
                    { 9, "Reyes", "empleado9@example.com", "Julia", "Diseñadora" },
                    { 10, "Silva", "empleado10@example.com", "Hugo", "Probador" }
                });

            migrationBuilder.InsertData(
                table: "Proyectos",
                columns: new[] { "proyecto_id", "descripcion", "fecha_fin", "fecha_inicio", "nombre" },
                values: new object[,]
                {
                    { 1, "Proyecto ficticio para la evaluación.", new DateOnly(2027, 2, 1), new DateOnly(2027, 1, 1), "Biblioteca digital" },
                    { 2, "Proyecto ficticio para la evaluación.", new DateOnly(2027, 3, 1), new DateOnly(2027, 2, 1), "Portal de servicios" },
                    { 3, "Proyecto ficticio para la evaluación.", new DateOnly(2027, 4, 1), new DateOnly(2027, 3, 1), "Inventario escolar" },
                    { 4, "Proyecto ficticio para la evaluación.", new DateOnly(2027, 5, 1), new DateOnly(2027, 4, 1), "Agenda comunitaria" },
                    { 5, "Proyecto ficticio para la evaluación.", new DateOnly(2027, 6, 1), new DateOnly(2027, 5, 1), "Laboratorio web" }
                });

            migrationBuilder.InsertData(
                table: "Asignaciones",
                columns: new[] { "empleado_id", "proyecto_id" },
                values: new object[,]
                {
                    { 1, 1 },
                    { 2, 1 },
                    { 3, 1 },
                    { 1, 2 },
                    { 4, 2 },
                    { 5, 2 },
                    { 6, 3 },
                    { 7, 3 },
                    { 8, 4 },
                    { 9, 4 },
                    { 2, 5 },
                    { 10, 5 }
                });

            migrationBuilder.CreateIndex(
                name: "IX_Asignaciones_empleado_id",
                table: "Asignaciones",
                column: "empleado_id");

            migrationBuilder.CreateIndex(
                name: "IX_Empleados_email",
                table: "Empleados",
                column: "email",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Asignaciones");

            migrationBuilder.DropTable(
                name: "Empleados");

            migrationBuilder.DropTable(
                name: "Proyectos");
        }
    }
}
