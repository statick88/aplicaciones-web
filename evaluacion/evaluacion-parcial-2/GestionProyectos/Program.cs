using GestionProyectos.Data;
using Microsoft.AspNetCore.Localization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllersWithViews(options =>
{
    options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute());
    options.ModelBindingMessageProvider.SetAttemptedValueIsInvalidAccessor((_, field) => $"El valor de {field} no es válido.");
    options.ModelBindingMessageProvider.SetValueMustBeANumberAccessor(field => $"{field} debe ser un número.");
});
var connection = builder.Configuration.GetConnectionString("GestionProyectos")
    ?? "Data Source=gestion-proyectos.db;Foreign Keys=True";
builder.Services.AddDbContext<ApplicationDbContext>(options => options.UseSqlite(connection));
var app = builder.Build();
app.UseRequestLocalization(new RequestLocalizationOptions()
    .SetDefaultCulture("es-EC").AddSupportedCultures("es-EC").AddSupportedUICultures("es-EC"));
app.UseExceptionHandler("/Home/Error");
app.UseStatusCodePages("text/plain; charset=utf-8", "No se pudo completar la solicitud (HTTP {0}).");
app.MapStaticAssets();
app.MapControllerRoute("default", "{controller=Home}/{action=Index}/{id?}");
await using (var scope = app.Services.CreateAsyncScope())
    await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.MigrateAsync();
await app.RunAsync();

public partial class Program;
