import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Invoice, InvoiceSummary, isInvoice } from './invoice';

interface ApiResponse<T> { data: T; }

@Injectable({ providedIn: 'root' })
export class InvoiceService {
  constructor(private readonly http: HttpClient) {}

  list(): Observable<InvoiceSummary[]> {
    return this.http.get<ApiResponse<InvoiceSummary[]>>('/api/api.php?tabla=facturas').pipe(
      map(response => {
        if (!Array.isArray(response?.data)) {
          throw new Error('La respuesta de la lista de facturas es inválida.');
        }
        return response.data;
      })
    );
  }

  get(id: number): Observable<Invoice> {
    return this.http.get<ApiResponse<unknown>>(`/api/api.php?tabla=facturas&id=${id}`).pipe(
      map(response => {
        if (!isInvoice(response.data)) throw new Error('La respuesta de la factura está incompleta o es inválida.');
        return response.data;
      })
    );
  }
}
