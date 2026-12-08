import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ar } from '../i18n/ar';
import { en } from '../i18n/en';
import {
  resolveEffectivePartCost,
  shouldUseSinglePasswordUnlock,
} from './unlockPolicy';

const ROOT_SRC = path.resolve(process.cwd(), 'src');

describe('Unified bugfix: single-step unlock, cost retention, URL input & keyboard viewport', () => {
  it('blocks all cost output when Privacy Mode is locked or non-Admin', () => {
    expect(resolveEffectivePartCost(false, { P1: 125.5 }, 'P1', 80)).toBeNull();
    expect(resolveEffectivePartCost(false, null, 'P1', 80)).toBeNull();
  });

  it('retains AES-256-GCM decrypted cost over sanitized DB cost=0', () => {
    const decryptedCosts = { P1: 42.75, P2: 0 };
    expect(resolveEffectivePartCost(true, decryptedCosts, 'P1', 0)).toBe(42.75);
    expect(resolveEffectivePartCost(true, decryptedCosts, 'P2', 99)).toBe(0);
    expect(resolveEffectivePartCost(true, decryptedCosts, 'P3', 15.25)).toBe(15.25);
    expect(resolveEffectivePartCost(true, null, 'P1', 0)).toBe(0);
  });

  it('triggers single-step Admin password modal only when encrypted finance exists & is not yet in RAM', () => {
    expect(
      shouldUseSinglePasswordUnlock({
        role: 'Admin',
        hasDecryptedFinance: false,
        hasCachedEncryptedFinance: true,
      }),
    ).toBe(true);

    expect(
      shouldUseSinglePasswordUnlock({
        role: 'Admin',
        hasDecryptedFinance: true,
        hasCachedEncryptedFinance: true,
      }),
    ).toBe(false);

    expect(
      shouldUseSinglePasswordUnlock({
        role: 'Admin',
        hasDecryptedFinance: false,
        hasCachedEncryptedFinance: false,
      }),
    ).toBe(false);

    expect(
      shouldUseSinglePasswordUnlock({
        role: 'Operator',
        hasDecryptedFinance: false,
        hasCachedEncryptedFinance: true,
      }),
    ).toBe(false);
    expect(
      shouldUseSinglePasswordUnlock({
        role: 'Viewer',
        hasDecryptedFinance: false,
        hasCachedEncryptedFinance: true,
      }),
    ).toBe(false);
    expect(
      shouldUseSinglePasswordUnlock({
        role: undefined,
        hasDecryptedFinance: false,
        hasCachedEncryptedFinance: true,
      }),
    ).toBe(false);
  });

  it('retains RAM-only Admin secret across silent syncs and decrypts before importing DB', () => {
    const syncSource = fs.readFileSync(path.join(ROOT_SRC, 'sync/useServerSync.ts'), 'utf8');
    expect(syncSource).toContain('adminSecretRef');
    expect(syncSource).not.toContain('localStorage.setItem');
    expect(syncSource).toContain('await refreshAdminFinanceInRam(');

    const refreshPos = syncSource.indexOf('await refreshAdminFinanceInRam(');
    const notModifiedPos = syncSource.indexOf("return 'not_modified'");
    const post304RefreshPos = syncSource.indexOf('await refreshAdminFinanceInRam(', notModifiedPos);
    const importDbPos = syncSource.indexOf('const imported = await importDbBytes(');
    expect(refreshPos).toBeGreaterThan(-1);
    expect(post304RefreshPos).toBeGreaterThan(notModifiedPos);
    expect(post304RefreshPos).toBeLessThan(importDbPos);
  });

  it('renders server URL field cleanly in LTR flex wrapper with non-shrinking checkmark sibling', () => {
    const loginSource = fs.readFileSync(path.join(ROOT_SRC, 'components/LoginScreen.tsx'), 'utf8');
    const searchCss = fs.readFileSync(path.join(ROOT_SRC, 'styles/searchUi.css'), 'utf8');

    expect(loginSource).toContain('className="login-icon-field" dir="ltr"');
    expect(loginSource).toContain('className="login-field-input mono-code"');
    expect(loginSource).toContain('className="login-field-status-ok"');
    expect(loginSource).toContain('<CheckCircle2 size={16} />');
    expect(loginSource).toContain('inputMode="url"');
    expect(searchCss).toContain('.login-icon-field');
    expect(searchCss).toContain('.login-field-status-ok');
    expect(searchCss).toContain('padding: 0.5rem 0;');
    expect(searchCss).toContain('width: 100%;');
    expect(searchCss).toContain('flex-shrink: 0;');
    expect(searchCss).toContain('direction: ltr;');
  });

  it('provides AR/EN strings for single-step unlock and missing cost bundle hint', () => {
    for (const key of ['costNotSyncedHint', 'unlockAndDecryptTitle', 'unlockAndDecryptDesc'] as const) {
      expect(ar[key].trim().length).toBeGreaterThan(0);
      expect(en[key].trim().length).toBeGreaterThan(0);
    }
  });
});
