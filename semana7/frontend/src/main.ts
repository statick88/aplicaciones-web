import { bootstrapApplication } from '@angular/platform-browser';
import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { ReportComponent } from './app/report.component';
@Component({ selector: 'app-root', imports: [ReportComponent], template: `<a class="skip-link" href="#main">Ir al contenido</a><header class="site-header"><img src="/logo-uniandes.png" width="1000" height="353" alt="Universidad UNIANDES — Inspira"><span>APLICACIONES WEB · Semana 7</span></header><main id="main"><app-report /></main><footer>Práctica académica · Datos ficticios · Reporte generado en el navegador</footer>` })
class App {}
bootstrapApplication(App, { providers: [provideHttpClient()] }).catch(console.error);
