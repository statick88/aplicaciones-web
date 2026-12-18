# Gestión de proyectos — Evaluación parcial 2

**Autor:** Diego Medardo Saavedra García · **Asignatura:** Aplicaciones Web

**Institución:** Universidad Regional Autónoma de los Andes (UNIANDES Ecuador).

La aplicación reutiliza sin alterar el [logotipo del Parcial I](../evaluacion-parcial-1/public/logo-uniandes.png).

## Objetivo

Gestionar proyectos y empleados, y registrar la participación de cada empleado en uno o varios proyectos mediante una interfaz web en español.

## Tecnologías y requisitos

- C# y ASP.NET Core MVC sobre .NET 10; Razor, LINQ y Data Annotations.
- Entity Framework Core 10.0.16 con SQLite; Bootstrap 5.3.8, Bootstrap Icons 1.13.1 y Tailwind CSS 4.3.5. Bootstrap conserva los componentes; Tailwind complementa la cuadrícula, el espaciado y los acentos de la portada con utilidades `tw:` y sin el reinicio global Preflight. Bootstrap, los iconos y la validación del cliente usan jsDelivr; Tailwind y la validación del servidor no dependen del CDN.
- Para Docker: Docker Engine y Docker Compose. Para ejecución local: SDK de .NET 10. Las pruebas también requieren el SDK.

**Decisión de base de datos.** El entorno tiene macOS ARM64 y Docker Linux ARM64. El manifiesto consultado de `mcr.microsoft.com/mssql/server:2022-latest` corresponde a `linux/amd64`; [Microsoft no admite emulación para los contenedores de SQL Server](https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-docker-container-deployment). Se eligió el respaldo solicitado, SQLite nativo, sin depender de emulación. No se afirma que SQL Server haya sido ejecutado.

## Puesta en marcha

Docker Compose es el método principal de ejecución. Desde `evaluacion/evaluacion-parcial-2/`:

```sh
docker compose config
docker compose up --build -d
```

Abrir <http://localhost:8082>. El puerto solo se publica en loopback porque este ejercicio local no incluye inicio de sesión. `docker compose down` detiene el servicio sin eliminar el volumen `datos`. No uses `down -v` si quieres conservar la base.

| Variable | Uso | Valor predeterminado |
|---|---|---|
| `WEB_PORT` | Puerto local publicado por Compose | `8082` |
| `ConnectionStrings__GestionProyectos` | Cadena SQLite para ASP.NET Core | Archivo `gestion-proyectos.db`; Compose usa `/data/gestion-proyectos.db` |
| `ASPNETCORE_HTTP_PORTS` | Puerto interno en el contenedor | `8080` |

No se necesitan credenciales. Para cambiar el puerto: `WEB_PORT=8092 docker compose up --build -d`.

### Sin Docker

```sh
dotnet restore
dotnet build --no-restore
dotnet run --project GestionProyectos --no-build --urls http://localhost:8082
```

La aplicación aplica las migraciones al arrancar. La migración `Inicial` crea el esquema e inserta cinco proyectos, diez empleados y doce asignaciones ficticias. EF registra la migración aplicada: al reiniciar conserva tanto las altas posteriores como las eliminaciones. Para ver las migraciones por CLI, instala `dotnet-ef` 10.0.16 y ejecuta `dotnet ef migrations list --project GestionProyectos`.

### Regenerar los estilos Tailwind (opcional)

