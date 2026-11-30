import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  template: `
    <section class="login-layout" aria-labelledby="login-title">
      <div class="intro">
        <p class="eyebrow">APLICACIONES WEB · SEMANA 06</p>
        <h1 id="login-title">Tu sesión,<br>validada de verdad.</h1>
        <p>Angular muestra la interfaz. .NET comprueba quién puede acceder.</p>
        <ul class="features">
          <li>Sesión protegida con cookie HttpOnly</li>
          <li>Validación del lado del servidor</li>
          <li>Nombre de usuario en localStorage</li>
        </ul>
        <p class="academic">UNIANDES · Ingeniería de Software</p>
      </div>
      <div class="form-card">
        <p class="eyebrow">ACCESO AL PANEL</p>
        <h2>Iniciar sesión</h2>
        <p class="muted">Ingresá con la cuenta de demostración.</p>
        @if (expired) {
          <p class="notice" role="status">La sesión terminó o no está disponible. Iniciá sesión nuevamente.</p>
        }
        @if (auth.error()) {
          <p class="error" role="alert">{{ auth.error() }}</p>
        }
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate [attr.aria-busy]="auth.loading()">
          <label for="username">Usuario</label>
          <input id="username" autocomplete="username" formControlName="username"
            maxlength="80" required aria-describedby="username-help"
            [attr.aria-invalid]="form.controls.username.touched && form.controls.username.invalid">
          <small id="username-help">
            @if (form.controls.username.touched && form.controls.username.invalid) {
              Ingresá un usuario de hasta 80 caracteres.
            } @else { El usuario distingue mayúsculas y minúsculas. }
          </small>
          <label for="password">Contraseña</label>
          <input id="password" type="password" autocomplete="current-password"
            formControlName="password" maxlength="128" required aria-describedby="password-help"
            [attr.aria-invalid]="form.controls.password.touched && form.controls.password.invalid">
          <small id="password-help">
            @if (form.controls.password.touched && form.controls.password.invalid) {
              Ingresá una contraseña de hasta 128 caracteres.
            } @else { No se guarda en el navegador. }
          </small>
          <button class="primary" type="submit" [disabled]="form.invalid || auth.loading()">
            {{ auth.loading() ? 'Validando…' : 'Ingresar al panel' }}
          </button>
        </form>
        <aside class="demo" aria-label="Cuenta de demostración">
          <strong>Cuenta ficticia · uso académico</strong>
          <p>Usuario: <code>estudiante</code><br>Contraseña: <code>Aprende-Web-6!</code></p>
          <small>No uses credenciales personales en esta demostración.</small>
        </aside>
      </div>
    </section>
  `
})
export class LoginComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly expired = inject(ActivatedRoute).snapshot.queryParamMap.has('expired');
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)]],
    password: ['', [Validators.required, Validators.maxLength(128)]]
  });

  submit() {
    if (this.form.invalid || this.auth.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    const {username, password} = this.form.getRawValue();
    this.auth.login(username.trim(), password).subscribe({
      next: () => {
        this.form.controls.password.reset();
        void this.router.navigateByUrl('/panel');
      },
      error: () => {}
    });
  }
}
