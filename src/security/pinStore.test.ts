import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  getActivePinHash,
  getPinLockoutState,
  hasCustomPin,
  isValidPinFormat,
  recordFailedPinAttempt,
  resetCustomOwnerPin,
  resetPinLockout,
  setCustomOwnerPin,
  verifyOwnerPin,
} from './pinStore';
import {
  DEFAULT_OWNER_PIN_HASH,
  hashSaltedPin,
  PIN_SALT,
  sha256Hex,
  sha256HexFallback,
} from './sha256';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|css|md|yml|json|mjs|html)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('PIN security, SHA-256 & progressive lockout', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('computes FIPS SHA-256 vector identically in fallback and WebCrypto', async () => {
    const vector = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    expect(sha256HexFallback('abc')).toBe(vector);
    expect(await sha256Hex('abc')).toBe(vector);
  });

  it('uses salted default owner PIN hash and rejects invalid PINs', async () => {
    expect(getActivePinHash()).toBe(DEFAULT_OWNER_PIN_HASH);
    expect(hasCustomPin()).toBe(false);
    expect(await verifyOwnerPin('0000')).toBe(false);
    expect(await verifyOwnerPin('9999')).toBe(false);
    expect(await verifyOwnerPin('12a4')).toBe(false);
    expect(isValidPinFormat('4829')).toBe(true);
    expect(isValidPinFormat('123')).toBe(false);
  });

  it('supports custom local PIN override and reset to default hash', async () => {
    await setCustomOwnerPin('4829');
    expect(hasCustomPin()).toBe(true);
    expect(getActivePinHash()).toBe(await hashSaltedPin('4829'));
    expect(await verifyOwnerPin('4829')).toBe(true);
    expect(await verifyOwnerPin('0000')).toBe(false);

    resetCustomOwnerPin();
    expect(hasCustomPin()).toBe(false);
    expect(getActivePinHash()).toBe(DEFAULT_OWNER_PIN_HASH);
    expect(await verifyOwnerPin('4829')).toBe(false);
  });

  it('enforces progressive persistent lockout at 5, 8, and 10 failed attempts', () => {
    const t0 = 1_700_000_000_000;
    for (let i = 1; i <= 4; i++) {
      const s = recordFailedPinAttempt(t0);
      expect(s.isLockedOut).toBe(false);
      expect(s.failedAttempts).toBe(i);
    }

    const at5 = recordFailedPinAttempt(t0);
    expect(at5.isLockedOut).toBe(true);
    expect(at5.remainingSeconds).toBe(30);
    expect(getPinLockoutState(t0 + 15_000).remainingSeconds).toBe(15);
    expect(getPinLockoutState(t0 + 31_000).isLockedOut).toBe(false);

    recordFailedPinAttempt(t0 + 32_000);
    recordFailedPinAttempt(t0 + 32_000);
    const at8 = recordFailedPinAttempt(t0 + 32_000);
    expect(at8.failedAttempts).toBe(8);
    expect(at8.isLockedOut).toBe(true);
    expect(at8.remainingSeconds).toBe(300);

    recordFailedPinAttempt(t0 + 400_000);
    const at10 = recordFailedPinAttempt(t0 + 400_000);
    expect(at10.failedAttempts).toBe(10);
    expect(at10.isLockedOut).toBe(true);
    expect(at10.remainingSeconds).toBe(900);

    resetPinLockout();
    const afterReset = getPinLockoutState(t0 + 400_000);
    expect(afterReset.failedAttempts).toBe(0);
    expect(afterReset.isLockedOut).toBe(false);
  });

  it('contains zero plaintext default PIN digits anywhere in repository files', () => {
    const rootDir = path.resolve(process.cwd());
    const files = collectSourceFiles(rootDir);
    for (const filePath of files) {
      const text = fs.readFileSync(filePath, 'utf8');
      const fourDigitMatches = text.match(/\b\d{4}\b/g) ?? [];
      for (const candidate of fourDigitMatches) {
        const digest = sha256HexFallback(`${PIN_SALT}${candidate}`);
        expect(digest, `Found plaintext PIN in ${filePath}`).not.toBe(DEFAULT_OWNER_PIN_HASH);
      }
    }
  });
});
