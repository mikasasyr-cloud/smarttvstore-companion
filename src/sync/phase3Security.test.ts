import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeUserRole } from '../db/queries/users';
import { canUserSeeStockAdjust } from '../features/inventory/stockAdjustReasons';
import {
  getSessionRevokedNotice,
  loadAuthSession,
  saveAuthSession,
  setSessionRevokedNotice,
} from '../security/sessionStore';
import { decryptCostsEnvelope } from './financeCrypto';
import {
  adjustPartStockOnServer,
  downloadSanitizedDb,
  fetchEncryptedCostsBundle,
  fetchEncryptedFinanceBundle,
  loginWithSyncServer,
  pingSyncServer,
  RATE_LIMITED_MSG_AR,
  RATE_LIMITED_MSG_EN,
  SYNC_DISABLED_MSG_AR,
  SYNC_DISABLED_MSG_EN,
} from './syncClient';
import { isMixedContentBlocked, isValidServerUrl, normalizeServerUrl } from './syncConfig';
import type { EncryptedFinanceEnvelope } from './types';

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function encryptCostsPayload(
  partCosts: Record<string, number>,
  password: string,
): Promise<EncryptedFinanceEnvelope> {
  const iterations = 100_000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'],
  );
  const aesKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      aesKey,
      enc.encode(JSON.stringify({ partCosts })),
    ),
  );
  return {
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(encrypted.slice(0, encrypted.length - 16)),
    tagBase64: bytesToBase64(encrypted.slice(encrypted.length - 16)),
  };
}

