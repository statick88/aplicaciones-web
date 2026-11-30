# API de autenticación — Semana 6

API ASP.NET Core 10 con autenticación por cookie, validación CSRF y sesiones revocables en memoria. No necesita MySQL: la consigna evalúa el login, no un CRUD.

## Ejecutar

Desde `semana6/`:

```bash
ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS=http://127.0.0.1:5086 dotnet run --project backend
```

La identidad **ficticia y pública** de demostración es `estudiante` / `Aprende-Web-6!`.
No es una credencial personal y solo autentica en `Development`. Fuera de ese entorno, la cuenta se rechaza.

## Contrato HTTP

| Método / ruta | Resultado |
|---|---|
| GET /api/health | 200: estado del proceso |
| GET /api/auth/csrf | 200: `{token}`, cookie XSRF-TOKEN |
| POST /api/auth/login | 200: `{username, expiresAt}`; 400 datos o JSON inválidos; 401 credenciales incorrectas |
| GET /api/auth/session | 200: identidad validada por servidor; 401 sin sesión |
| POST /api/auth/logout | 200: revoca sesión y elimina cookies; 401 sin sesión |
| GET /api/private | 200: recurso protegido; 401 sin sesión |

Los POST requieren `X-XSRF-TOKEN` y las cookies del mismo navegador; sin un token válido devuelven 403. Obtener un token nuevo después del login porque antiforgery lo vincula con la identidad autenticada. Métodos no admitidos devuelven 405. Login limita 30 solicitudes por IP/minuto: 429 con `Retry-After`.

## Seguridad y límites

- `Semana6.Session`: ticket cifrado y firmado por ASP.NET, HttpOnly, SameSite=Lax, validado también contra el registro del servidor.
- Cada login renueva el identificador y revoca la sesión anterior de ese navegador; logout impide reutilizar el ticket previo.
- `Semana6.Username` y `XSRF-TOKEN` son legibles por JavaScript, pero no autorizan acceso.
- `Semana6.Antiforgery` es HttpOnly. Ninguna respuesta API se almacena en caché.
- Cookies Secure con HTTPS; fuera de Development se exige el flag Secure. HTTP local en Development es una excepción explícita.
- `Session__LifetimeSeconds`: duración absoluta, 900 segundos por defecto (rango 1–86400). No hay renovación deslizante.
- La contraseña del ejemplo se verifica con PasswordHasher; no se guarda en localStorage.
- Reiniciar la API revoca todas las sesiones. No hay persistencia ni soporte multirréplica. Una versión productiva necesita usuarios reales, HTTPS, almacén compartido de sesiones y claves de protección de datos administradas; esta entrega no pretende ser ese despliegue.

## Verificar

Desde la raíz del repositorio: `python3 semana6/tests/api_test.py`.
El script compila, inicia una API aislada en un puerto libre, usa cookies reales y detiene su proceso al terminar.
