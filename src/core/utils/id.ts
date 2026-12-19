import { ulid } from 'ulidx';

export function generateId(): string {
  return ulid();
}

export function isUlid(value: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(value);
}
