import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { InvoiceService } from './invoice.service';

describe('InvoiceService', () => {
  const setup = () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { service: TestBed.inject(InvoiceService), http: TestBed.inject(HttpTestingController) };
  };

  afterEach(() => TestBed.resetTestingModule());

  it('retrieves invoice summaries through the read-only endpoint', () => {
    const { service, http } = setup();
    let result: unknown;
    service.list().subscribe(value => result = value);
    const request = http.expectOne('/api/api.php?tabla=facturas');
    expect(request.request.method).toBe('GET');
    request.flush({ data: [{ id: 1, secuencial: '000000001' }] });
    expect(result).toEqual([{ id: 1, secuencial: '000000001' }]);
    http.verify();
  });

  it('rejects malformed invoice payload before it reaches the report', () => {
    const { service, http } = setup();
    let error: unknown;
    service.get(1).subscribe({ error: reason => error = reason });
    http.expectOne('/api/api.php?tabla=facturas&id=1').flush({ data: { id: 1, detalles: [] } });
    expect(error).toBeInstanceOf(Error);
    http.verify();
  });

  it('exposes retrieval failure without a fabricated report', () => {
    const { service, http } = setup();
    let failed = false;
    service.get(99).subscribe({ error: () => failed = true });
    const request = http.expectOne('/api/api.php?tabla=facturas&id=99');
    request.flush({ error: 'Factura no encontrada' }, { status: 404, statusText: 'Not found' });
    expect(failed).toBe(true);
    http.verify();
  });
});
