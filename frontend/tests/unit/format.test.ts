import { describe, expect, it } from 'vitest';
import {
  formatLocalDateTime,
  formatRupeesFromPaise,
  localDateToUtcRangeBoundary,
  rupeesInputToPaise,
} from '../../src/utils/format';

describe('format utilities', () => {
  it('formats paise into rupees with INR symbol', () => {
    expect(formatRupeesFromPaise(0)).toBe('₹0.00');
    expect(formatRupeesFromPaise(150000)).toBe('₹1,500.00');
    expect(formatRupeesFromPaise(9950)).toBe('₹99.50');
  });

  it('converts rupee text inputs into integer paise at API boundary', () => {
    expect(rupeesInputToPaise('')).toBeUndefined();
    expect(rupeesInputToPaise('  ')).toBeUndefined();
    expect(rupeesInputToPaise('150')).toBe(15000);
    expect(rupeesInputToPaise('99.50')).toBe(9950);
    expect(rupeesInputToPaise('-10')).toBeUndefined();
    expect(rupeesInputToPaise('abc')).toBeUndefined();
  });

  it('formats UTC ISO timestamp in local readable form', () => {
    const formatted = formatLocalDateTime('2027-03-15T10:00:00.000Z');
    expect(formatted).toContain('2027');
    expect(formatted.length).toBeGreaterThan(8);
    expect(formatLocalDateTime('invalid-date')).toBe('invalid-date');
  });

  it('converts local YYYY-MM-DD date to UTC ISO start/end boundaries', () => {
    expect(localDateToUtcRangeBoundary('', 'start')).toBeUndefined();
    const startIso = localDateToUtcRangeBoundary('2027-06-15', 'start');
    const endIso = localDateToUtcRangeBoundary('2027-06-15', 'end');
    expect(startIso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(endIso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(Date.parse(endIso!)).toBeGreaterThan(Date.parse(startIso!));
  });
});
