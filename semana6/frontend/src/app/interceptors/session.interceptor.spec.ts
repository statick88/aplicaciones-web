import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { sessionInterceptor } from './session.interceptor';

describe('session interceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    TestBed.configureTestingModule({providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([sessionInterceptor])),
      provideHttpClientTesting()
    ]});
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });
  afterEach(() => http.verify());

  it('sends credentials to the same-origin API, not unrelated origins', () => {
    client.get('/api/private').subscribe();
    const api = http.expectOne('/api/private');
    expect(api.request.withCredentials).toBe(true);
    api.flush({});
    client.get('https://example.invalid/resource').subscribe();
    const external = http.expectOne('https://example.invalid/resource');
    expect(external.request.withCredentials).toBe(false);
    external.flush({});
  });

  it('clears expired identity and redirects after a protected API 401', () => {
    localStorage.setItem('semana6.username', 'estudiante');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    client.get('/api/private').subscribe({error: () => {}});
    http.expectOne('/api/private').flush({}, {status: 401, statusText: 'Unauthorized'});
    expect(localStorage.getItem('semana6.username')).toBeNull();
    expect(TestBed.inject(AuthService).username()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], {queryParams: {expired: '1'}});
  });
});
