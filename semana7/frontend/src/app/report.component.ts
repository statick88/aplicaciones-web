import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Invoice, InvoiceSummary, formatMoney, invoiceNumber } from './invoice';
import { InvoiceService } from './invoice.service';

@Component({
  selector: 'app-report',
  imports: [CommonModule, FormsModule],
  template: `
    <section class="report">
      <p class="eyebrow">SEMANA 7 · JAVASCRIPT</p>
      <h1>Reporte de factura</h1>
      <p class="lead">Consulte la factura del ejercicio y descargue un PDF generado en su navegador.</p>

      <div class="controls">
        <label for="invoice">Factura</label>
        <select id="invoice" [(ngModel)]="selectedId"
          [disabled]="loadingList || loadingReport || downloading" (change)="loadReport()">
          <option [ngValue]="null">Seleccione una factura</option>
          <option *ngFor="let item of invoices" [ngValue]="item.id">
            {{ item.establecimiento }}-{{ item.punto_emision }}-{{ item.secuencial }} · {{ item.total | number:'1.2-2' }}
          </option>
        </select>
        <button type="button" class="secondary" (click)="loadInvoices()"
          [disabled]="loadingList || loadingReport || downloading">Reintentar carga</button>
        <p class="status" aria-live="polite">{{ status }}</p>
      </div>

      <p *ngIf="error" class="error" role="alert">{{ error }}</p>

      <article *ngIf="invoice as report" class="invoice">
        <header>
          <div>
            <h2>Factura {{ number(report) }}</h2>
            <p>Emitida el {{ report.fecha_emision }}</p>
          </div>
          <button type="button" (click)="download()"
            [disabled]="loadingList || loadingReport || downloading" aria-describedby="pdf-help">
            {{ downloading ? 'Generando PDF…' : 'Descargar PDF' }}
          </button>
        </header>
        <p id="pdf-help" class="muted">El PDF contiene texto y tablas; no usa la impresión del navegador.</p>
        <div class="parties">
          <section>
            <h3>Emisor</h3>
            <p>
              <strong>{{ report.empresa.razon_social }}</strong><br>
              RUC: {{ report.empresa.ruc }}<br>
              {{ report.empresa.direccion_matriz || 'Dirección no disponible' }}<br>
              {{ report.empresa.telefono || 'Teléfono no disponible' }} · {{ report.empresa.correo || 'Correo no disponible' }}
            </p>
          </section>
          <section>
            <h3>Cliente</h3>
            <p>
              <strong>{{ report.cliente.razon_social }}</strong><br>
              Identificación: {{ report.cliente.identificacion }}<br>
              {{ report.cliente.direccion || 'Dirección no disponible' }}<br>
              {{ report.cliente.telefono || 'Teléfono no disponible' }} · {{ report.cliente.correo || 'Correo no disponible' }}
            </p>
          </section>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Descripción</th><th>Cantidad</th><th>P. unitario</th>
                <th>Descuento</th><th>IVA</th><th>Subtotal</th><th>Total</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let line of report.detalles">
                <td>{{ line.descripcion }}</td>
                <td>{{ quantity(line.cantidad) }}</td>
                <td>{{ money(line.precio_unitario, report.moneda, 4) }}</td>
                <td>{{ money(line.descuento, report.moneda) }}</td>
                <td>{{ line.porcentaje_iva }}% · {{ money(line.valor_iva, report.moneda) }}</td>
                <td>{{ money(line.subtotal, report.moneda) }}</td>
                <td>{{ money(line.total, report.moneda) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="totals">
          <p>Base IVA 0% <strong>{{ money(report.subtotal_0, report.moneda) }}</strong></p>
          <p>Base gravada <strong>{{ money(report.subtotal_gravado, report.moneda) }}</strong></p>
          <p>Subtotal neto <strong>{{ money(report.subtotal, report.moneda) }}</strong></p>
          <p>Descuento ya incluido <strong>{{ money(report.descuento, report.moneda) }}</strong></p>
          <p>IVA <strong>{{ money(report.iva, report.moneda) }}</strong></p>
          <p>Propina <strong>{{ money(report.propina, report.moneda) }}</strong></p>
          <p>Total <strong>{{ money(report.total, report.moneda) }}</strong></p>
        </div>
        <section>
          <h3>Formas de pago</h3>
          <ul>
            <li *ngFor="let payment of report.pagos">
              {{ payment.descripcion }}: {{ money(payment.valor, report.moneda) }}
            </li>
          </ul>
        </section>
      </article>
    </section>`
})
export class ReportComponent implements OnInit {
  private readonly service = inject(InvoiceService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  invoices: InvoiceSummary[] = [];
  selectedId: number | null = null;
  invoice: Invoice | null = null;
  loadingList = false;
  loadingReport = false;
  downloading = false;
  error = '';
  status = '';

  ngOnInit(): void {
    this.loadInvoices();
  }

  loadInvoices(): void {
    this.loadingList = true;
    this.invoice = null;
    this.selectedId = null;
    this.error = '';
    this.status = 'Cargando facturas…';
    this.service.list().subscribe({
      next: values => {
        this.invoices = values;
        this.loadingList = false;
        this.status = values.length ? 'Seleccione una factura para generar el reporte.' : 'No hay facturas disponibles.';
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.loadingList = false;
        this.invoices = [];
        this.error = 'No se pudo cargar la lista de facturas. Use «Reintentar carga».';
        this.status = '';
        this.changeDetector.markForCheck();
      }
    });
  }

  loadReport(): void {
    this.invoice = null;
    this.error = '';
    if (!this.selectedId) {
      this.status = 'Seleccione una factura para generar el reporte.';
      return;
    }
    this.loadingReport = true;
    this.status = 'Cargando reporte…';
    this.service.get(this.selectedId).subscribe({
      next: report => {
        this.invoice = report;
        this.loadingReport = false;
        this.status = 'Reporte cargado. El PDF está disponible.';
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.loadingReport = false;
        this.error = 'No se pudo cargar una factura válida. No hay un PDF disponible; seleccione otra factura o reintente.';
        this.status = '';
        this.changeDetector.markForCheck();
      }
    });
  }

  money(value: number, currency: string, precision = 2): string {
    return formatMoney(value, currency, precision);
  }

  quantity(value: number): string {
    return new Intl.NumberFormat('es-EC', { maximumFractionDigits: 4 }).format(value);
  }

  number(report: Invoice): string {
    return invoiceNumber(report);
  }

  async download(): Promise<void> {
    if (!this.invoice || this.downloading) return;
    this.downloading = true;
    this.error = '';
    this.changeDetector.markForCheck();
    try {
      const { saveInvoicePdf } = await import('./pdf.service');
      await saveInvoicePdf(this.invoice);
    } catch {
      this.error = 'No se pudo generar el PDF. Cargue nuevamente la factura e intente otra vez.';
    } finally {
      this.downloading = false;
      this.changeDetector.markForCheck();
    }
  }
}
