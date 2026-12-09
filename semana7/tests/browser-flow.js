async page => {
  const base = 'http://localhost:8088';
  const checks = [];
  const runtimeErrors = [];
  const cspErrors = [];
  const serverPdfRequests = [];
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const passed = message => { checks.push(message); };
  page.on('pageerror', error => runtimeErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && message.text().includes('Content Security Policy')) {
      cspErrors.push(message.text());
    }
  });
  page.on('request', request => {
    if (/\/api\/.*pdf/i.test(request.url())) serverPdfRequests.push(request.url());
  });
  const selector = page.getByLabel('Factura', {exact: true});
  const firstHeading = () => page.getByRole('heading', {name: 'Factura 001-001-000000001', exact: true});
  const retry = () => page.getByRole('button', {name: 'Reintentar carga', exact: true});
  const readyList = () => page.waitForFunction(() => document.querySelector('#invoice')?.options.length === 7);
  const firstInvoice = async () => {
    await selector.selectOption({index: 1});
    await firstHeading().waitFor();
  };
  const download = async path => {
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', {name: 'Descargar PDF', exact: true}).click();
    const file = await waiting;
    assert(file.url().startsWith('blob:'), 'PDF was not generated as a browser Blob');
    await file.saveAs(path);
    assert(await file.failure() === null, 'PDF download failed');
    return file.suggestedFilename();
  };
  const invoiceRequest = url => {
    const value = new URL(url);
    return value.pathname === '/api/api.php' && value.searchParams.get('id') === '2';
  };
  const listRequest = url => {
    const value = new URL(url);
    return value.pathname === '/api/api.php' && value.searchParams.get('tabla') === 'facturas' && !value.searchParams.has('id');
  };

  await page.setViewportSize({width: 1366, height: 1000});
  const response = await page.goto(base);
  const csp = response.headers()['content-security-policy'] || '';
  const scripts = csp.split(';').find(rule => rule.trim().startsWith('script-src ')) || '';
  assert(scripts.includes("'self'") && !scripts.includes("'unsafe-inline'"), 'Script CSP weakened');
  await readyList();
  const css = await page.evaluate(() => ({
    header: getComputedStyle(document.querySelector('.site-header')).display,
    controls: getComputedStyle(document.querySelector('.controls')).backgroundColor
  }));
  assert(css.header === 'flex' && css.controls === 'rgb(255, 255, 255)', 'CSS is not applied');
  const logo = page.locator('.site-header img');
  await logo.evaluate(image => image.decode());
  assert(await logo.evaluate(image => image.naturalWidth > 0 && image.src.endsWith('/logo-uniandes.png')), 'Institutional PNG missing');
  assert(await page.getByRole('button', {name: 'Descargar PDF', exact: true}).count() === 0, 'PDF available before invoice selection');
  passed('Estilos reales, logo UNIANDES y selección inicial sin PDF obsoleto');

  await firstInvoice();
  const totals = (await page.locator('.totals').innerText()).replace(/\s/g, '');
  assert(totals.includes('SubtotalnetoUSD705.00') && totals.includes('IVAUSD91.65') && totals.includes('TotalUSD796.65'), 'Classroom totals do not match');
  assert(await page.locator('article.invoice tbody tr').count() === 3, 'Classroom line items missing');
  await page.screenshot({path: 'docs/reporte-escritorio.png', fullPage: true});
  passed('Factura 001-001-000000001: tres detalles y totales 705.00 / 91.65 / 796.65');

  const firstFilename = await download('docs/factura-001-001-000000001.pdf');
  assert(firstFilename === 'factura-001-001-000000001.pdf', 'Invoice PDF filename is incorrect');
  passed('Descarga PDF real desde JavaScript, no impresión ni endpoint PHP de PDF');

  await selector.selectOption({index: 2});
  await page.getByRole('heading', {name: 'Factura 001-001-000000002', exact: true}).waitFor();
  assert(await firstHeading().count() === 0, 'Old invoice remains after selection');
  assert(await download('.local/segunda-factura.pdf') === 'factura-001-001-000000002.pdf', 'Wrong invoice downloaded');
  passed('Cambio de factura cambia el reporte y el nombre del PDF');

  await firstInvoice();
  await page.route(invoiceRequest, route => route.fulfill({status: 503, contentType: 'application/json', body: '{"error":"Prueba de fallo de datos"}'}));
  await selector.selectOption({index: 2});
  await page.getByRole('alert').filter({hasText: 'No se pudo cargar una factura válida'}).waitFor();
  assert(await page.locator('article.invoice').count() === 0, 'Failed invoice left stale report/PDF');
  await page.unroute(invoiceRequest);
  await firstInvoice();
  passed('Fallo de API elimina el reporte anterior y permite recuperación');

  await page.route(invoiceRequest, route => route.fulfill({status: 200, contentType: 'application/json', body: '{"data":{}}'}));
  await selector.selectOption({index: 2});
  await page.getByRole('alert').waitFor();
  assert(await page.locator('article.invoice').count() === 0, 'Malformed response exposed a report');
  await page.unroute(invoiceRequest);
  passed('JSON de factura incompleto rechazado sin valores inventados');

  await page.route(listRequest, route => route.fulfill({status: 200, contentType: 'application/json', body: '{"data":[]}'}));
  await page.goto(base);
  await page.getByText('No hay facturas disponibles.', {exact: true}).waitFor();
  assert(await page.locator('article.invoice').count() === 0, 'Empty list exposed stale invoice');
  await page.unroute(listRequest);
  await retry().click();
  await readyList();
  passed('Lista vacía y recuperación mediante Reintentar carga');

  await page.route(listRequest, route => route.fulfill({status: 503, contentType: 'application/json', body: '{"error":"Prueba de fallo de lista"}'}));
  await page.goto(base);
  await page.getByRole('alert').filter({hasText: 'No se pudo cargar la lista'}).waitFor();
  await page.unroute(listRequest);
  await retry().click();
  await readyList();
  await firstInvoice();
  passed('Error de lista visible y reintento funcional');

  await page.setViewportSize({width: 390, height: 844});
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile page overflows horizontally');
  await page.screenshot({path: 'docs/reporte-movil.png', fullPage: true});
  assert(await download('.local/factura-movil.pdf') === firstFilename, 'Mobile PDF download failed');
  passed('Reporte y descarga PDF en móvil sin desbordamiento de página');

  await page.setViewportSize({width: 1366, height: 1000});
  const apiResponse = await page.request.get(base + '/api/api.php?tabla=facturas&id=1');
  const source = (await apiResponse.json()).data;
  await apiResponse.dispose();
  const rounded = value => Math.round(value * 100) / 100;
  const lines = Array.from({length: 70}, (_, index) => ({
    ...source.detalles[index % source.detalles.length],
    descripcion: `Artículo de prueba ${index + 1}: descripción extensa para verificar ajuste de texto y paginación`
  }));
  Object.assign(lines[0], {cantidad: 0.1234, precio_unitario: 1.2345, descuento: 0, subtotal: 0.15, valor_iva: 0.02, total: 0.17});
  const net = rounded(lines.reduce((sum, line) => sum + line.subtotal, 0));
  const tax = rounded(lines.reduce((sum, line) => sum + line.valor_iva, 0));
  const longInvoice = {...source, id: 2, secuencial: '900000001', detalles: lines, subtotal_0: 0, subtotal_gravado: net, subtotal: net, iva: tax, descuento: 0, propina: 0, total: rounded(net + tax), pagos: source.pagos.map(payment => ({...payment, valor: rounded(net + tax)}))};
  await page.route(invoiceRequest, route => route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({data: longInvoice})}));
  await selector.selectOption({index: 2});
  await page.getByRole('heading', {name: 'Factura 001-001-900000001', exact: true}).waitFor();
  assert(await download('.local/factura-paginacion.pdf') === 'factura-001-001-900000001.pdf', 'Pagination fixture PDF missing');
  await page.unroute(invoiceRequest);
  await firstInvoice();
  passed('PDF de 70 filas con fixture aislado, sin modificar MySQL');

  const failedLogo = route => route.fulfill({status: 503, contentType: 'text/plain', body: 'Prueba de logo no disponible'});
  await page.route('**/logo-uniandes.png', failedLogo);
  await page.getByRole('button', {name: 'Descargar PDF', exact: true}).click();
  await page.getByRole('alert').filter({hasText: 'No se pudo generar el PDF'}).waitFor();
  await page.unroute('**/logo-uniandes.png', failedLogo);
  assert(await download('.local/factura-reintento.pdf') === firstFilename, 'PDF retry failed');
  passed('Error de generación visible y descarga recuperable');

  let release;
  let received;
  const blocked = new Promise(resolve => { release = resolve; });
  const requested = new Promise(resolve => { received = resolve; });
  const pendingLogo = async route => {
    received();
    await blocked;
    await route.continue();
  };
  await page.route('**/logo-uniandes.png', pendingLogo);
  const pendingDownload = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Descargar PDF', exact: true}).click();
  await requested;
  await page.getByRole('button', {name: 'Generando PDF…', exact: true}).waitFor();
  const selectionLocked = await selector.isDisabled();
  const retryLocked = await retry().isDisabled();
  release();
  const file = await pendingDownload;
  await file.saveAs('.local/factura-controles.pdf');
  await page.unroute('**/logo-uniandes.png', pendingLogo);
  assert(selectionLocked && retryLocked, 'Invoice controls remain enabled during PDF generation');
  passed('Selección bloqueada durante la generación para no descargar una factura anterior');

  assert(serverPdfRequests.length === 0, 'A server PDF endpoint was used');
  assert(runtimeErrors.length === 0, 'Browser runtime errors: ' + runtimeErrors.join('; '));
  assert(cspErrors.length === 0, 'CSP violations: ' + cspErrors.join('; '));
  return {passed: checks.length, checks, runtimeErrors, cspErrors, serverPdfRequests};
}