describe('Phase 3 Server Security, Error Parity & Tailscale HTTPS URLs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    setSessionRevokedNotice(null);
  });

  it('maps HTTP 503 / COMPANION_SYNC_DISABLED across ping, login, sync, and encrypted bundles without wiping session', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });

    saveAuthSession({ userName: 'admin', role: 'Admin', isPrivacyLocked: false, token: 'jwt-keep-alive' });

    const make503 = () =>
      new Response(JSON.stringify({ errorCode: 'COMPANION_SYNC_DISABLED' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(make503())
      .mockResolvedValueOnce(make503())
      .mockResolvedValueOnce(make503())
      .mockResolvedValueOnce(make503())
      .mockResolvedValueOnce(make503());

    await expect(pingSyncServer('https://shop.tail123.ts.net')).rejects.toMatchObject({
      status: 503, errorCode: 'COMPANION_SYNC_DISABLED',
      messageAr: SYNC_DISABLED_MSG_AR, messageEn: SYNC_DISABLED_MSG_EN,
    });

    const loginRes = await loginWithSyncServer('https://shop.tail123.ts.net', 'admin', 'pw');
    expect(loginRes.kind).toBe('REJECTED');
    if (loginRes.kind === 'REJECTED') {
      expect(loginRes.error.errorCode).toBe('COMPANION_SYNC_DISABLED');
      expect(loginRes.error.messageAr).toBe(SYNC_DISABLED_MSG_AR);
    }

    await expect(downloadSanitizedDb('https://shop.tail123.ts.net', 'jwt-keep-alive')).rejects.toMatchObject({
      errorCode: 'COMPANION_SYNC_DISABLED', messageAr: SYNC_DISABLED_MSG_AR,
    });
    await expect(fetchEncryptedCostsBundle('https://shop.tail123.ts.net', 'jwt-keep-alive', '1234')).rejects.toMatchObject({
      errorCode: 'COMPANION_SYNC_DISABLED', messageEn: SYNC_DISABLED_MSG_EN,
    });
    await expect(fetchEncryptedFinanceBundle('https://shop.tail123.ts.net', 'jwt-keep-alive', 'adminpw')).rejects.toMatchObject({
      errorCode: 'COMPANION_SYNC_DISABLED',
    });

    expect(loadAuthSession()?.token).toBe('jwt-keep-alive');
  });

  it('maps HTTP 429 / RATE_LIMITED on login, costs-encrypted, and finance-encrypted cleanly', async () => {
    const make429 = () =>
      new Response(JSON.stringify({ errorCode: 'RATE_LIMITED' }), {
        status: 429, headers: { 'Content-Type': 'application/json' },
      });

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(make429())
      .mockResolvedValueOnce(make429())
      .mockResolvedValueOnce(make429());

    const loginAttempt = await loginWithSyncServer('https://shop.tail123.ts.net', 'admin', 'pw');
    expect(loginAttempt.kind).toBe('REJECTED');
    if (loginAttempt.kind === 'REJECTED') {
      expect(loginAttempt.error.status).toBe(429);
      expect(loginAttempt.error.errorCode).toBe('RATE_LIMITED');
      expect(loginAttempt.error.messageAr).toBe(RATE_LIMITED_MSG_AR);
      expect(loginAttempt.error.messageEn).toBe(RATE_LIMITED_MSG_EN);
    }

    await expect(fetchEncryptedCostsBundle('https://shop.tail123.ts.net', 'tok', '1234')).rejects.toMatchObject({
      status: 429, errorCode: 'RATE_LIMITED', messageAr: RATE_LIMITED_MSG_AR,
    });
    await expect(fetchEncryptedFinanceBundle('https://shop.tail123.ts.net', 'tok', 'adminpw')).rejects.toMatchObject({
      status: 429, errorCode: 'RATE_LIMITED', messageEn: RATE_LIMITED_MSG_EN,
    });
  });

  it('immediately revokes stored JWT session and records notice on HTTP 401 from authenticated endpoints', async () => {
    const localMap = new Map<string, string>();
    const sessionMap = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k),
    });
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => sessionMap.get(k) ?? null,
      setItem: (k: string, v: string) => sessionMap.set(k, v),
      removeItem: (k: string) => sessionMap.delete(k),
    });

    let unauthorizedEvents = 0;
    const mockTarget = new EventTarget();
    mockTarget.addEventListener('stvs:unauthorized', () => { unauthorizedEvents += 1; });
    vi.stubGlobal('window', {
      dispatchEvent: (ev: Event) => mockTarget.dispatchEvent(ev),
      location: { protocol: 'https:' },
    });

    saveAuthSession({ userName: 'operator1', role: 'Operator', isPrivacyLocked: true, token: 'revoked-jwt-pwdtag' });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ errorCode: 'PWD_TAG_MISMATCH' }), { status: 401 }),
    );

    await expect(
      adjustPartStockOnServer('https://shop.tail123.ts.net', 'revoked-jwt-pwdtag', { partId: 'MA-001', delta: -1 }),
    ).rejects.toMatchObject({ status: 401 });

    expect(loadAuthSession()).toBeNull();
    expect(unauthorizedEvents).toBe(1);
    expect(getSessionRevokedNotice()?.messageAr).toContain('الجلسة');
  });

  it('supports legacy short (<= 4 char) cost passwords via costs-encrypted without client-side length blocks', async () => {
    const shortPw = '429';
    const envelope = await encryptCostsPayload({ 'BN41-02528A': 19.75 }, shortPw);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ costsBundle: envelope, syncedAtUtc: '2026-12-09T10:00:00Z' }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      }),
    );

    const bundle = await fetchEncryptedCostsBundle('https://shop.tail123.ts.net', 'valid-jwt', shortPw);
    const costs = await decryptCostsEnvelope(bundle.costsBundle, shortPw);
    expect(costs['BN41-02528A']).toBe(19.75);
  });

  it('isolates RepairTechnician role cleanly and preserves 2-tab layout without Repairs tab', async () => {
    expect(normalizeUserRole('RepairTechnician')).toBe('RepairTechnician');
    expect(normalizeUserRole('repair_technician')).toBe('RepairTechnician');
    expect(canUserSeeStockAdjust('RepairTechnician')).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: 'tech-jwt', userName: 'tech1', role: 'RepairTechnician', expiresAtUtc: '2026-12-10T00:00:00Z' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const loginRes = await loginWithSyncServer('https://shop.tail123.ts.net', 'tech1', 'secret');
    expect(loginRes.kind).toBe('OK');
    if (loginRes.kind === 'OK') expect(loginRes.data.role).toBe('RepairTechnician');

    const navSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/NavShell.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(navSrc).not.toContain("'repairs'");
    expect(appSrc).toContain("session?.role === 'RepairTechnician'");
  });

  it('normalizes Tailscale HTTPS URLs without forced ports alongside localhost and LAN URLs', () => {
    expect(normalizeServerUrl('https://my-pc.tail99.ts.net///')).toBe('https://my-pc.tail99.ts.net');
    expect(normalizeServerUrl('my-pc.tail99.ts.net/')).toBe('https://my-pc.tail99.ts.net');
    expect(normalizeServerUrl('http://localhost:5085/')).toBe('http://localhost:5085');
    expect(normalizeServerUrl('http://127.0.0.1:5086/')).toBe('http://127.0.0.1:5086');
    expect(normalizeServerUrl('192.168.1.50:5085/')).toBe('http://192.168.1.50:5085');

    expect(isValidServerUrl('https://my-pc.tail99.ts.net')).toBe(true);
    expect(isValidServerUrl('my-pc.tail99.ts.net')).toBe(true);

    vi.stubGlobal('window', { location: { protocol: 'https:' } });
    expect(isMixedContentBlocked('https://my-pc.tail99.ts.net')).toBe(false);
    expect(isMixedContentBlocked('http://localhost:5085')).toBe(false);
    expect(isMixedContentBlocked('http://127.0.0.1:5085')).toBe(false);
    expect(isMixedContentBlocked('http://192.168.1.50:5085')).toBe(true);
  });
});
