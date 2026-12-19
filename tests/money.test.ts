import { describe, expect, it } from 'vitest';
import { calcChange, formatRupiah, parseRupiah, roundToStep } from '../src/core/utils/money';

describe('money', () => {
  it('formatRupiah', () => {
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(-5000)).toBe('-Rp 5.000');
  });

  it('parseRupiah', () => {
    expect(parseRupiah('Rp 1.250.000')).toBe(1250000);
    expect(parseRupiah('1.250.000')).toBe(1250000);
    expect(parseRupiah('')).toBe(0);
  });

  it('roundToStep', () => {
    expect(roundToStep(12340, 0)).toBe(12340);
    expect(roundToStep(12340, 100)).toBe(12300);
    expect(roundToStep(12350, 100)).toBe(12400);
    expect(roundToStep(12375, 50)).toBe(12400);
    expect(roundToStep(12320, 50)).toBe(12300);
  });

  it('calcChange', () => {
    expect(calcChange(50000, 47000)).toBe(3000);
  });
});
