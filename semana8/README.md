# Semana 8 · Catálogo de productos y categorías

Cada producto pertenece a una categoría. La API permite modificar ambas tablas y consultar el catálogo por categoría, sin duplicar su nombre en los productos.

## Inicio local

Desde `semana8/`, ejecute `docker compose -p semana8-dev up -d --build --wait --wait-timeout 120`. Abra el catálogo en <http://127.0.0.1:8089/>: en un volumen nuevo verá **Teclado**, a **25.00**, en **Periféricos**. **Monitores** queda disponible para asignar otros productos.

- Para usar otro puerto, anteponga `WEB_PORT=8090` al comando y cambie el puerto en las URLs. MySQL no publica puertos al host.
- Apache ejecuta PHP 8.5 con `pdo_mysql`; el host no necesita esa extensión. Las credenciales de `compose.yaml` son ejemplos de desarrollo local, no para despliegue público. No hay autenticación.
- `docker compose -p semana8-dev stop` detiene los servicios sin borrar datos. MySQL 8.4 inicializa `semana8-dev_datos` **solo si está vacío**: los reinicios no restauran ni duplican el ejemplo.

## Usar el catálogo

En **Categorías**, escriba un nombre y pulse **Guardar**. En **Productos**, elija esa categoría y complete código, nombre y precio. La casilla **Activo** indica si el producto está habilitado. El filtro del directorio limita la lista, no la categoría del formulario.

**Editar** carga el registro actual en el formulario; **Cancelar edición** vuelve al modo de alta. **Eliminar** pide confirmación. Renombrar una categoría actualiza las etiquetas de sus productos. En móvil, deslice la tabla para llegar a las acciones sin desplazar toda la página.

La interfaz usa jQuery completo 4.0.0 y el logo original de Semana 2, servidos desde `public/assets/`, sin CDN. Consulte [fuentes, licencia y sumas SHA-256](public/assets/THIRD-PARTY.md).

## Cambiar los estilos (opcional)

Docker y el navegador usan `public/assets/estilos.css` ya compilado. No necesitan Node, npm ni el compilador. Para cambiar la presentación, edite `styles/tailwind.css` o las clases `tw:` de `public/index.html`; no edite el CSS minificado a mano.

