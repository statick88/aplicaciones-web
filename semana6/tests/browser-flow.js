async page => {
  const base = 'http://localhost:8087';
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const checks = [];
  const errors = [];
  const cspErrors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && message.text().includes('Content Security Policy')) {
      cspErrors.push(message.text());
    }
  });
  const checkBrandImage = async () => {
    const logo = page.getByRole('img', {name: 'Universidad UNIANDES — Inspira', exact: true});
    assert(await logo.count() === 1, 'Official UNIANDES logo is missing');
    await logo.evaluate(image => image.decode());
    const image = await logo.evaluate(element => ({
      source: element.getAttribute('src'),
      naturalWidth: element.naturalWidth,
      naturalHeight: element.naturalHeight,
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height
    }));
    assert(image.source === '/logo-uniandes.png' && image.naturalWidth > 0 && image.width > 0,
      'Official logo was not loaded: ' + JSON.stringify(image));
    assert(Math.abs(image.width / image.height - image.naturalWidth / image.naturalHeight) < 0.01,
      'Official logo proportions were distorted');
    assert(await page.locator('.brand-mark').count() === 0, 'Improvised U mark still visible');
  };
  const appliedStyles = () => page.evaluate(() => ({
    header: getComputedStyle(document.querySelector('.site-header')).display,
    form: getComputedStyle(document.querySelector('form')).display,
    layout: getComputedStyle(document.querySelector('.login-layout')).display,
    columns: getComputedStyle(document.querySelector('.login-layout')).gridTemplateColumns.split(' ').length,
    stylesheets: [...document.querySelectorAll('link[rel="stylesheet"]')].map(link => ({
      media: link.media,
      inlineHandler: link.hasAttribute('onload')
    }))
  }));
  await page.context().clearCookies();
  await page.setViewportSize({width: 1366, height: 1000});
  const response = await page.goto(base + '/login');
  const csp = response.headers()['content-security-policy'] || '';
  const scriptPolicy = csp.split(';').find(rule => rule.trim().startsWith('script-src ')) || '';
  assert(scriptPolicy.includes("'self'") && !scriptPolicy.includes("'unsafe-inline'"), 'Script CSP was weakened');
  await page.evaluate(() => localStorage.clear());
  await page.getByRole('heading', {name: 'Iniciar sesión'}).waitFor();
  const desktop = await appliedStyles();
  assert(desktop.header === 'flex' && desktop.form === 'grid' && desktop.layout === 'grid',
    'CSS not applied on desktop: ' + JSON.stringify(desktop));
  assert(desktop.columns === 2, 'Desktop login must have two columns');
  assert(desktop.stylesheets.length > 0 && desktop.stylesheets.every(link => link.media !== 'print' && !link.inlineHandler),
    'Stylesheet loading depends on a CSP-blocked inline handler');
  checks.push('CSS aplicado en escritorio bajo CSP sin scripts inline');
  await checkBrandImage();
  checks.push('Logo UNIANDES real, accesible y sin deformación en escritorio');
  assert(await page.getByRole('button', {name: 'Ingresar al panel'}).isDisabled(), 'Empty form allowed submit');
  await page.screenshot({path: 'docs/login.png', fullPage: true});
  checks.push('Formulario inicial accesible y submit deshabilitado');

  await page.getByLabel('Usuario', {exact: true}).fill('estudiante');
  await page.getByLabel('Contraseña', {exact: true}).fill('incorrecta');
  await page.getByRole('button', {name: 'Ingresar al panel'}).click();
  await page.getByRole('alert').filter({hasText: 'Usuario o contraseña incorrectos.'}).waitFor();
  assert(await page.evaluate(() => localStorage.getItem('semana6.username')) === null, 'Invalid credentials stored user');
  checks.push('Credenciales inválidas rechazadas sin persistir identidad');

  await page.getByLabel('Contraseña', {exact: true}).fill('Aprende-Web-6!');
  await page.getByRole('button', {name: 'Ingresar al panel'}).click();
  await page.waitForURL('**/panel');
  await page.getByText('Acceso autorizado por el backend .NET.', {exact: true}).waitFor();
  assert(await page.evaluate(() => localStorage.getItem('semana6.username')) === 'estudiante', 'Username not persisted');
  const sessionCookie = (await page.context().cookies()).find(c => c.name === 'Semana6.Session');
  assert(sessionCookie?.httpOnly === true && sessionCookie.sameSite === 'Lax', 'Unsafe auth cookie');
  assert(!await page.evaluate(() => document.cookie.includes('Semana6.Session')), 'Auth cookie visible to script');
  await page.screenshot({path: 'docs/panel.png', fullPage: true});
  checks.push('Login real, localStorage mínimo y cookie HttpOnly/SameSite');

  await page.reload();
  await page.getByText('Acceso autorizado por el backend .NET.', {exact: true}).waitFor();
  checks.push('Recarga restaura sesión desde el backend');
  const deniedLogout = await page.request.post(base + '/api/auth/logout', {data: {}});
  assert(deniedLogout.status() === 403, 'Missing CSRF accepted');
  await deniedLogout.dispose();
  checks.push('Logout sin CSRF rechazado con 403');

  await page.route('**/api/auth/logout', route => route.fulfill({
    status: 500, contentType: 'application/json', body: '{}'
  }));
  await page.getByRole('button', {name: 'Cerrar sesión', exact: true}).click();
  await page.getByRole('alert').filter({hasText: 'No se pudo'}).waitFor();
  assert(await page.evaluate(() => localStorage.getItem('semana6.username')) === 'estudiante', 'Failed logout hid live session');
  await page.unroute('**/api/auth/logout');
  await page.getByRole('button', {name: 'Cerrar sesión', exact: true}).click();
  await page.waitForURL('**/login');
  assert(await page.evaluate(() => localStorage.getItem('semana6.username')) === null, 'Logout left username');
  assert(!(await page.context().cookies()).some(c => c.name === 'Semana6.Session' || c.name === 'Semana6.Username'), 'Logout left auth cookies');
  checks.push('Logout fallido conserva estado; reintento revoca y limpia cookies/nombre');

  await page.evaluate(() => localStorage.setItem('semana6.username', 'administrador'));
  await page.goto(base + '/panel');
  await page.waitForURL('**/login*');
  await page.getByRole('heading', {name: 'Iniciar sesión'}).waitFor();
  assert(await page.evaluate(() => localStorage.getItem('semana6.username')) === null, 'Forged username not cleared');
  checks.push('Nombre falsificado en localStorage no autoriza /panel');

  await page.setViewportSize({width: 390, height: 844});
  const mobile = await appliedStyles();
  assert(mobile.header === 'flex' && mobile.form === 'grid' && mobile.layout === 'grid' && mobile.columns === 1,
    'CSS not applied on mobile: ' + JSON.stringify(mobile));
  checks.push('CSS aplicado en móvil con una columna');
  await checkBrandImage();
  checks.push('Logo UNIANDES real y proporcionado en móvil');
  await page.screenshot({path: 'docs/login-mobile.png', fullPage: true});
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Mobile horizontal overflow');
  await page.getByLabel('Usuario', {exact: true}).fill('estudiante');
  await page.getByLabel('Contraseña', {exact: true}).fill('Aprende-Web-6!');
  await page.getByRole('button', {name: 'Ingresar al panel'}).click();
  await page.waitForURL('**/panel');
  await page.getByText('Acceso autorizado por el backend .NET.', {exact: true}).waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Mobile panel overflow');
  await page.getByRole('button', {name: 'Cerrar sesión', exact: true}).click();
  await page.waitForURL('**/login');
  checks.push('Flujo móvil a 390 px sin desbordamiento horizontal');
  assert(errors.length === 0, 'Browser runtime errors: ' + errors.join('; '));
  assert(cspErrors.length === 0, 'CSP violations: ' + cspErrors.join('; '));
  return {passed: checks.length, checks, runtimeErrors: errors, cspErrors};
}
