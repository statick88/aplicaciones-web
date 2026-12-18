using System.Net;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace GestionProyectos.Tests;

public sealed class FlujosMvc : IDisposable
{
    private readonly string directorio = Directory.CreateTempSubdirectory("gestion-pruebas-").FullName;
    private readonly WebApplicationFactory<Program> app;
    private readonly HttpClient web;

    public FlujosMvc()
    {
        app = new WebApplicationFactory<Program>().WithWebHostBuilder(host => host.UseSetting(
            "ConnectionStrings:GestionProyectos", $"Data Source={Path.Combine(directorio, "prueba.db")};Foreign Keys=True;Pooling=False"));
        web = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
    }

    [Theory]
    [InlineData("Proyectos", "Nombre", "Proyecto de prueba", "Proyecto actualizado")]
    [InlineData("Empleados", "Nombre", "Persona de prueba", "Persona actualizada")]
    public async Task CrearEditarBuscarYEliminar(string modulo, string campo, string original, string actualizado)
    {
        var datos = modulo == "Proyectos" ? Proyecto(original) : Empleado(original, "persona@example.com");
        Assert.Equal(HttpStatusCode.Redirect, (await Enviar($"/{modulo}/Create", datos)).StatusCode);
        var lista = await Pagina($"/{modulo}?q={Uri.EscapeDataString(original)}");
        Assert.Contains(original, lista);
        var ruta = Regex.Match(lista, $"href=\"(/{modulo}/Details/[0-9]+)\"").Groups[1].Value;
        Assert.NotEmpty(ruta);
        Assert.Contains(original, await Pagina(ruta));
        datos[campo] = actualizado;
        Assert.Equal(HttpStatusCode.Redirect, (await Enviar(ruta.Replace("/Details/", "/Edit/"), datos)).StatusCode);
        Assert.Contains(actualizado, await Pagina(ruta));
        var borrar = ruta.Replace("/Details/", "/Delete/");
        Assert.Contains(actualizado, await Pagina(borrar));
        Assert.Equal(HttpStatusCode.Redirect, (await Enviar(borrar, [])).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await web.GetAsync(ruta)).StatusCode);
    }

    [Fact]
    public async Task RechazaFechasInconsistentesSinGuardar()
    {
        var datos = Proyecto("Fecha inválida");
        datos["FechaFin"] = "2027-01-01";
        var respuesta = await Enviar("/Proyectos/Create", datos);
        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        Assert.Contains("posterior", await respuesta.Content.ReadAsStringAsync());
        Assert.DoesNotContain("Fecha inválida", await Pagina("/Proyectos"));
        Assert.Contains("id=\"total-proyectos\">5", await Pagina("/"));
    }

    [Fact]
    public async Task RechazaCorreoDuplicadoSinGuardar()
    {
        var respuesta = await Enviar("/Empleados/Create", Empleado("Persona duplicada", "EMPLEADO1@example.com"));
        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        Assert.Contains("Ya existe un empleado con ese correo electrónico.", WebUtility.HtmlDecode(await respuesta.Content.ReadAsStringAsync()));
        Assert.DoesNotContain("Persona duplicada", await Pagina("/Empleados"));
        Assert.Contains("id=\"total-empleados\">10", await Pagina("/"));
    }

    [Fact]
    public async Task AsignaUnaVezYPermiteQuitarLaRelacion()
    {
        var datos = new Dictionary<string, string> { ["ProyectoId"] = "1", ["EmpleadoId"] = "10" };
        Assert.Equal(HttpStatusCode.Redirect, (await Enviar("/Asignaciones/Create", datos)).StatusCode);
        Assert.Contains("Hugo Silva", await Pagina("/Proyectos/Details/1"));
        Assert.Contains("Biblioteca digital", await Pagina("/Empleados/Details/10"));
        Assert.Contains("id=\"total-asignaciones\">13", await Pagina("/"));
        var duplicado = await Enviar("/Asignaciones/Create", datos);
        Assert.Equal(HttpStatusCode.OK, duplicado.StatusCode);
        Assert.Contains("ya existe", await duplicado.Content.ReadAsStringAsync());
        datos["EmpleadoId"] = "999999";
        var inexistente = await Enviar("/Asignaciones/Create", datos);
        Assert.Equal(HttpStatusCode.OK, inexistente.StatusCode);
        Assert.Contains("no existe", await inexistente.Content.ReadAsStringAsync());
        Assert.Contains("id=\"total-asignaciones\">13", await Pagina("/"));
        Assert.Equal(HttpStatusCode.Redirect, (await Enviar("/Asignaciones/Delete?proyectoId=1&empleadoId=10", [])).StatusCode);
        Assert.DoesNotContain("Hugo Silva", await Pagina("/Proyectos/Details/1"));
        Assert.Contains("id=\"total-asignaciones\">12", await Pagina("/"));
    }

    [Theory]
    [InlineData("Proyectos", 5)]
    [InlineData("Empleados", 10)]
    [InlineData("Asignaciones", 12)]
    public async Task RechazaFormulariosSinToken(string modulo, int total)
    {
        using var respuesta = await web.PostAsync($"/{modulo}/Create", new FormUrlEncodedContent([]));
        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
        Assert.Contains($"id=\"total-{modulo.ToLowerInvariant()}\">{total}", await Pagina("/"));
    }

    [Fact]
    public async Task SirveTailwindLocalJuntoConBootstrap()
    {
        var inicio = await Pagina("/");
        Assert.Contains("bootstrap@5.3.8", inicio);
        Assert.Contains("tw:grid", inicio);
        using var css = await web.GetAsync("/css/tailwind.min.css");
        Assert.Equal(HttpStatusCode.OK, css.StatusCode);
        Assert.Equal("text/css", css.Content.Headers.ContentType?.MediaType);
        Assert.Contains(@".tw\:grid", await css.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task LaNavegacionIdentificaElModuloActivoYOfreceAccesoDesdeElPie()
    {
        var pagina = await Pagina("/Empleados");
        var menu = Regex.Match(pagina, "<nav[^>]*aria-label=\"Navegación principal\"[^>]*>(.*?)</nav>", RegexOptions.Singleline).Groups[1].Value;
        var pie = Regex.Match(pagina, "<footer[^>]*>(.*?)</footer>", RegexOptions.Singleline).Groups[1].Value;
        Assert.Contains("aria-current=\"page\"", menu);
        var enlaceActivo = Regex.Match(menu, "<a(?=[^>]*aria-current=\"page\")[^>]*>(.*?)</a>", RegexOptions.Singleline).Groups[1].Value;
        Assert.Contains("Empleados", enlaceActivo);
        Assert.Contains("href=\"/Proyectos\"", pie);
        Assert.Contains("href=\"/Asignaciones\"", pie);
        Assert.Contains("Diego Medardo Saavedra García", pie);
    }

    private static Dictionary<string, string> Proyecto(string nombre) => new()
    {
        ["Nombre"] = nombre, ["Descripcion"] = "Descripción ficticia", ["FechaInicio"] = "2027-03-01", ["FechaFin"] = "2027-03-01"
    };

    private static Dictionary<string, string> Empleado(string nombre, string email) => new()
    {
        ["Nombre"] = nombre, ["Apellido"] = "Prueba", ["Email"] = email, ["Posicion"] = "Analista"
    };

    private async Task<string> Pagina(string ruta) => WebUtility.HtmlDecode(await web.GetStringAsync(ruta));

    private async Task<HttpResponseMessage> Enviar(string ruta, Dictionary<string, string> datos)
    {
        var pagina = await Pagina(ruta);
        var token = Regex.Match(pagina, "name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"").Groups[1].Value;
        Assert.NotEmpty(token);
        return await web.PostAsync(ruta, new FormUrlEncodedContent(datos.Append(new("__RequestVerificationToken", token))));
    }

    public void Dispose()
    {
        web.Dispose();
        app.Dispose();
        Directory.Delete(directorio, recursive: true);
    }
}
