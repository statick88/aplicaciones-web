async page => {
  const scripts = new Set();
  const optionalRequests = [];
  const runtimeErrors = [];
  const cspErrors = [];
  const assert = (value, message) => { if (!value) throw new Error(message); };
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('.js')) scripts.add(request.url());
    if (/canvg|html2canvas|dompurify|core-js/.test(request.url())) optionalRequests.push(request.url());
  });
  page.on('pageerror', error => runtimeErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && message.text().includes('Content Security Policy')) cspErrors.push(message.text());
  });
  await page.goto('http://localhost:8088');
  await page.waitForFunction(() => document.querySelector('#invoice')?.options.length === 7);
  await page.getByLabel('Factura', {exact: true}).selectOption({index: 1});
  await page.getByRole('heading', {name: 'Factura 001-001-000000001', exact: true}).waitFor();
  const initialScripts = scripts.size;
  for (const name of ['cold', 'warm']) {
    const previous = scripts.size;
    const pending = page.waitForEvent('download');
    await page.getByRole('button', {name: 'Descargar PDF', exact: true}).click();
    const file = await pending;
    assert(file.url().startsWith('blob:'), 'Not a JavaScript-generated PDF');
    assert(file.suggestedFilename() === 'factura-001-001-000000001.pdf', 'Incorrect invoice');
    await file.saveAs(`.local/warnings-${name}.pdf`);
    assert(await file.failure() === null, 'PDF download failed');
    assert(name === 'cold' ? scripts.size > previous : scripts.size === previous,
      name === 'cold' ? 'No PDF chunk loaded on first request' : 'PDF scripts loaded again on second request');
  }
  assert(optionalRequests.length === 0, 'Unused converters requested at runtime');
  assert(runtimeErrors.length === 0 && cspErrors.length === 0, 'Runtime/CSP errors');
  return {passed: 2, initialScripts, scriptsAfterDownloads: scripts.size,
    optionalRequests, runtimeErrors, cspErrors};
}
