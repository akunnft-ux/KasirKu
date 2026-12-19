/** Util uang integer Rupiah (PRD 7.1). Semua nilai dalam rupiah integer. */

export function formatRupiah(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(value));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp ${formatted}`;
}

export function parseRupiah(input: string): number {
  const cleaned = input.replace(/[^0-9-]/g, '');
  if (cleaned === '' || cleaned === '-') return 0;
  const n = Number.parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : 0;
}

export function roundToStep(amount: number, step: 0 | 50 | 100 | 500): number {
  if (step === 0) return amount;
  const remainder = amount % step;
  if (remainder === 0) return amount;
  const down = amount - remainder;
  const up = down + step;
  // pembulatan ke terdekat; .5 ke atas
  return amount - down >= step / 2 ? up : down;
}

export function calcChange(tendered: number, grandTotal: number): number {
  return tendered - grandTotal;
}
