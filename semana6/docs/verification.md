# Verificación de Semana 6

Pruebas observadas contra la implementación de esta entrega.

| Comprobación | Resultado |
|---|---|
| API HTTP aislada | 13/13 aprobadas: login, validación, JSON malformado, CSRF, cookies, sesión, replay, expiración, métodos y reintentos |
| Angular / Vitest | 12/12 aprobadas: servicio, persistencia mínima, guard, interceptor y formulario |
| Build Angular de producción | Aprobado: 282,03 kB iniciales, transferencia estimada 75,24 kB |
| Docker Compose config | Aprobado |
| Docker build y runtime | Ambas imágenes construidas; frontend saludable en 127.0.0.1:8087 |
| Playwright contra Docker | 8/8 comprobaciones aprobadas, sin errores JavaScript no controlados |
| Vista adaptable | Login y panel sin desbordamiento horizontal a 390 px |
| Demo | [WebM](demo.webm), 16,8 segundos; capturas [login](login.png), [panel](panel.png), [móvil](login-mobile.png) |
| Verificación independiente | Aprobada: S1–S8 conformes. El único bloqueo (JSON malformado→500) se corrigió y el recheck aislado pasó 1/1: HTTP400, mensaje exacto y sesión preservada |
| Revisión nativa RDD | No se inicia: desactivada por configuración del clon |

## Flujo público del navegador

1. Formulario vacío no permite enviar.
2. Credenciales inválidas muestran el error sin guardar identidad.
3. Login correcto guarda solo el nombre y crea cookie HttpOnly/SameSite.
4. Recargar el panel restaura la sesión consultando al backend.
5. Logout sin token CSRF devuelve 403 y no revoca la sesión.
6. Un fallo de red/servidor simulado al salir conserva el estado; reintentar cierra correctamente.
7. Un nombre falsificado en localStorage no permite entrar a /panel.
8. Login/logout funcionan en viewport móvil de 390 × 844.

Los HTTP 401 y el 500 simulado que aparecen en la consola del navegador son respuestas esperadas de las pruebas negativas, no excepciones JavaScript.

## Reproducir

Los comandos unitarios y HTTP están en el [README](../README.md#probar-y-verificar).
Con Docker activo y Playwright CLI instalado, desde `semana6/`:

```bash
playwright-cli -s=semana6 open http://localhost:8087/login
playwright-cli -s=semana6 run-code --filename=tests/browser-flow.js
playwright-cli -s=semana6 close
```

El script debe devolver `passed: 8` y `runtimeErrors: []`. Necesita un navegador instalado; en esta estación se configuró Chromium del sistema con un archivo local ignorado.

## Incidentes de entorno resueltos

- pnpm 12 rechazó scripts de instalación no declarados. Se agregó una política explícita: esbuild permitido; extensiones nativas opcionales deshabilitadas.
- El primer build Docker falló con 401 por las credenciales guardadas del registro. Se completó usando una configuración Docker temporal y anónima para imágenes públicas, sin leer ni cambiar credenciales personales.
- Playwright buscó Chrome no instalado. Se utilizó Chromium ya disponible en el sistema.
