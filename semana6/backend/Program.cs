using System.Globalization;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.RateLimiting;
using Semana6.Api.Services;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 8192);
// This disposable classroom app must not persist protection keys on the host.
builder.Services.AddDataProtection().UseEphemeralDataProtectionProvider();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<SessionRegistry>();
builder.Services.AddSingleton<IUserVerifier, DemoUserVerifier>();
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-XSRF-TOKEN";
    options.Cookie.Name = "Semana6.Antiforgery";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
});
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "Semana6.Session";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
        options.SlidingExpiration = false;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
        options.Events.OnValidatePrincipal = async context =>
        {
            var registry = context.HttpContext.RequestServices.GetRequiredService<SessionRegistry>();
            var session = registry.Find(context.Principal?.FindFirstValue("sid"));
            if (session is null || session.Username != context.Principal?.Identity?.Name)
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync();
                context.Response.Cookies.Delete("Semana6.Username");
            }
        };
    });
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 30,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        }));
    options.OnRejected = async (context, cancellation) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        var retry = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var wait)
            ? Math.Max(1, (int)Math.Ceiling(wait.TotalSeconds)) : 60;
        context.HttpContext.Response.Headers.RetryAfter = retry.ToString(CultureInfo.InvariantCulture);
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { message = "Demasiados intentos. Esperá antes de volver a intentar." }, cancellation);
    };
});

var app = builder.Build();
app.UseExceptionHandler(handler => handler.Run(async context =>
{
    var error = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    var status = error is BadHttpRequestException badRequest
        ? badRequest.StatusCode : StatusCodes.Status500InternalServerError;
    context.Response.StatusCode = status;
    var message = status switch
    {
        StatusCodes.Status400BadRequest => "Los datos de la solicitud no son válidos.",
        StatusCodes.Status413PayloadTooLarge => "La solicitud es demasiado grande.",
        StatusCodes.Status415UnsupportedMediaType => "El formato de la solicitud no es compatible.",
        _ => "No se pudo completar la solicitud."
    };
    await context.Response.WriteAsJsonAsync(new { message });
}));
app.Use(async (context, next) =>
{
    context.Response.Headers.CacheControl = "no-store";
    context.Response.Headers.XContentTypeOptions = "nosniff";
    await next(context);
});
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));
app.MapGet("/api/auth/csrf", (HttpContext context, IAntiforgery antiforgery) =>
{
    var tokens = antiforgery.GetAndStoreTokens(context);
    context.Response.Cookies.Append("XSRF-TOKEN", tokens.RequestToken!,
        DisplayCookie(context, app.Environment));
    return Results.Ok(new { token = tokens.RequestToken });
});
app.MapPost("/api/auth/login", async Task<IResult> (
    LoginRequest request, HttpContext context, IAntiforgery antiforgery,
    IUserVerifier users, SessionRegistry registry) =>
{
    if (!await ValidCsrf(context, antiforgery))
        return Results.Json(new { message = "La protección CSRF no es válida." }, statusCode: 403);
    if (string.IsNullOrWhiteSpace(request.Username) || request.Username.Length > 80 ||
        string.IsNullOrEmpty(request.Password) || request.Password.Length > 128)
        return Results.BadRequest(new { message = "Ingresá un usuario y una contraseña válidos." });
    var username = request.Username.Trim();
    if (!users.Verify(username, request.Password))
        return Results.Json(new { message = "Usuario o contraseña incorrectos." }, statusCode: 401);

    registry.Revoke(context.User.FindFirstValue("sid"));
    var session = registry.Create(username);
    var identity = new ClaimsIdentity(
        [new Claim(ClaimTypes.Name, username), new Claim("sid", session.Id)],
        CookieAuthenticationDefaults.AuthenticationScheme);
    await context.SignInAsync(
        CookieAuthenticationDefaults.AuthenticationScheme,
        new ClaimsPrincipal(identity),
        new AuthenticationProperties { ExpiresUtc = session.ExpiresAt, IsPersistent = false });
    context.Response.Cookies.Append("Semana6.Username", username,
        DisplayCookie(context, app.Environment));
    return Results.Ok(new { username, expiresAt = session.ExpiresAt });
}).RequireRateLimiting("login");

app.MapGet("/api/auth/session", (HttpContext context, SessionRegistry registry) =>
{
    var session = registry.Find(context.User.FindFirstValue("sid"));
    return session is null
        ? Results.Unauthorized()
        : Results.Ok(new { session.Username, session.ExpiresAt });
}).RequireAuthorization();

app.MapPost("/api/auth/logout", async Task<IResult> (
    HttpContext context, IAntiforgery antiforgery, SessionRegistry registry) =>
{
    if (!await ValidCsrf(context, antiforgery))
        return Results.Json(new { message = "La protección CSRF no es válida." }, statusCode: 403);
    registry.Revoke(context.User.FindFirstValue("sid"));
    await context.SignOutAsync();
    foreach (var name in new[] { "Semana6.Username", "Semana6.Antiforgery", "XSRF-TOKEN" })
        context.Response.Cookies.Delete(name, DisplayCookie(context, app.Environment));
    return Results.Ok(new { message = "Sesión cerrada." });
}).RequireAuthorization();

app.MapGet("/api/private", (HttpContext context) => Results.Ok(new
{
    message = "Acceso autorizado por el backend .NET.",
    username = context.User.Identity!.Name
})).RequireAuthorization();

app.Run();

static CookieOptions DisplayCookie(HttpContext context, IHostEnvironment environment) => new()
{
    HttpOnly = false,
    Secure = !environment.IsDevelopment() || context.Request.IsHttps,
    SameSite = SameSiteMode.Lax,
    Path = "/",
    IsEssential = true
};

static async Task<bool> ValidCsrf(HttpContext context, IAntiforgery antiforgery)
{
    try
    {
        await antiforgery.ValidateRequestAsync(context);
        return true;
    }
    catch (AntiforgeryValidationException)
    {
        return false;
    }
}

internal sealed record LoginRequest(string? Username, string? Password);
