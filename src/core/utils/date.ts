/** Util waktu epoch ms UTC (PRD 6.1). */

export function nowMs(): number {
  return Date.now();
}

export function toIso(ms: number): string {
  return new Date(ms).toISOString();
}

export function formatDateTime(ms: number, locale = 'id-ID', timeZone = 'Asia/Jakarta'): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(ms));
}

export function formatDate(ms: number, locale = 'id-ID', timeZone = 'Asia/Jakarta'): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone,
  }).format(new Date(ms));
}

export function startOfDayMs(ms: number, timeZone = 'Asia/Jakarta'): number {
  // ambil tanggal lokal di timezone, lalu buat epoch UTC untuk 00:00 lokal tsb
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const y = Number(get('year'));
  const m = Number(get('month'));
  const d = Number(get('day'));
  // buat date sebagai UTC lalu koreksi offset dengan cara sederhana: gunakan Date string
  // Pendekatan aman: iterasi offset via format.
  const guess = Date.UTC(y, m - 1, d, 0, 0, 0, 0);
  return adjustToLocalMidnight(guess, timeZone);
}

function adjustToLocalMidnight(utcGuess: number, timeZone: string): number {
  // cari epoch yang ketika diformat di timeZone menghasilkan 00:00 lokal
  const d = new Date(utcGuess);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = fmt.formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0');
  const hour = get('hour') % 24;
  const minute = get('minute');
  const second = get('second');
  // selisih dari midnight lokal
  const offsetMs = ((hour * 60 + minute) * 60 + second) * 1000;
  return utcGuess - offsetMs;
}
