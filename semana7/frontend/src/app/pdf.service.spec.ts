import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildInvoicePdf, loadInstitutionalLogo } from './pdf.service';
import { invoiceFixture } from './invoice.fixture';

// Valid RGB PNG with matching CRC/zlib data; only the codec fixture, not the shipped logo.
const testLogo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGMQ0IsEAADpAJhinfXPAAAAAElFTkSuQmCC';

describe('invoice PDF', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads an institutional image larger than the JavaScript argument limit', async () => {
    const imageBytes = new Uint8Array(200_000);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => imageBytes.buffer
    }));

    const dataUrl = await loadInstitutionalLogo();
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(atob(dataUrl.split(',')[1]).length).toBe(imageBytes.length);
  });
  it('includes institutional image, contacts and authoritative totals as selectable content', () => {
    const output = buildInvoicePdf(invoiceFixture, testLogo).output();

    expect(output).toContain('/Subtype /Image');
    expect(output).toContain('Av. Cevallos y Mera');
    expect(output).toContain('Descuento ya incluido');
    expect(output).toContain('Propina');
    expect(output).toContain('Base gravada');
    expect(output).toMatch(/13(?:[.,]00)?%/);
  });

  it('puts a long report summary after the payment table without overlap', () => {
    const longInvoice = {
      ...invoiceFixture,
      detalles: Array.from({ length: 70 }, (_, index) => ({
        ...invoiceFixture.detalles[0],
        descripcion: `Artículo de prueba largo ${index + 1}`
      }))
    };
    const pdf = buildInvoicePdf(longInvoice, testLogo);
    const output = pdf.output();

    expect(pdf.getNumberOfPages()).toBeGreaterThan(1);
    expect(output.lastIndexOf('TOTAL')).toBeGreaterThan(output.lastIndexOf('Otros con utilizaci'));
  });
});
