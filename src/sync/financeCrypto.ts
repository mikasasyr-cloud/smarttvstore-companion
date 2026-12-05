import { base64ToBytes } from '../security/passwordVerifier';
import type { CompanionFinancePayload, EncryptedFinanceEnvelope } from './types';

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

export async function decryptFinanceEnvelope(
  envelope: EncryptedFinanceEnvelope,
  password: string,
): Promise<CompanionFinancePayload> {
  if (
    !password ||
    envelope.alg !== 'AES-256-GCM' ||
    envelope.kdf !== 'PBKDF2-SHA256' ||
    !envelope.iterations ||
    envelope.iterations <= 0
  ) {
    throw new Error('Invalid encrypted finance envelope or missing password.');
  }

  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API is required for AES-256-GCM decryption.');
  }

  const salt = base64ToBytes(envelope.saltBase64);
  const iv = base64ToBytes(envelope.ivBase64);
  const ciphertext = base64ToBytes(envelope.ciphertextBase64);
  const tag = base64ToBytes(envelope.tagBase64);

  if (!salt || !iv || !ciphertext || !tag || tag.length !== 16) {
    throw new Error('Malformed base64 fields in encrypted finance bundle.');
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
  return JSON.parse(jsonStr) as CompanionFinancePayload;
}
