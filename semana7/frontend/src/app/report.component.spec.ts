import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReportComponent } from './report.component';

// Deliberately do not call detectChanges after HTTP callbacks: the real
// zoneless application must schedule its own async rendering.
describe('asynchronous report rendering', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ReportComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('renders the asynchronously loaded invoice list', async () => {
    const fixture = TestBed.createComponent(ReportComponent);
    fixture.detectChanges();
    http.expectOne('/api/api.php?tabla=facturas').flush({data: [{
      id: 1, establecimiento: '001', punto_emision: '001', secuencial: '000000001',
      fecha_emision: '2026-01-02', total: 796.65, moneda: 'DOLAR'
    }]});
    await fixture.whenStable();
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#invoice');
    expect(select.options.length).toBe(2);
    expect(select.disabled).toBe(false);
  });

  it('rejects a malformed list without remaining in the loading state', async () => {
    const fixture = TestBed.createComponent(ReportComponent);
    fixture.detectChanges();
    http.expectOne('/api/api.php?tabla=facturas').flush({data: {}});
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[role=alert]')?.textContent).toContain('No se pudo cargar la lista');
    expect(host.querySelector('.status')?.textContent).not.toContain('Cargando facturas');
    expect(host.querySelector<HTMLButtonElement>('button')?.disabled).toBe(false);
  });

  it('renders the HTTP error and enables retry without manual detection', async () => {
    const fixture = TestBed.createComponent(ReportComponent);
    fixture.detectChanges();
    http.expectOne('/api/api.php?tabla=facturas').flush(
      {error: 'Datos no disponibles'}, {status: 503, statusText: 'Unavailable'}
    );
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[role=alert]')?.textContent).toContain('No se pudo cargar la lista');
    expect(host.querySelector<HTMLButtonElement>('button')?.disabled).toBe(false);
  });
});
