import { afterEach, describe, expect, it, vi } from 'vitest';
import { canUserSeeStockAdjust } from '../features/inventory/StockAdjustBar';
import { decryptFinanceEnvelope } from './financeCrypto';
import {
  adjustPartStockOnServer,
  loginWithSyncServer,
  SyncApiError,
} from './syncClient';
import type { CompanionFinancePayload, EncryptedFinanceEnvelope } from './types';

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function encryptLikeDotNetAesGcm(
  payload: CompanionFinancePayload,
  password: string,
): Promise<EncryptedFinanceEnvelope> {
  const iterations = 100_000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();

  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const aesKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );

  const plainBytes = enc.encode(JSON.stringify(payload));
  const encryptedBuf = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, aesKey, plainBytes),
  );

  // Split ciphertext and 16-byte GCM tag to match .NET AesGcm output
  const ciphertext = encryptedBuf.slice(0, encryptedBuf.length - 16);
  const tag = encryptedBuf.slice(encryptedBuf.length - 16);

  return {
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(ciphertext),
    tagBase64: bytesToBase64(tag),
  };
}

describe('Phase 2B Sync, AES-256-GCM Finance Decryption, and Stock Adjust', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('decrypts AES-256-GCM finance bundle with valid Admin password and rejects wrong password', async () => {
    const samplePayload: CompanionFinancePayload = {
      partCosts: { 'BN41-02528A': 42.5 },
      currencies: [
        {
          currencyCode: 'USD',
          currencyName: 'US Dollar',
          currencySymbol: '$',
          exchangeRateToUsd: 1,
          isBaseCurrency: true,
          isActive: true,
        },
      ],
      cashboxes: [
        {
          cashboxId: 1,
          cashboxName: 'Main USD',
          currencyCode: 'USD',
          openingBalance: 100,
          currentBalance: 250,
          isActive: true,
        },
      ],
      invoices: [],
      parties: [],
      orders: [],
    };

    const envelope = await encryptLikeDotNetAesGcm(samplePayload, 'Admin#Sync2026');
    const decrypted = await decryptFinanceEnvelope(envelope, 'Admin#Sync2026');
    expect(decrypted.partCosts['BN41-02528A']).toBe(42.5);
    expect(decrypted.cashboxes[0].currentBalance).toBe(250);

    await expect(decryptFinanceEnvelope(envelope, 'WrongPassword')).rejects.toThrow();
  });

  it('enforces role-based visibility for Stock Adjustment controls', () => {
    expect(canUserSeeStockAdjust('Admin')).toBe(true);
    expect(canUserSeeStockAdjust('Operator')).toBe(true);
    expect(canUserSeeStockAdjust('Viewer')).toBe(false);
  });

  it('handles 400 NEGATIVE_QUANTITY, 403 Forbidden, and unreachable server fallback cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          errorCode: 'NEGATIVE_QUANTITY',
          messageEn: 'Quantity cannot be reduced below zero.',
          messageAr: 'لا يمكن إنقاص الكمية لأقل من صفر.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(
      adjustPartStockOnServer('http://192.168.1.50:5085', 'tok', {
        partId: 'MA-001',
        delta: -5,
        reason: 'test',
      }),
    ).rejects.toMatchObject({
      status: 400,
      errorCode: 'NEGATIVE_QUANTITY',
      messageAr: 'لا يمكن إنقاص الكمية لأقل من صفر.',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          errorCode: 'FORBIDDEN_ROLE',
          messageEn: 'Viewer cannot adjust stock.',
          messageAr: 'حساب المشاهد لا يملك صلاحية تعديل المخزون.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    try {
      await adjustPartStockOnServer('http://192.168.1.50:5085', 'tok', {
        partId: 'MA-001',
        delta: -1,
      });
      expect.unreachable('Expected 403 error');
    } catch (err) {
      expect(err).toBeInstanceOf(SyncApiError);
      expect((err as SyncApiError).status).toBe(403);
    }

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const offlineAttempt = await loginWithSyncServer('http://192.168.1.50:5085', 'op1', 'pass');
    expect(offlineAttempt.kind).toBe('UNREACHABLE');
  });
});
