import { describe, expect, it } from 'vitest';
import { APP_ID, APP_NAME } from '@/core/config';

describe('smoke', () => {
  it('app identity matches PRD defaults', () => {
    expect(APP_NAME).toBe('KasirKu');
    expect(APP_ID).toBe('id.kasirku.pos');
  });
});
