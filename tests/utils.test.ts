import { describe, expect, it } from 'vitest';
import { normalizeBarcode, isLikelyBarcode } from '../src/core/utils/barcode';
import { generateId, isUlid } from '../src/core/utils/id';
import { formatRupiah, parseRupiah } from '../src/core/utils/money';

describe('barcode', () => {
  it('normalizes and validates', () => {
    expect(normalizeBarcode(' 899123 ')).toBe('899123');
    expect(isLikelyBarcode('8991234567890')).toBe(true);
    expect(isLikelyBarcode('ab')).toBe(false);
  });
});

describe('id', () => {
  it('generates ulid', () => {
    const id = generateId();
    expect(id).toHaveLength(26);
    expect(isUlid(id)).toBe(true);
    expect(isUlid('not-ulid')).toBe(false);
  });
});

describe('money parse/format roundtrip', () => {
  it('roundtrips', () => {
    const n = 15000;
    expect(parseRupiah(formatRupiah(n))).toBe(n);
  });
});
