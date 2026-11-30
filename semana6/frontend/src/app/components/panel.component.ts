import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-panel',
  imports: [DatePipe],
  template: `
    <section class="panel" aria-labelledby="panel-title">
      <p class="eyebrow">ÁREA PROTEGIDA · SEMANA 06</p>
      <h1 id="panel-title">Hola, {{ auth.username() }}.</h1>
      <p class="lead">Tu sesión fue validada por el backend .NET.</p>
      <div class="session-details">
        <h2>Una identidad, dos responsabilidades</h2>
        <dl>
          <dt>Usuario confirmado</dt><dd>{{ auth.username() }}</dd>
          <dt>Vencimiento de la sesión</dt><dd>{{ auth.expiresAt() | date:'dd/MM/yyyy HH:mm:ss' }}</dd>
          <dt>localStorage</dt><dd>Solo el nombre; no concede acceso.</dd>
          <dt>Cookie de sesión</dt><dd>HttpOnly · SameSite=Lax</dd>
        </dl>
      </div>
      <div class="resource" aria-live="polite">
        <h2>Comprobación del recurso protegido</h2>
        <p>{{ resource() }}</p>
        <button type="button" (click)="check()" [disabled]="checking()">Verificar sesión</button>
      </div>
      @if (auth.error()) { <p class="error" role="alert">{{ auth.error() }}</p> }
      <button type="button" class="primary" (click)="logout()" [disabled]="auth.loading()">
        {{ auth.loading() ? 'Cerrando sesión…' : 'Cerrar sesión' }}
      </button>
      <p class="muted">Al salir se revoca la sesión del servidor y se limpia el nombre del navegador.</p>
    </section>
  `
})
export class PanelComponent {
  readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly checking = signal(false);
  readonly resource = signal('Consultando el backend…');

  constructor() { this.check(); }

  check() {
    this.checking.set(true);
    this.http.get<{message: string}>('/api/private').pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: result => {
        this.resource.set(result.message);
        this.checking.set(false);
      },
      error: () => {
        this.resource.set('No se pudo verificar la sesión. Podés volver a intentar.');
        this.checking.set(false);
      }
    });
  }

  logout() {
    this.auth.logout().subscribe({
      next: () => { void this.router.navigateByUrl('/login'); },
      error: () => {}
    });
  }
}
