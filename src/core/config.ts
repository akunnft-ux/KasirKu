export const APP_NAME = 'KasirKu';
export const APP_ID = 'id.kasirku.pos';
export const APP_VERSION = '0.1.5';
export const SCHEMA_VERSION = 0; // M0: belum ada migrasi bisnis

export const LIMITS = {
  CART_QTY_MIN: 1,
  CART_QTY_MAX: 9999,
  PRODUCT_NAME_MAX: 100,
  PIN_MIN_LENGTH: 4,
  PIN_MAX_LENGTH: 6,
  SEARCH_DEBOUNCE_MS: 200,
  DRAFT_SAVE_DEBOUNCE_MS: 500,
} as const;

export const DEFAULTS = {
  CURRENCY: 'IDR',
  LOCALE: 'id-ID',
  TIMEZONE: 'Asia/Jakarta',
  RECEIPT_PREFIX: 'TRX',
  CASH_ROUNDING: 0 as 0 | 50 | 100 | 500,
  ALLOW_NEGATIVE_STOCK: true,
  AUTO_LOCK_MINUTES: 5,
  BACKUP_RETENTION: 14,
} as const;

export const BREAKPOINTS = {
  md: 840,
} as const;
