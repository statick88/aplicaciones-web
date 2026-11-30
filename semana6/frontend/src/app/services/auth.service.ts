import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, map, switchMap, tap, throwError } from 'rxjs';

export interface UserSession { username: string; expiresAt: string; }

@Injectable({providedIn: 'root'})
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly username = signal<string | null>(null);
  readonly expiresAt = signal<string | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');

  login(username: string, password: string) {
    this.loading.set(true);
    this.error.set('');
    return this.csrf().pipe(
      switchMap(() => this.http.post<UserSession>('/api/auth/login', {username, password})),
      tap(session => this.remember(session)),
      switchMap(session => this.csrf().pipe(map(() => session))),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) this.clearSession();
        this.error.set(this.messageFor(error));
        return throwError(() => error);
      }),
      finalize(() => this.loading.set(false))
    );
  }

  restore() {
    return this.http.get<UserSession>('/api/auth/session').pipe(
      tap(session => this.remember(session)),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) this.clearSession();
        else this.error.set(this.messageFor(error));
        return throwError(() => error);
      })
    );
  }

  logout() {
    this.loading.set(true);
    this.error.set('');
    return this.csrf().pipe(
      switchMap(() => this.http.post('/api/auth/logout', {})),
      tap(() => this.clearSession()),
      map(() => undefined),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) this.clearSession();
        this.error.set(this.messageFor(error));
        return throwError(() => error);
      }),
      finalize(() => this.loading.set(false))
    );
  }

  clearSession() {
    this.username.set(null);
    this.expiresAt.set(null);
    localStorage.removeItem('semana6.username');
  }

  private csrf() {
    return this.http.get<{token: string}>('/api/auth/csrf');
  }

  private remember(session: UserSession) {
    this.username.set(session.username);
    this.expiresAt.set(session.expiresAt);
    localStorage.setItem('semana6.username', session.username);
  }

  private messageFor(error: HttpErrorResponse): string {
    switch (error.status) {
      case 400: return 'Revisá los datos del formulario.';
      case 401: return 'Usuario o contraseña incorrectos.';
      case 403: return 'No se pudo validar la solicitud. Volvé a intentar.';
      case 429: return 'Demasiados intentos. Esperá un minuto antes de volver a intentar.';
      default: return 'No se pudo contactar al servidor. Tus cambios no se confirmaron; volvé a intentar.';
    }
  }
}
