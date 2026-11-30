import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';

describe('AuthService login contract', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('obtains CSRF protection, logs in, refreshes token and stores only the display name', () => {
    const session = {username: 'estudiante', expiresAt: '2030-01-01T00:00:00Z'};
    let result;
    auth.login('estudiante', 'Aprende-Web-6!').subscribe(value => result = value);
    const csrf = http.expectOne('/api/auth/csrf');
    expect(csrf.request.method).toBe('GET');
    csrf.flush({token: 'anonymous-token'});
    const login = http.expectOne('/api/auth/login');
    expect(login.request.method).toBe('POST');
    expect(login.request.body).toEqual({username: 'estudiante', password: 'Aprende-Web-6!'});
    login.flush(session);
    http.expectOne('/api/auth/csrf').flush({token: 'authenticated-token'});
    expect(result).toEqual(session);
    expect(auth.username()).toBe('estudiante');
    expect(localStorage.getItem('semana6.username')).toBe('estudiante');
    expect(localStorage.length).toBe(1);
    expect(auth.loading()).toBe(false);
  });

  it('never trusts a stored display name as proof of a session', () => {
    localStorage.setItem('semana6.username', 'administrador');
    expect(auth.username()).toBeNull();
    auth.restore().subscribe({error: () => {}});
    http.expectOne('/api/auth/session').flush({}, {status: 401, statusText: 'Unauthorized'});
    expect(auth.username()).toBeNull();
    expect(localStorage.getItem('semana6.username')).toBeNull();
  });

  it('restores the server identity instead of the spoofed local name', () => {
    localStorage.setItem('semana6.username', 'administrador');
    auth.restore().subscribe();
    http.expectOne('/api/auth/session').flush({username: 'estudiante', expiresAt: '2030-01-01'});
    expect(auth.username()).toBe('estudiante');
    expect(localStorage.getItem('semana6.username')).toBe('estudiante');
  });

  it('rejects invalid credentials without storing an identity and permits retry', () => {
    auth.login('estudiante', 'incorrecta').subscribe({error: () => {}});
    http.expectOne('/api/auth/csrf').flush({token: 'anonymous'});
    http.expectOne('/api/auth/login').flush(
      {message: 'Usuario o contraseña incorrectos.'}, {status: 401, statusText: 'Unauthorized'});
    expect(auth.username()).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(auth.loading()).toBe(false);
    expect(auth.error()).toBe('Usuario o contraseña incorrectos.');
  });

  it('clears the display name only after successful server logout', () => {
    auth.username.set('estudiante');
    localStorage.setItem('semana6.username', 'estudiante');
    auth.logout().subscribe();
    http.expectOne('/api/auth/csrf').flush({token: 'authenticated'});
    expect(localStorage.getItem('semana6.username')).toBe('estudiante');
    http.expectOne('/api/auth/logout').flush({message: 'Sesión cerrada.'});
    expect(auth.username()).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(auth.loading()).toBe(false);
  });

  it('retains the session and offers retry if logout fails', () => {
    auth.username.set('estudiante');
    localStorage.setItem('semana6.username', 'estudiante');
    auth.logout().subscribe({error: () => {}});
    http.expectOne('/api/auth/csrf').flush({token: 'authenticated'});
    http.expectOne('/api/auth/logout').flush({}, {status: 500, statusText: 'Failure'});
    expect(auth.username()).toBe('estudiante');
    expect(localStorage.getItem('semana6.username')).toBe('estudiante');
    expect(auth.error()).toContain('No se pudo');
    expect(auth.loading()).toBe(false);
  });

  it('shows a retry message for rate limiting', () => {
    auth.login('estudiante', 'incorrecta').subscribe({error: () => {}});
    http.expectOne('/api/auth/csrf').flush({token: 'anonymous'});
    http.expectOne('/api/auth/login').flush({}, {status: 429, statusText: 'Too Many Requests'});
    expect(auth.error()).toContain('Demasiados intentos');
    expect(auth.loading()).toBe(false);
  });
});
