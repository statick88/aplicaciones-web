export interface Party {
  ruc?: string;
  identificacion?: string;
  razon_social: string;
  direccion_matriz?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  correo?: string | null;
}

export interface InvoiceLine {
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  descuento: number;
  porcentaje_iva: number;
  subtotal: number;
  valor_iva: number;
  total: number;
}

export interface Payment {
  codigo_forma_pago: string;
  descripcion: string;
  valor: number;
  plazo: number;
  unidad_tiempo: string;
}

export interface Invoice {
  id: number;
  establecimiento: string;
  punto_emision: string;
  secuencial: string;
  fecha_emision: string;
  moneda: string;
  subtotal_0: number;
  subtotal_gravado: number;
  subtotal: number;
  iva: number;
  descuento: number;
  propina: number;
  total: number;
  empresa: Party;
  cliente: Party;
  detalles: InvoiceLine[];
  pagos: Payment[];
}

export interface InvoiceSummary {
  id: number;
  establecimiento: string;
  punto_emision: string;
  secuencial: string;
  fecha_emision: string;
  total: number;
  moneda: string;
}

export const invoiceNumber = (invoice: Pick<Invoice, 'establecimiento' | 'punto_emision' | 'secuencial'>): string =>
  `${invoice.establecimiento}-${invoice.punto_emision}-${invoice.secuencial}`;

export function formatMoney(value: number, currency: string, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return 'No disponible';
  const code = currency === 'DOLAR' ? 'USD' : currency;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: code,
    currencyDisplay: 'code',
    minimumFractionDigits: 2,
    maximumFractionDigits
  }).format(value);
}

export function displayNumber(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return 'No disponible';
  return new Intl.NumberFormat('es-EC', {
    minimumFractionDigits: 0, maximumFractionDigits
  }).format(value);
}

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

export function isInvoice(value: unknown): value is Invoice {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Invoice>;
  const totals = [candidate.subtotal_0, candidate.subtotal_gravado, candidate.subtotal, candidate.iva, candidate.descuento, candidate.propina, candidate.total];
  const partyIsValid = (party: Party | undefined): boolean => Boolean(party && text(party.razon_social));
  const lineIsValid = (line: InvoiceLine): boolean => text(line.descripcion) && [line.cantidad, line.precio_unitario, line.descuento, line.porcentaje_iva, line.subtotal, line.valor_iva, line.total].every(finite);
  return finite(candidate.id) && text(candidate.establecimiento) && text(candidate.punto_emision) && text(candidate.secuencial) && text(candidate.fecha_emision) && text(candidate.moneda) && totals.every(finite) && partyIsValid(candidate.empresa) && partyIsValid(candidate.cliente) && Array.isArray(candidate.detalles) && candidate.detalles.length > 0 && candidate.detalles.every(lineIsValid) && Array.isArray(candidate.pagos);
}