El CSS compilado se incluye en `wwwroot` para que Docker y .NET puedan ejecutarse sin Node.js. Si cambias una clase `tw:`, usa el [binario oficial de Tailwind CLI 4.3.5](https://github.com/tailwindlabs/tailwindcss/releases/tag/v4.3.5) para tu arquitectura. Con `tailwindcss` en el `PATH`, ejecuta desde la carpeta de la evaluación:

```sh
tailwindcss -i GestionProyectos/Styles/tailwind.css -o GestionProyectos/wwwroot/css/tailwind.min.css --minify
docker compose up --build -d
```

### Abrir la base en VS Code

Con la aplicación iniciada por Compose y sin operaciones de escritura en curso, copia la base a un directorio temporal:

```sh
copia="$(mktemp -d)"
docker compose cp web:/data/. "$copia/" && printf '%s\n' "$copia/gestion-proyectos.db"
```

En Database Client elige **SQLite** y pega la ruta que mostró el comando en el campo de archivo. No necesita host, puerto, usuario ni contraseña. Mantén juntos el archivo principal y los auxiliares que se copiaron (incluido `-wal`, si existe); copiar solo el archivo principal puede omitir transacciones recientes. La copia sirve para inspección y no modifica la base activa del contenedor.

```sql
SELECT name, sql FROM sqlite_schema
WHERE type = 'table' AND name IN ('Proyectos', 'Empleados', 'Asignaciones');
SELECT MigrationId FROM __EFMigrationsHistory;
```

## Arquitectura MVC

`Controllers` coordina las solicitudes HTTP, `ViewModels` delimita y valida la entrada y `Views` muestra el resultado. `Models` representa las entidades y `Data/ApplicationDbContext.cs` mapea campos y relaciones. `Migrations` contiene la evolución del esquema y la semilla inicial. Los formularios POST usan antifalsificación; las mutaciones válidas redirigen al listado.

```mermaid
erDiagram
    PROYECTOS ||--o{ ASIGNACIONES : contiene
    EMPLEADOS ||--o{ ASIGNACIONES : participa
    PROYECTOS {
        int proyecto_id PK
        string nombre
        string descripcion
        date fecha_inicio
        date fecha_fin
    }
    EMPLEADOS {
        int empleado_id PK
        string nombre
        string apellido
        string email UK
        string posicion
    }
    ASIGNACIONES {
        int proyecto_id PK, FK
        int empleado_id PK, FK
    }
```

### Diccionario de datos

| Tabla | Campo | SQLite | Regla |
|---|---|---|---|
| Proyectos | `proyecto_id` | INTEGER | PK autoincremental |
| Proyectos | `nombre` | TEXT | Obligatorio, hasta 150 caracteres |
| Proyectos | `descripcion` | TEXT | Opcional, hasta 500 caracteres |
| Proyectos | `fecha_inicio` | TEXT | Obligatoria, fecha ISO, sin hora |
| Proyectos | `fecha_fin` | TEXT | Obligatoria, fecha ISO, igual o posterior al inicio |
| Empleados | `empleado_id` | INTEGER | PK autoincremental |
| Empleados | `nombre` | TEXT | Obligatorio, hasta 100 caracteres |
| Empleados | `apellido` | TEXT | Obligatorio, hasta 100 caracteres |
| Empleados | `email` | TEXT | Obligatorio, hasta 150 caracteres, único |
| Empleados | `posicion` | TEXT | Obligatoria, hasta 100 caracteres |
| Asignaciones | `proyecto_id` | INTEGER | FK y parte de la PK compuesta |
| Asignaciones | `empleado_id` | INTEGER | FK y parte de la PK compuesta |

SQLite no aplica límites de `NVARCHAR`; los límites se validan en los formularios y en el servidor. Eliminar un proyecto o empleado elimina sus asignaciones asociadas, no la otra entidad.

## Funcionalidades

- Inicio con contadores y accesos directos a los módulos, al alta de proyectos y al registro de asignaciones.
- Barra de navegación adaptable con sección activa, acceso por teclado y pie de página institucional con enlaces a los módulos.
- Proyectos y empleados: alta, listado, búsqueda, detalle con relaciones, edición y eliminación confirmada.
- Asignaciones: selección por nombre, listado, registro sin duplicados y eliminación confirmada.

## Pruebas

Ejecutar `dotnet test` desde esta carpeta. Las pruebas HTTP de MVC usan una base SQLite temporal por caso y no alteran el volumen de Compose.

| Caso | Resultado observado |
|---|---|
| 1. Registro de proyecto | Correcto: alta mediante formulario MVC y búsqueda por nombre. |
| 2. Registro de empleado | Correcto: alta mediante formulario MVC y búsqueda por nombre. |
| 3. Edición de proyecto | Correcto: el detalle muestra el nombre actualizado. |
| 4. Edición de empleado | Correcto: el detalle muestra el nombre actualizado. |
| 5. Eliminación de registros | Correcto: confirmación y HTTP 404 al consultar los registros eliminados. |
| 6. Registro de asignación | Correcto: ambas fichas muestran la relación y aumenta el contador. |
| 7. Rechazo de asignación duplicada | Correcto: aparece un error y el total se conserva; también se comprueba el rechazo de un empleado inexistente. |
| 8. Rechazo de correo duplicado | Correcto: se rechaza incluso cambiando las mayúsculas y no se crea otro empleado. |
| 9. Rechazo de fechas inconsistentes | Correcto: fecha igual admitida; fecha final anterior rechazada sin guardar. |
| 10. Consulta de relaciones | Correcto: detalle del proyecto y del empleado; al quitar una asignación se actualizan las fichas y el contador. |
| 11. Persistencia tras reiniciar Docker | Correcto: alta temporal por HTTP, `docker compose restart web` y recuperación del mismo registro. Los totales quedaron 6/10/12 sin duplicar la semilla. Después se eliminó el registro de prueba por la interfaz y se comprobó el retorno a 5/10/12. |
| 12. Interfaz web | Correcto en Chrome: portada con marca y contadores, navegación y formulario de asignaciones con nombres en ambos selectores. Las capturas corresponden al contenedor final. |

La suite automatizada final ejecutó **10 pruebas aprobadas, 0 fallidas y 0 omitidas**, incluidas tres pruebas de antifalsificación (POST sin token devuelve HTTP 400 sin alta), una comprobación de que Bootstrap y el CSS local de Tailwind se sirven juntos, y una comprobación de sección activa y enlaces del pie de página. Una primera ejecución falló por una expectativa textual incorrecta en la prueba de correo duplicado; se corrigió la expectativa y se ejecutó la suite completa nuevamente.

### Entorno verificado

- macOS 27.2.1 ARM64; Docker Engine 29.10.2 con motor Linux ARM64, Docker Compose 5.8.1 y Git 2.56.1.
- SDK .NET 10.0.405 y runtime ASP.NET Core 10.0.16 para las comprobaciones locales. El equipo tenía inicialmente solo el SDK 11.0.100; se preparó el SDK 10 en una ubicación temporal aislada.
- `dotnet restore`, `dotnet build` (0 errores y 0 advertencias), `dotnet test` y `docker compose config` ejecutados correctamente.
- `dotnet ef database update` aplicó `20261218022222_Inicial` a una base de verificación. `dotnet ef migrations has-pending-model-changes` no encontró cambios pendientes.
- `docker compose up --build -d` construyó y arrancó la aplicación con runtime 10.0.16. En la última reconstrucción, la primera petición HTTP recibió una respuesta vacía antes de que ASP.NET empezara a escuchar. Una vez iniciado, el servidor entregó `tailwind.min.css` con `Content-Type: text/css` y contenido idéntico al archivo compilado; la portada mostró 5/10/12.
- En la copia consolidada de SQLite, `PRAGMA integrity_check` devolvió `ok`; se verificaron la clave primaria compuesta, las dos claves foráneas y la migración aplicada.

### Capturas de la ejecución

| Evidencia | Qué muestra |
|---|---|
| [Inicio de la aplicación](docs/capturas/inicio.png) | Portada ejecutada en Docker, navegación institucional, acciones frecuentes y los tres contadores. |
| [Inicio en vista móvil](docs/capturas/inicio-movil.png) | Portada a 390 px, con navegación visible, tarjetas apiladas y pie con enlaces. |
| [Formulario de asignación](docs/capturas/asignaciones.png) | Listas de proyectos y empleados por nombre. |
| [Consultas reales a SQLite](docs/capturas/sqlite.png) | Conteos por tabla, migración aplicada, clave primaria compuesta, claves foráneas e integridad. |

### Referencia de entrega

- Ruta local: `/Users/statick/dev/tareas/evaluacion/aplicaciones-web/evaluacion/evaluacion-parcial-2`.
- Aplicación: <http://localhost:8082> con Docker Compose.
- Rama: `evaluacion-parcial-2`. Último commit funcional verificado: `1969e0f2384975636e50b3154a363598dec61802`. El commit posterior de documentación se identifica con `git log -1 --format=%H`.
- [Carpeta de la evaluación en GitHub](https://github.com/statick88/aplicaciones-web/tree/evaluacion-parcial-2/evaluacion/evaluacion-parcial-2). El enlace quedará disponible cuando se autorice y se publique la rama.
- No quedan módulos funcionales pendientes. Se usa SQLite en lugar de SQL Server por compatibilidad documentada. El entorno no permitió crear un archivo de ejemplo de variables; la configuración equivalente se detalla arriba y no requiere credenciales.
