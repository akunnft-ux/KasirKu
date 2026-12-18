export const id = {
  app: {
    testPage: 'Halaman Uji M0',
    version: 'Versi',
    status: 'Status',
    webLoaded: 'Web app termuat',
    themeToken: 'Token tema aktif',
    toggleTheme: 'Ganti tema',
    spikeTitle: 'Checklist Spike (S1-S4)',
    spikeDesc:
      'Halaman ini untuk verifikasi M0 di perangkat. Spike harus dibuktikan sebelum fitur dibangun.',
    spikeNote:
      'Catat hasil spike di docs/DECISIONS.md. Jika gagal, hentikan dan laporkan (PRD 17).',
    offlineReady: 'Offline-first',
  },
} as const;

export type I18nDict = typeof id;

function getByPath(obj: unknown, path: string): string | undefined {
  const parts = path.split('.');
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof cur === 'string' ? cur : undefined;
}

export function t(path: string): string {
  return getByPath(id, path) ?? path;
}
