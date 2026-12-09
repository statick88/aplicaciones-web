import { describe, expect, it } from 'vitest';
import { displayNumber, formatMoney, invoiceNumber } from './invoice';
import { invoiceFixture } from './invoice.fixture';

describe('invoice formatting', () => {
  it('preserves CHAR zeroes and formats authoritative totals', () => {
    expect(invoiceNumber(invoiceFixture)).toBe('001-001-000000001');
    expect(formatMoney(invoiceFixture.total, invoiceFixture.moneda)).toBe('USD 799.65');
  });

  it('keeps up to four quantity decimals without inventing a zero', () => {
    expect(displayNumber(0.1234, 4)).toBe('0,1234');
    expect(displayNumber(Number.NaN, 4)).toBe('No disponible');
  });
});
