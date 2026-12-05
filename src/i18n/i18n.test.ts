import { describe, expect, it } from 'vitest';
import { ar } from './ar';
import { en } from './en';

describe('i18n AR/EN parity', () => {
  it('has identical translation keys and non-empty values in both Arabic and English', () => {
    const arKeys = Object.keys(ar).sort();
    const enKeys = Object.keys(en).sort();
    expect(arKeys).toEqual(enKeys);

    for (const key of arKeys) {
      const k = key as keyof typeof ar;
      expect(ar[k].trim().length, `Empty ar.${key}`).toBeGreaterThan(0);
      expect(en[k].trim().length, `Empty en.${key}`).toBeGreaterThan(0);
    }
  });
});