Use la CLI oficial **Tailwind CSS 4.3.5**, guardada fuera del repositorio. Para [Linux x64](https://github.com/tailwindlabs/tailwindcss/releases/download/v4.3.5/tailwindcss-linux-x64), compruebe antes de ejecutarla que `sha256sum` devuelve `e47695cee3f0d90623a91f3939b08bdee610eb5ad99340adff9d4145b284d6cc`. Para otra plataforma, elija su binario y verifique su propio resumen en la [misma versión oficial](https://github.com/tailwindlabs/tailwindcss/releases/tag/v4.3.5).

Desde `semana8/`, con `COMPILER` apuntando al ejecutable verificado:

```sh
"$COMPILER" -i styles/tailwind.css -o public/assets/estilos.css --minify
python3 tests/styles_test.py --compiler "$COMPILER"
```

La CLI incluye los estilos de Tailwind. Solo analiza `public/index.html` y `public/assets/app.js`, sin Preflight. La prueba recompila en un directorio temporal y compara el resultado byte a byte con el archivo servido.

## Contrato para el formulario

Todas las rutas comienzan con `/api/` y responden JSON UTF-8. Envíe los POST como `application/x-www-form-urlencoded` (compatible con `$form.serialize()`). Las actualizaciones reciben el formulario completo, no solo los campos modificados.

| Método | Ruta | Entrada | Respuesta correcta |
|---|---|---|---|
| GET | `productos.php` | `?categoria=<id>` opcional; omitir para ver todos | 200 `{"datos":[producto,…]}` |
| GET | `producto.php` | `?id=<id>` | 200 producto |
| POST | `guardar_producto.php` | campos de producto | 201 `{"id":entero}` |
| POST | `actualizar_producto.php` | `id` y campos de producto | 200 `{"mensaje":"Producto actualizado"}` |
| POST | `eliminar_producto.php` | `id` | 200 `{"mensaje":"Producto eliminado"}` |
| GET | `categorias.php` | ninguna | 200 `{"datos":[categoría,…]}` |
| GET | `categoria.php` | `?id=<id>` | 200 categoría |
| POST | `guardar_categoria.php` | `nombre` | 201 `{"id":entero}` |
| POST | `actualizar_categoria.php` | `id`, `nombre` | 200 `{"mensaje":"Categoría actualizada"}` |
| POST | `eliminar_categoria.php` | `id` | 200 `{"mensaje":"Categoría eliminada"}` |

Las listas se ordenan por `id` ascendente; sin coincidencias se devuelve `{"datos":[]}`. Una categoría contiene solo `id` y `nombre`. Ejemplo de producto individual:

```json
{"id":1,"codigo":"TEC-001","nombre":"Teclado","precio":"25.00","categoria_id":1,"activo":1,"categoria":{"id":1,"nombre":"Periféricos"}}
```

Use `categoria.nombre` para la lista y `categoria_id` para seleccionar la opción al editar. `activo` es el entero 0 o 1; al enviar el formulario, `on` o `1` activan la casilla y omitirla la desactiva. `precio` se devuelve como cadena decimal con dos posiciones.

## Errores que puede mostrar el cliente

Una validación devuelve **422** con `{"errores":{"campo":"mensaje"}}`; puede haber varios campos. Los datos de texto del formulario se recortan antes de validar.

| Campo | Regla | Mensaje |
|---|---|---|
| `codigo` | 3–20 letras ASCII, dígitos o guiones; se guarda en mayúsculas | `Código inválido` |
| `nombre` | producto: 2–100 caracteres; categoría: 1–100 | `Nombre obligatorio` |
| `precio` | 1–8 dígitos enteros, con punto y 1–2 decimales opcionales. Se acepta cero y se puede omitir el cero antes del punto: `.50` se devuelve como `"0.50"` | `Precio inválido` |
| `categoria_id` | identificador de categoría existente | `Seleccione una categoría` |

Los demás errores devuelven `{"error":"mensaje"}`:

| Estado | Mensaje |
|---|---|
| 400 | `ID inválido` (id del registro o filtro: entero positivo hasta 4294967295, sin ceros iniciales) |
| 404 | `Producto no encontrado` / `Categoría no encontrada` |
| 405 | `Método no permitido` |
| 409 | `El código ya existe` / `La categoría ya existe` / `La categoría tiene productos` |
| 500 | `No se pudo consultar` en lecturas; `No se pudo guardar` en escrituras |

Para eliminar una categoría en uso, reasigne o elimine primero sus productos. La API no los borra en cascada.

## Verificación

Con la pila de desarrollo en marcha y sin otro cliente escribiendo, ejecute `python3 tests/api_test.py --base-url http://127.0.0.1:8089`. La prueba usa HTTP, requiere el ejemplo inicial y elimina únicamente los registros que crea. No conecta con otras bases ni reinicia el volumen.

Para el flujo de navegador use Playwright CLI existente y una configuración de Chromium aislado (`$CONFIG` debe apuntar a ese JSON). Desde `semana8/`, sin ejecutar la prueba HTTP en paralelo:

```sh
playwright-cli -s=semana8-ui open http://127.0.0.1:8089 --config="$CONFIG"
playwright-cli -s=semana8-ui --raw run-code --filename=tests/browser-flow.js
playwright-cli -s=semana8-ui close
```

El flujo compara ambas listas públicas antes y después y limpia sus registros de prueba en orden producto → categoría. Resultado observado: **424 comprobaciones HTTP** y **47 comprobaciones explícitas del flujo de navegador**, sin cambios en las listas iniciales. Capturas del ejemplo después de la limpieza: [escritorio, 1440 px](docs/capturas/desktop.png) · [móvil, 390 px](docs/capturas/mobile.png).
