# Semana 6 — Login con Angular y .NET

Login completo con Angular 21 y ASP.NET Core 10. El navegador guarda **solo el nombre de usuario** en localStorage; la API valida la sesión en cada acceso protegido. [Volver al portafolio](../README.md).

## Inicio rápido con Docker

Desde esta carpeta, con Docker y Compose disponibles:

```bash
docker compose up -d --build --wait
```

Abrí **http://localhost:8087**. El puerto se publica solo en loopback.

| Cuenta ficticia pública | Valor |
|---|---|
| Usuario | `estudiante` |
| Contraseña de demostración | `Aprende-Web-6!` |

No son credenciales personales. La cuenta existe únicamente en `Development`; nunca uses contraseñas reales en esta práctica.

```bash
docker compose down
```

Detener/reiniciar la API invalida las sesiones; no hay datos que persistir.

## Ejecutar sin Docker

Requisitos: SDK .NET **10.0.403**, Node **22.12 o posterior compatible con Angular 21** y pnpm **12.14.0**. `global.json` fija el SDK 10 con roll-forward de parche. Los ejemplos parten de `semana6/`.

Terminal 1:

```bash
ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS=http://127.0.0.1:5086 dotnet run --project backend
```

Terminal 2:

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm start
```

Abrí **http://127.0.0.1:4206**. Angular usa un proxy del mismo origen hacia la API; no abras directamente el puerto del backend como si fuera la interfaz.

## Probar y verificar

Desde la raíz del repositorio:

```bash
python3 semana6/tests/api_test.py
pnpm --dir semana6/frontend test
pnpm --dir semana6/frontend build
docker compose -f semana6/compose.yaml config --quiet
```

- **HTTP:** cookies reales, login, validación de datos, 401, CSRF/403, métodos/405, renovación, logout, expiración y límite de intentos/429. La prueba inicia su propia API aislada en un puerto libre y la detiene.
- **Angular:** persistencia del nombre, rechazo de identidad falsificada en localStorage, restauración desde el servidor, logout exitoso/fallido, errores, guard, interceptor y validación accesible del formulario.
- **Manual:** [secuencia REST Client](tests/auth.http), conservando cookies entre solicitudes. Obtener un token CSRF nuevo después del login.
- **Navegador:** iniciar sesión, recargar `/panel`, verificar el recurso protegido, cerrar sesión e intentar volver a `/panel`. Escribir un nombre en localStorage no debe dar acceso.

## Demo y evidencias

- [Demo breve: login, sesión y logout](docs/demo.webm)
- [Pantalla de acceso](docs/login.png)
- [Panel con sesión validada](docs/panel.png)
- [Verificación observada](docs/verification.md)

## Cómo funciona

1. Angular obtiene `/api/auth/csrf`; el servidor emite la cookie `XSRF-TOKEN`.
2. El interceptor envía cookies (`withCredentials`) y Angular adjunta `X-XSRF-TOKEN` en los POST del mismo origen.
3. .NET valida el formulario, CSRF y la contraseña de la cuenta ficticia. Crea una sesión nueva y revoca la anterior del navegador.
4. Angular guarda `semana6.username` en localStorage. El guard consulta `/api/auth/session`: nunca usa ese nombre para autorizar.
5. Logout revoca la sesión del servidor, elimina las cookies y limpia localStorage. Si falla la comunicación, la interfaz no afirma que se cerró la sesión: permite reintentar.

| Cookie | Uso |
|---|---|
| `Semana6.Session` | Ticket cifrado y firmado, HttpOnly; validado contra sesiones activas del servidor |
| `Semana6.Username` | Nombre visible, sin autoridad para autenticar |
| `Semana6.Antiforgery` | Componente HttpOnly de la protección CSRF |
| `XSRF-TOKEN` | Token legible por Angular para el encabezado CSRF |

Cookies SameSite=Lax y Path=/; Secure con HTTPS y siempre fuera de Development. La excepción HTTP es únicamente para la demostración local. No se almacenan contraseñas ni tickets de autenticación en localStorage.

**CSS y CSP:** el build de producción desactiva únicamente `optimization.styles.inlineCritical`. Así carga la hoja CSS sin manejadores `onload` inline, compatibles con `script-src 'self'`. No se debilita la política CSP. La prueba de navegador comprueba los estilos calculados en escritorio y móvil: un HTTP 200 del archivo CSS no demuestra que se esté aplicando.

**Identidad visual:** la cabecera utiliza el archivo `frontend/public/logo-uniandes.png`, idéntico al recurso UNIANDES de las semanas 2 y 5. Se conserva la imagen y su proporción originales, con texto alternativo y presentación adaptable sobre fondo azul institucional; no se recrea el logo con letras ni filtros CSS.

## Configuración y límites

| Variable | Valor local / propósito |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Development`: habilita la cuenta ficticia y HTTP local |
| `ASPNETCORE_URLS` | `http://127.0.0.1:5086` para ejecución directa |
| `ASPNETCORE_HTTP_PORTS` | `8080` dentro del contenedor |
| `Session__LifetimeSeconds` | `900`: expiración absoluta, sin renovación deslizante; rango 1–86400 |

No se necesita archivo `.env`. Login limita 30 solicitudes por IP/minuto; 429 incluye `Retry-After`. Detrás de Nginx la API observa la IP del proxy, por lo que el límite es compartido entre los clientes de esta demo local.

**Esto es una práctica local, no un sistema listo para producción.** Usuarios y sesiones viven en memoria; no hay MySQL, alta disponibilidad ni registro de cuentas. Las claves criptográficas también son efímeras y no se guardan en el host. Fuera de Development la cuenta ficticia no autentica. Producción requeriría identidades reales, HTTPS, administración de claves y almacenamiento compartido. La aplicación no confía en encabezados de proxy para simular HTTPS.

## Estructura y criterios de evaluación

```text
semana6/
├── backend/       # API, verificador de usuario y registro de sesiones por DI
├── frontend/      # Formularios reactivos, servicio, guard e interceptor Angular
├── tests/         # Pruebas HTTP aisladas y solicitudes .http
├── docs/          # Capturas, demo y resultados observados
├── compose.yaml   # Un solo origen para frontend y API
└── global.json    # SDK .NET 10
```

| Rúbrica | Evidencia |
|---|---|
| Autenticación (30) | Login, guard, recurso privado, expiración, logout y pruebas de replay |
| Cookies y sesión (25) | HttpOnly, SameSite/Secure, CSRF y renovación/revocación |
| Arquitectura (15) | Servicios/DI en .NET; servicio, guard, interceptor y estados en Angular |
| UX (10) | Formulario reactivo, labels, mensajes, estados de carga y diseño adaptable |
| Errores y pruebas (10) | HTTP 200/400/401/403/405/429 y pruebas automatizadas |
| Entregables (10) | README, variables, .http, demo y estructura independiente |

**Relación con los contenidos:** los dos archivos de clase proporcionados repiten UPDATE/DELETE en PHP/MySQL, pero la consigna exige Angular/.NET, sesiones y nombre en localStorage. Esta entrega sigue esa consigna; no agrega un CRUD que no se pidió.

**Entrega académica:** subir únicamente el enlace del repositorio, según la indicación del docente.
