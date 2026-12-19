export function normalizeBarcode(input: string): string {
  return input.trim();
}

export function isLikelyBarcode(input: string): boolean {
  const v = normalizeBarcode(input);
  return /^[0-9A-Za-z-]{4,64}$/.test(v);
}
