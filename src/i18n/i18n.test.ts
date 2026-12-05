import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ar } from './ar';
import { en } from './en';

const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function collectUiFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectUiFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

describe('i18n AR/EN parity & zero-emoji enforcement', () => {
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

  it('contains zero emoji characters in source files and translations', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    for (const filePath of collectUiFiles(srcDir)) {
      const content = fs.readFileSync(filePath, 'utf8');
      expect(EMOJI_REGEX.test(content), `Emoji found in ${filePath}`).toBe(false);
    }
  });
});
