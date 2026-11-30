async page => {
  const base = 'http://localhost:8087';
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const checks = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.context().clearCookies();
  await page.setViewportSize({width: 1366, height: 1000});
  await page.goto(base + '/login');
  await page.evaluate(() => localStorage.clear());
  await page.getByRole('heading', {name: 'Iniciar sesión'}).waitFor();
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
  return {passed: checks.length, checks, runtimeErrors: errors};
}
