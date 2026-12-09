import { base64ToBytes } from '../security/passwordVerifier';
import type {
  CompanionCostsPayload,
  CompanionFinancePayload,
  EncryptedFinanceEnvelope,
} from './types';

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

async function decryptAesGcmJson<T>(
  envelope: EncryptedFinanceEnvelope,
  password: string,
): Promise<T> {
  if (
    !password ||
    envelope.alg !== 'AES-256-GCM' ||
    envelope.kdf !== 'PBKDF2-SHA256' ||
    !envelope.iterations ||
    envelope.iterations <= 0
  ) {
    throw new Error('Invalid encrypted envelope or missing password.');
  }

  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API is required for AES-256-GCM decryption.');
  }

  const salt = base64ToBytes(envelope.saltBase64);
  const iv = base64ToBytes(envelope.ivBase64);
  const ciphertext = base64ToBytes(envelope.ciphertextBase64);
  const tag = base64ToBytes(envelope.tagBase64);

  if (!salt || !iv || !ciphertext || !tag || tag.length !== 16) {
    throw new Error('Malformed base64 fields in encrypted bundle.');
  }

  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  const aesKey = await globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: envelope.iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );

  const cipherPlusTag = concatBytes(ciphertext, tag);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv as BufferSource,
      tagLength: 128,
    },
    aesKey,
    cipherPlusTag as BufferSource,
  );

  const jsonStr = new TextDecoder().decode(plainBuf);
  return JSON.parse(jsonStr) as T;
}

export async function decryptFinanceEnvelope(
  envelope: EncryptedFinanceEnvelope,
  password: string,
): Promise<CompanionFinancePayload> {
  return decryptAesGcmJson<CompanionFinancePayload>(envelope, password);
}

export async function decryptCostsEnvelope(
  envelope: EncryptedFinanceEnvelope,
  password: string,
): Promise<Record<string, number>> {
  const decoded = await decryptAesGcmJson<CompanionCostsPayload | Record<string, number>>(
    envelope,
    password,
  );
  if (
    decoded &&
    typeof decoded === 'object' &&
    'partCosts' in decoded &&
    decoded.partCosts &&
    typeof decoded.partCosts === 'object'
  ) {
    return decoded.partCosts as Record<string, number>;
  }
  return (decoded ?? {}) as Record<string, number>;
}
