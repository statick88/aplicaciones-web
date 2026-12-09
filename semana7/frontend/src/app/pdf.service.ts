import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Invoice, displayNumber, formatMoney, invoiceNumber } from './invoice';

const HEADER_HEIGHT = 42;
const FOOTER_Y = 290;

function addHeader(pdf: jsPDF, invoice: Invoice, logoDataUrl: string): void {
  const image = pdf.getImageProperties(logoDataUrl);
  const scale = Math.min(42 / image.width, 15 / image.height);
  pdf.setFillColor(16, 46, 89);
  pdf.roundedRect(12, 8, 46, 19, 1, 1, 'F');
  pdf.addImage(logoDataUrl, 'PNG', 14, 10, image.width * scale, image.height * scale);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('REPORTE DE FACTURA', 196, 16, { align: 'right' });
  pdf.setFontSize(9);
  pdf.text(`Número: ${invoiceNumber(invoice)}`, 196, 23, { align: 'right' });
  pdf.text(`Fecha de emisión: ${invoice.fecha_emision}`, 196, 29, { align: 'right' });
  pdf.setDrawColor(16, 46, 89);
  pdf.line(14, 34, 196, 34);
}

function addFooter(pdf: jsPDF, invoice: Invoice): void {
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.text(
      `Reporte académico · ${invoiceNumber(invoice)} · Página ${page} de ${pages}`,
      14,
      FOOTER_Y
    );
  }
}

export async function loadInstitutionalLogo(): Promise<string> {
  const response = await fetch('/logo-uniandes.png');
  if (!response.ok) throw new Error('No se pudo cargar el logotipo institucional.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Avoid spreading the real 198 KB PNG into a function's argument list.
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:image/png;base64,${btoa(binary)}`;
}

export function buildInvoicePdf(invoice: Invoice, logoDataUrl: string): jsPDF {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: false });
  const drawnHeaders = new Set<number>();
  const drawHeader = (): void => {
    const page = pdf.getNumberOfPages();
    if (!drawnHeaders.has(page)) {
      addHeader(pdf, invoice, logoDataUrl);
      drawnHeaders.add(page);
    }
  };
  drawHeader();
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);

  const issuer = [
    `Emisor: ${invoice.empresa.razon_social}`,
    `RUC: ${invoice.empresa.ruc ?? 'No disponible'}`,
    `Dirección: ${invoice.empresa.direccion_matriz ?? 'No disponible'}`,
    `Contacto: ${invoice.empresa.telefono ?? 'No disponible'} · ${invoice.empresa.correo ?? 'No disponible'}`
  ];
  const customer = [
    `Cliente: ${invoice.cliente.razon_social}`,
    `Identificación: ${invoice.cliente.identificacion ?? 'No disponible'}`,
    `Dirección: ${invoice.cliente.direccion ?? 'No disponible'}`,
    `Contacto: ${invoice.cliente.telefono ?? 'No disponible'} · ${invoice.cliente.correo ?? 'No disponible'}`
  ];
  const issuerLines: string[] = issuer.flatMap(text => pdf.splitTextToSize(text, 86));
  const customerLines: string[] = customer.flatMap(text => pdf.splitTextToSize(text, 86));
  pdf.text(issuerLines, 14, HEADER_HEIGHT, { lineHeightFactor: 1.3 });
  pdf.text(customerLines, 108, HEADER_HEIGHT, { lineHeightFactor: 1.3 });
  const detailStart = Math.max(
    67,
    HEADER_HEIGHT + Math.max(issuerLines.length, customerLines.length) * 4.2 + 5
  );

  autoTable(pdf, {
    startY: detailStart,
    head: [['Descripción', 'Cant.', 'P. unit.', 'Desc.', 'IVA', 'Subtotal', 'Total']],
    body: invoice.detalles.map(line => [
      line.descripcion,
      displayNumber(line.cantidad, 4),
      formatMoney(line.precio_unitario, invoice.moneda, 4),
      formatMoney(line.descuento, invoice.moneda),
      `${displayNumber(line.porcentaje_iva)}% / ${formatMoney(line.valor_iva, invoice.moneda)}`,
      formatMoney(line.subtotal, invoice.moneda),
      formatMoney(line.total, invoice.moneda)
    ]),
    styles: { font: 'helvetica', fontSize: 7, overflow: 'linebreak' },
    headStyles: { fillColor: [16, 46, 89] },
    columnStyles: { 0: { cellWidth: 37 }, 4: { cellWidth: 25 } },
    margin: { top: 40, bottom: 22, left: 14, right: 14 },
    didDrawPage: drawHeader
  });

  const lineTable = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable;
  autoTable(pdf, {
    startY: lineTable.finalY + 7,
    head: [['Forma de pago', 'Valor', 'Plazo']],
    body: invoice.pagos.map(payment => [
      payment.descripcion,
      formatMoney(payment.valor, invoice.moneda),
      `${payment.plazo} ${payment.unidad_tiempo}`
    ]),
    styles: { font: 'helvetica', fontSize: 8, overflow: 'linebreak' },
    headStyles: { fillColor: [16, 46, 89] },
    margin: { top: 40, bottom: 48, left: 14, right: 14 },
    didDrawPage: drawHeader
  });

  const paymentTable = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable;
  autoTable(pdf, {
    startY: paymentTable.finalY + 7,
    theme: 'plain',
    body: [
      ['Base IVA 0%', formatMoney(invoice.subtotal_0, invoice.moneda)],
      ['Base gravada', formatMoney(invoice.subtotal_gravado, invoice.moneda)],
      ['Subtotal neto', formatMoney(invoice.subtotal, invoice.moneda)],
      ['Descuento ya incluido en el subtotal neto', formatMoney(invoice.descuento, invoice.moneda)],
      ['IVA', formatMoney(invoice.iva, invoice.moneda)],
      ['Propina', formatMoney(invoice.propina, invoice.moneda)],
      ['TOTAL', formatMoney(invoice.total, invoice.moneda)]
    ],
    styles: { font: 'helvetica', fontSize: 9 },
    columnStyles: {
      0: { cellWidth: 127, halign: 'right', fontStyle: 'bold' },
      1: { cellWidth: 55, halign: 'right' }
    },
    margin: { top: 40, bottom: 22, left: 14, right: 14 },
    didDrawPage: drawHeader
  });
  addFooter(pdf, invoice);
  return pdf;
}

export async function saveInvoicePdf(invoice: Invoice): Promise<void> {
  const logoDataUrl = await loadInstitutionalLogo();
  buildInvoicePdf(invoice, logoDataUrl).save(`factura-${invoiceNumber(invoice)}.pdf`);
}
