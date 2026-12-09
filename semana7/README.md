# Semana 7 · Reporte de factura y descarga PDF

Entrega académica basada en las clases 1 y 2: consultar las facturas del ejercicio mediante una API JSON y **generar un PDF descargable con JavaScript en el navegador**. No usa `window.print`, capturas de pantalla ni un generador PDF en PHP.

## Inicio rápido

Desde la raíz del repositorio:

```bash
cd semana7
docker compose up -d --build --wait
```

Abrí **http://localhost:8088**, seleccioná una factura y pulsá **Descargar PDF**. El archivo se llama `factura-001-001-000000001.pdf` para la primera factura. En móvil, desplazá horizontalmente la tabla para consultar las columnas restantes.

Para detener únicamente esta entrega, desde `semana7/`:

```bash
docker compose down
```

Los datos persisten: este comando no elimina el volumen. No hace falta instalar PHP o MySQL en el equipo. El frontend publica solo `127.0.0.1:8088`; PHP y MySQL permanecen en la red interna del proyecto `aplicaciones-web-semana7`, separado de las otras semanas.

## Qué incluye

| Parte | Implementación |
|---|---|
| Consulta asíncrona | Angular 21 y `HttpClient`; selección por factura, carga, errores y reintento. |
| API | PHP/PDO, solicitudes GET, consultas preparadas y respuestas JSON; no ofrece edición de datos. |
| Base de datos | MySQL 8.4 con el esquema y los datos del ejercicio de clase. Se cargan al inicializar un volumen nuevo. |
| PDF con JavaScript | jsPDF 4.2.1 y AutoTable 5.0.9: texto seleccionable, tablas, paginación, encabezados y pies repetidos. |
| Identidad | PNG original de UNIANDES, también incorporado al PDF; no se recreó el logotipo. |

El reporte presenta emisor y cliente con identificación, dirección y contacto; número y fecha; detalle con cantidad, precio unitario, descuento e IVA; bases tributarias, subtotal neto, descuento ya incluido, propina, total y formas de pago. Las cantidades y los precios unitarios conservan hasta cuatro decimales; los importes se muestran con dos.

**Criterio de cálculo:** se muestran los valores y las tasas almacenadas, no una tasa tributaria actual asumida. El subtotal del ejercicio ya incluye el descuento y no se lo descuenta otra vez. La primera factura tiene tres detalles: **705,00** de subtotal, **91,65** de IVA y **796,65** de total, con el 13% guardado en sus líneas.

## Evidencia

- [Video de selección y descarga real](docs/demo.webm).
- [PDF descargado del navegador](docs/factura-001-001-000000001.pdf).
- [Vista del PDF](docs/factura-vista.png).
- [Reporte en escritorio](docs/reporte-escritorio.png) y [en móvil](docs/reporte-movil.png).
- [Verificación y límites](docs/verification.md).

![Vista del PDF generado con JavaScript](docs/factura-vista.png)

## Pruebas y desarrollo

Con Node.js 22 compatible y pnpm, desde `semana7/`:

```bash
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend test
pnpm --dir frontend build
python3 tests/api_test.py --base-url http://127.0.0.1:8088
python3 tests/build_test.py
```

Para desarrollar la interfaz, mantené el stack Docker activo y ejecutá `pnpm --dir frontend start`. Angular escucha en **http://127.0.0.1:4207** y su proxy `/api` apunta al stack de esta semana, en `127.0.0.1:8088`.

La prueba de navegador está en `tests/browser-flow.js`; requiere `playwright-cli` y Chromium. Usá una sesión independiente y un archivo local de configuración, por ejemplo `.playwright/cli.config.json`, con `browser.launchOptions.executablePath` apuntando a tu Chromium. Desde `semana7/`:

```bash
mkdir -p .local docs
playwright-cli -s=semana7 open http://localhost:8088 --config=.playwright/cli.config.json
playwright-cli -s=semana7 run-code --filename=tests/browser-flow.js
```

La prueba descarga archivos y actualiza las capturas de `docs/`; los fixtures de error y de 70 filas se interceptan únicamente en el navegador, **sin modificar MySQL**. Sus archivos temporales quedan en `.local/`, que no se versiona.

### Build sin advertencias

`tests/build_test.py` ejecuta el build de producción, rechaza cualquier advertencia y comprueba sus estadísticas: el PDF se carga solo al pulsar **Descargar PDF**, fuera del paquete inicial; los límites siguen en **600 kB / 1 MB**, sin listas de excepciones CommonJS.

Se excluyen del bundle `canvg`, `html2canvas` y `dompurify`, conversores opcionales de HTML/SVG que esta aplicación no usa, siguiendo la [guía de jsPDF](https://github.com/parallax/jsPDF/blob/v4.2.1/README.md#optional-dependencies). Texto, AutoTable y el PNG institucional siguen incluidos. Incorporar conversión HTML/SVG en el futuro requiere proporcionar explícitamente esas dependencias y sus pruebas.

Para comprobar la primera descarga y la siguiente con el módulo ya cargado, usá una sesión Chromium nueva y ejecutá `playwright-cli -s=semana7 run-code --filename=tests/lazy-pdf-flow.js`. Guarda ambos PDF en `.local/` y comprueba que no se solicitan conversores opcionales ni aparecen errores CSP.

### Endpoints

```text
GET /api/api.php?tabla=facturas
GET /api/api.php?tabla=facturas&id=1
GET /api/api.php?tabla=formas_pago
```

Las tablas no permitidas, identificadores inválidos, facturas inexistentes y métodos distintos de GET generan un error JSON con su código HTTP correspondiente. No se exponen credenciales en el frontend.

## Relación con las clases

- **Clase 1:** estructura de documentos, encabezado y pie, tablas, imagen institucional y paginación; se implementan con jsPDF/AutoTable para cumplir la generación mediante JavaScript, en lugar de FPDF/PHP.
- **Clase 2:** consumo asíncrono de la API JSON y asociación entre factura, empresa, cliente, productos, impuestos y pagos.
- `database/001-facturacion.sql` conserva el esquema y el ejemplo inicial; `database/002-ejercicio-clase.sql` incorpora el ejercicio adicional de la clase. Los materiales originales no se modifican.

**Alcance:** demostración con datos ficticios, no facturación electrónica válida ante el SRI. No incluye XML, firma, autorización tributaria, autenticación ni CRUD. Las configuraciones del contenedor son exclusivamente de demostración; no deben reutilizarse con credenciales o datos reales.
