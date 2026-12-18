import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.kasirku.pos',
  appName: 'KasirKu',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    // webContentsDebuggingEnabled hanya untuk debug; jangan aktifkan di release.
    webContentsDebuggingEnabled: false,
  },
};

export default config;
