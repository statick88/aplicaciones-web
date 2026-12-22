# Verificación de Semana 6

Pruebas observadas contra la implementación de esta entrega.

| Comprobación | Resultado |
|---|---|
| API HTTP aislada | 13/13 aprobadas: login, validación, JSON malformado, CSRF, cookies, sesión, replay, expiración, métodos y reintentos |
| Angular / Vitest | 12/12 aprobadas: servicio, persistencia mínima, guard, interceptor y formulario |
| Build Angular de producción | Aprobado: 282,05 kB iniciales, transferencia estimada 75,28 kB; logo original incluido sin modificar |
| Docker Compose config | Aprobado |
| Docker build y runtime | Ambas imágenes construidas; frontend saludable en 127.0.0.1:8087 |
| Playwright contra Docker | 12/12 comprobaciones aprobadas: estilos reales y logo original cargado, accesible y proporcionado en escritorio/móvil; sin errores JavaScript ni infracciones de CSP |
| Vista adaptable | Login y panel sin desbordamiento horizontal a 390 px |
| Demo | [WebM](demo.webm), 11,60 segundos con el logo original; capturas actualizadas [login](login.png), [panel](panel.png), [móvil](login-mobile.png); [antes de corregir CSS](css-before.png) |
| Verificación independiente | Base S1–S8 aprobada. La primera revisión CSS confirmó HTML/CSP, pero falló la preparación aislada por una ruta incorrecta de node_modules; no se ejecutaron build/navegador independientes. Las correcciones CSS/logo no tienen verificación independiente completa. Comprobación del autor: Angular 12/12 y navegador 12/12 |
| Revisión adicional | No se realizó: estaba desactivada en la configuración del clon |

## Flujo público del navegador

1. CSS aplicado en escritorio: cabecera flex, formulario/grid y dos columnas, bajo `script-src 'self'` sin habilitar scripts inline.
2. Logo UNIANDES real cargado, con texto alternativo y proporción original; sin la marca improvisada «U».
3. Formulario vacío no permite enviar.
4. Credenciales inválidas muestran el error sin guardar identidad.
5. Login correcto guarda solo el nombre y crea cookie HttpOnly/SameSite.
6. Recargar el panel restaura la sesión consultando al backend.
7. Logout sin token CSRF devuelve 403 y no revoca la sesión.
8. Un fallo de red/servidor simulado al salir conserva el estado; reintentar cierra correctamente.
9. Un nombre falsificado en localStorage no permite entrar a /panel.
10. CSS aplicado en móvil: cabecera flex, formulario/grid y una columna.
11. Logo original cargado y proporcionado también en móvil.
12. Login/logout funcionan en viewport móvil de 390 × 844.

Los HTTP 401 y el 500 simulado que aparecen en la consola del navegador son respuestas esperadas de las pruebas negativas, no excepciones JavaScript.

## Reproducir

Los comandos unitarios y HTTP están en el [README](../README.md#probar-y-verificar).
Con Docker activo y Playwright CLI instalado, desde `semana6/`:

```bash
playwright-cli -s=semana6 open http://localhost:8087/login
playwright-cli -s=semana6 run-code --filename=tests/browser-flow.js
playwright-cli -s=semana6 close
```

El script debe devolver `passed: 12`, `runtimeErrors: []` y `cspErrors: []`. Necesita un navegador instalado; en esta estación se configuró Chromium del sistema con un archivo local ignorado.

## Incidentes de entorno resueltos

- pnpm 12 rechazó scripts de instalación no declarados. Se agregó una política explícita: esbuild permitido; extensiones nativas opcionales deshabilitadas.
- El primer build Docker falló con 401 por las credenciales guardadas del registro. Se completó usando una configuración Docker temporal y anónima para imágenes públicas, sin leer ni cambiar credenciales personales.
- Playwright buscó Chrome no instalado. Se utilizó Chromium ya disponible en el sistema.
- La cabecera utilizaba una letra «U» en lugar de la imagen institucional. Se reemplazó por el PNG UNIANDES ya usado en semanas anteriores; el archivo servido coincide byte por byte con ese recurso. Las capturas y la demo muestran la imagen real.
- El build Angular generaba una hoja CSS con `media="print"` y un manejador `onload` inline bloqueado por CSP. La página quedaba sin estilos aunque el archivo respondiera HTTP 200. Se reprodujo el fallo con estilos calculados (`block` en vez de `flex/grid`) y se desactivó solo `optimization.styles.inlineCritical`; se conserva la política CSP. La regresión ahora comprueba estilos reales y captura errores CSP, no solo excepciones JavaScript.
