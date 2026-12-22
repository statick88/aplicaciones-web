# Verificación · Semana 7

Comprobación local de la entrega y de los datos ficticios de las clases. No acredita una factura electrónica autorizada ni un entorno de producción.

## Resultado funcional

| Comprobación | Resultado observado |
|---|---|
| Angular | 11 pruebas en 4 archivos, todas aprobadas. Incluyen la actualización asíncrona real del DOM sin `detectChanges` después de la respuesta HTTP. |
| API y cálculos | 110 aserciones sobre las 6 facturas de los scripts de clase. Subtotales, descuentos, IVA por línea, totales y pagos contrastados con `Decimal`. |
| Rechazos | IDs inválidos, arrays, tabla no permitida, POST e ID inexistente producen los errores esperados. Los registros públicos completos permanecen iguales después de cada rechazo. |
| Construcción | Compilación Angular de producción, construcción Docker, sintaxis PHP y configuración Compose aprobadas. |
| Desarrollo | `pnpm start` en `127.0.0.1:4207` entrega las 6 facturas a través del proxy al stack `8088`; el proceso de prueba se detuvo. |
| Navegador | 12 escenarios aprobados con Chromium en la ejecución completa previa a la corrección acotada de validación de lista; sin errores de ejecución JavaScript, sin violaciones CSP y sin solicitudes a un endpoint PDF del servidor. |
| Escritorio y móvil | Estilos calculados, PNG institucional decodificado y capturas reales; móvil de 390 × 844 sin desbordamiento horizontal de la página. La tabla mantiene desplazamiento horizontal propio. |

La demostración `demo.webm` dura 8,48 segundos y registra selección, consulta de totales y descarga real de un PDF mediante `Blob`; `ffprobe` confirmó un archivo de video válido.

## PDF descargado, no impreso

El navegador genera un `Blob` con jsPDF y descarga `factura-001-001-000000001.pdf`. Se comprueban la descarga completa, el nombre de la factura seleccionada, el encabezado `%PDF-`, una imagen incorporada y texto seleccionable.

`pdfinfo` identificó **jsPDF 4.2.1, una página A4, sin cifrado**. `pdftotext` verificó 15 contenidos, entre ellos número, empresa, cliente, dirección, los tres productos, etiquetas con tildes y **705.00 / 91.65 / 796.65**. La página se rasterizó con `pdftoppm` y se inspeccionó visualmente junto con el PNG UNIANDES original.

La prueba de paginación intercepta una respuesta HTTP en un contexto de navegador con **70 filas de prueba**, importes coherentes y cantidades/precios de cuatro decimales. No inserta ni modifica datos en MySQL. Su PDF tiene **6 páginas**: se verifican encabezado y pie en todas, el último artículo, la precisión decimal y que el resumen esté después de los pagos y el total después de los detalles. Las coordenadas obtenidas con `pdftotext -bbox` confirman que no se superponen. Esta prueba no obliga a que todo el resumen permanezca en una sola página.

## Escenarios de navegador

1. CSS aplicado, logo real y ausencia de PDF antes de seleccionar.
2. Primera factura, tres detalles y cálculos del ejercicio.
3. Descarga PDF real mediante JavaScript y `Blob`.
4. Cambio de factura actualiza reporte y nombre del archivo.
5. Error HTTP retira el reporte anterior y admite recuperación.
6. JSON incompleto rechazado sin reporte ni valores inventados.
7. Lista vacía y recuperación mediante reintento.
8. Error de lista visible y reintento funcional.
9. Consulta y descarga en móvil.
10. PDF de 70 filas mediante fixture interceptado.
11. Error al cargar la imagen del PDF y descarga posterior recuperada.
12. Selector y reintento bloqueados mientras se genera el documento, evitando que la interfaz cambie a otra factura durante la descarga.

## Regresiones reproducidas antes de corregir

- La conversión de un PNG grande con `String.fromCharCode(...bytes)` provocaba `Maximum call stack size exceeded`. Se reprodujo con una imagen de aproximadamente 200 KB y se corrigió con conversión byte a byte.
- La aplicación mostraba «Cargando facturas…» con un único placeholder aunque la API devolvía seis facturas. Dos pruebas fallaron antes de agregar notificaciones explícitas de detección de cambios para Angular 21 zoneless; después, la lista y los errores se actualizan sin interacción adicional.
- Una lista JSON inválida (`{data:{}}`) llegaba a `NgFor`, provocaba `NG0900` y no ofrecía el estado de error previsto. La regresión falló antes del guard de array en `InvoiceService.list`; después, las 11 pruebas pasan y se reutiliza el reintento existente.
- El proxy de desarrollo apuntaba por error a `8080`; una comprobación estructural lo rechazó y se verificó funcionalmente su corrección a `8088`.

Una falta inicial de dependencias no se cuenta como evidencia RED de comportamiento. Un fixture PNG inválido tampoco se presenta como fallo del PNG institucional: se reemplazó ese fixture por una imagen RGB válida.

## Límites y advertencias

- Advertencias de construcción corregidas: la reproducción inicial emitió **18** y alcanzó **648,12 kB** iniciales. La carga dinámica del PDF y la exclusión de conversores opcionales HTML/SVG no usados reducen el inicial a **200,95 kB** con **cero advertencias**. Se mantienen los presupuestos de 600 kB / 1 MB, sin whitelist CommonJS ni cambios CSP. `tests/build_test.py` también verifica los metadatos del bundle y la entrada PDF separada. El build Docker también emitió cero advertencias. La prueba propia de descarga en frío y en caliente pasó: dos scripts iniciales y un tercero solicitado solo al descargar, sin solicitudes a conversores ni errores CSP/runtime. Ambos PDF conservan texto, PNG y los totales 705.00 / 91.65 / 796.65.
- **Verificación independiente del ajuste de warnings: NO DISPONIBLE.** El entorno scratch del verificador rechazó su enlace de `node_modules` («workspace hoist directory is not a real directory»); el build terminó por timeout y su invocación de tests no produjo un resultado válido. No ejecutó navegador ni PDF. Posteriormente se corrigió únicamente su preparación: dependencias copiadas a un directorio real y runner con `pnpm test` sin flags duplicados, conservando los registros y el enlace originales. No se reintentó ni sustituyó el verificador; esa reparación estructural no constituye una aprobación independiente. Los resultados propios anteriores no se presentan como independientes. El propietario autorizó explícitamente `push/merge` tras conocer esta brecha documentada. Esa disposición permite la publicación, pero no convierte el resultado no disponible en una aprobación independiente.
- La base usa los impuestos almacenados en el ejercicio, incluso el 13% del primer ejemplo; no pretende fijar una tasa legal vigente.
- La revisión adicional está desactivada para este clon y no se modificó ese ajuste.
- Verificación independiente de la entrega previa al ajuste de warnings: **S1–S4 aprobadas**. La primera ejecución detectó un bloqueo S1 con un sobre de lista JSON inválido (`{data:{}}`). Se reprodujo como regresión fallida y se agregó un guard de array. La única validación independiente focalizada posterior confirmó **11/11 pruebas Angular y 11 aserciones de navegador**: carga resuelta, alerta visible, ausencia de reporte/PDF inválido, reintento habilitado, error eliminado al recuperar las seis facturas y primera factura válida con sus tres detalles y descarga nuevamente disponible. Sin errores de ejecución. Las pruebas de API, PDF y los 12 escenarios completos previos se conservan como evidencia; no se ejecutó una nueva revisión completa.
- No se borraron volúmenes ni datos de otras entregas. La publicación fue autorizada por el propietario con la brecha independiente anterior documentada.
