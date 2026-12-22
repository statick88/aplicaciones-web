async page => {
  const base = 'http://127.0.0.1:8089/';
  let checks = 0;
  function check(ok, label) { if (!ok) throw Error(label); checks++; }
  check(page.url() === base, 'Solo se prueba semana8-dev');
  const list = async entity => {
    const res = await page.request.get(`${base}api/${entity}.php`);
    check(res.status() === 200, `GET ${entity}`);
    return (await res.json()).datos;
  };
  const snapshot = async () => [await list('productos'), await list('categorias')];
  const before = await snapshot();
  const token = `UI-${Date.now().toString(36).toUpperCase()}`;
  const name = `Categoría ${token}`, renamed = name + ' B';
  check(!before[0].some(p => p.codigo === token) && !before[1].some(c => [name, renamed].includes(c.nombre)), 'Identidad exclusiva');
  const errors = [], writes = [], external = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error' && !/^Failed to load resource: .*status of (422|409)\b/.test(m.text())) errors.push(m.text());
  });
  page.on('request', r => {
    if (!r.url().startsWith(base)) external.push(r.url());
    if (['POST','DELETE'].includes(r.method())) writes.push(r.url());
  });
  const el = s => page.locator(s);
  const click = s => el(s).click();
  const fill = (s,v) => el(s).fill(v);
  const visible = text => page.getByText(text, {exact:true}).first().waitFor({state:'visible'});
  const row = text => page.locator('tbody tr:visible').filter({has:page.getByText(text,{exact:true})});
  const action = (text, button) => row(text).getByRole('button',{name:button,exact:true}).click();
  async function post(route, status, trigger) {
    const [response] = await Promise.all([page.waitForResponse(r => r.url() === `${base}api/${route}.php`), trigger()]);
    check(response.status() === status, `${route}: ${response.status()}`);
    const result = await response.json();
    await page.waitForFunction(() => !window.jQuery.active);
    return result;
  }
  async function confirm(text, accept) {
    // CLI pauses run-code on native dialogs. Supply only the user's answer;
    // the button handler, request and database behavior remain real.
    await page.evaluate(answer => {
      const original = window.confirm;
      window.confirm = msg => { window.testPrompt = msg; window.confirm = original; return answer; };
      window.testPrompt = null;
    },accept);
    await action(text,'Eliminar');
    check(await page.evaluate(() => window.testPrompt) === (text === token ? '¿Eliminar este producto?' : '¿Eliminar esta categoría?'), 'Confirmación');
  }
  await page.goto(base);
  check(await el('form#producto').count() === 1, 'Falta el formulario de productos con API disponible');
  await page.waitForFunction(() => window.jQuery && !jQuery.active);
  check(await page.evaluate(() => jQuery.fn.jquery === '4.0.0' && typeof jQuery.ajax === 'function' && document.images[0].naturalWidth > 0), 'jQuery completo y logo');
  await page.evaluate(t => { window.catalogTest = t; }, token);
  try {
    await click('#producto button[type=submit]');
    for (const message of ['Código de 3 a 20 caracteres','Ingrese el nombre','Precio mayor o igual a 0','Seleccione una categoría']) await el('.field-error').filter({hasText:message}).waitFor({state:'visible'});
    check(await el('#codigo:focus[aria-invalid=true]').count() === 1 && !writes.length, 'Validación local');
    await click('#tab-categoria');
    await fill('#categoria-nombre',name);
    let pending;
    await page.route('**/api/guardar_categoria.php',async route => {
      pending = await el('#categoria button[type=submit]').evaluate(b => b.disabled && b.textContent === 'Guardando...');
      await route.continue();
    },{times:1});
    const cat = await post('guardar_categoria',201,() => click('#categoria button[type=submit]'));
    check(pending,'Guardar bloqueado durante el envío');
    await click('#tab-producto');
    await fill('#codigo',token); await fill('#producto-nombre','Producto de prueba');
    await el('#categoria_id').selectOption(String(cat.id));
    await fill('#precio','0.001');
    const unchanged = await snapshot();
    await post('guardar_producto',422,() => click('#producto button[type=submit]'));
    await visible('Precio inválido');
    check(await el('#precio:focus[aria-invalid=true]').count() === 1 && await el('#precio').inputValue() === '0.001' && JSON.stringify(await snapshot()) === JSON.stringify(unchanged), '422 conserva formulario y datos');
    await fill('#precio','.50'); await el('#activo').uncheck();
    const p = await post('guardar_producto',201,() => click('#producto button[type=submit]'));
    await visible(`Producto guardado (id ${p.id})`);
    await el('#filtro').selectOption(String(cat.id));
    await page.waitForFunction(() => !jQuery.active);
    check(await el('#productos tr').count() === 1 && (await row(token).innerText()).includes('0.50'), 'Filtro y decimal normalizado');
    await action(token,'Editar'); await visible('Editar producto');
    check(!(await el('#activo').isChecked()) && await el('#categoria_id').inputValue() === String(cat.id), 'Lectura de producto');
    await click('#producto .cancelar'); await visible('Nuevo producto');
    check(await el('#codigo').inputValue() === '', 'Cancelar restablece');
    await action(token,'Editar'); await visible('Editar producto');
    await fill('#precio','0'); await el('#activo').check();
    await post('actualizar_producto',200,() => click('#producto button[type=submit]'));
    check((await row(token).innerText()).includes('0.00') && await row(token).getByText('Activo',{exact:true}).count() === 1, 'Actualizar precio cero y activo');
    await click('#tab-categoria'); await action(name,'Editar'); await visible('Editar categoría');
    await fill('#categoria-nombre',renamed);
    await post('actualizar_categoria',200,() => click('#categoria button[type=submit]'));
    const used = await snapshot();
    await post('eliminar_categoria',409,() => confirm(renamed,true)); await visible('La categoría tiene productos');
    check(JSON.stringify(await snapshot()) === JSON.stringify(used),'409 conserva ambas listas');
    await click('#tab-producto');
    check((await row(token).innerText()).includes(renamed) && await el('#categoria_id option').allTextContents().then(a => a.includes(renamed)), 'Renombrar actualiza relación');
    const n = writes.length; await confirm(token,false);
    check(writes.length === n && JSON.stringify(await snapshot()) === JSON.stringify(used),'Cancelar eliminación no escribe');
    await post('eliminar_producto',200,() => confirm(token,true)); await visible('No hay productos.');
    await click('#tab-categoria'); await post('eliminar_categoria',200,() => confirm(renamed,true));
    await click('#tab-producto');
    check(await el('#filtro').inputValue() === '' && !((await el('#categoria_id option').allTextContents()).includes(renamed)), 'Eliminar actualiza opciones y filtro');
  } finally {
    for (const [entity, records] of [['producto',(await list('productos')).filter(p => p.codigo === token)], ['categoria',(await list('categorias')).filter(c => [name,renamed].includes(c.nombre))]]) {
      for (const {id} of records) check((await page.request.post(`${base}api/eliminar_${entity}.php`,{form:{id}})).ok(),'Limpieza propia');
    }
    check(JSON.stringify(await snapshot()) === JSON.stringify(before),'Ambas listas restauradas');
  }
  check(await page.evaluate(t => window.catalogTest === t,token) && !errors.length && !external.length,'Mismo documento, sin errores ni recursos externos');
  for (const width of [1440,390]) {
    await page.setViewportSize({width,height:900});
    check(await page.evaluate(w => {
      const sc = document.querySelector('.scroll:not([hidden])'), r = sc.getBoundingClientRect();
      return document.documentElement.scrollWidth <= w && r.right <= w && (w !== 390 || sc.scrollWidth > sc.clientWidth);
    },width),`Tabla contenida a ${width}px`);
  }
  return `${checks} comprobaciones correctas; listas públicas idénticas`;
}
