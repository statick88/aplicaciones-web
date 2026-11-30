import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';

describe('server-backed route guard', () => {
  beforeEach(() => TestBed.resetTestingModule());

  async function check(restore: ReturnType<typeof vi.fn>) {
    TestBed.configureTestingModule({providers: [
      provideRouter([]), {provide: AuthService, useValue: {restore}}
    ]});
    return firstValueFrom(TestBed.runInInjectionContext(
      () => authGuard({} as never, {} as never)) as Observable<boolean | UrlTree>);
  }

  it('permits a session confirmed by the backend', async () => {
    const restore = vi.fn(() => of({username: 'estudiante'}));
    expect(await check(restore)).toBe(true);
    expect(restore).toHaveBeenCalledOnce();
  });

  it('denies a forged localStorage identity without a backend session', async () => {
    localStorage.setItem('semana6.username', 'administrador');
    const result = await check(vi.fn(() => throwError(() => ({status: 401}))));
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
    localStorage.clear();
  });
});
