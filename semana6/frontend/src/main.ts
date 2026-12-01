import { bootstrapApplication } from '@angular/platform-browser';
import { Component } from '@angular/core';
import { provideRouter, RouterOutlet } from '@angular/router';
import { provideHttpClient, withInterceptors, withXsrfConfiguration } from '@angular/common/http';
import { routes } from './app/app.routes';
import { sessionInterceptor } from './app/interceptors/session.interceptor';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <a class="skip-link" href="#main">Ir al contenido</a>
    <header class="site-header">
      <a class="brand" href="/login" aria-label="UNIANDES, inicio">
        <img class="brand-logo" src="/logo-uniandes.png" width="1000" height="353"
          alt="Universidad UNIANDES — Inspira">
        <span class="brand-subtitle">APLICACIONES WEB</span>
      </a>
      <span class="course-label">Angular + .NET · Semana 6</span>
    </header>
    <main id="main"><router-outlet /></main>
    <footer>Práctica académica · Autenticación, sesiones y cookies</footer>
  `
})
class App {}
bootstrapApplication(App, {
  providers: [
    provideRouter(routes),
    provideHttpClient(
      withXsrfConfiguration({cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN'}),
      withInterceptors([sessionInterceptor])
    )
  ]
}).catch(console.error);
