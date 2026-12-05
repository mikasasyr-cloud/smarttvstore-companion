import { sha256Bytes } from './sha256';

function prepareHmacPads(key: Uint8Array): { ipad: Uint8Array; opad: Uint8Array } {
  const blockKey = key.length > 64 ? sha256Bytes(key) : key;
  const padded = new Uint8Array(64);
  padded.set(blockKey);
  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    ipad[i] = padded[i] ^ 0x36;
    opad[i] = padded[i] ^ 0x5c;
  }
  return { ipad, opad };
}

function hmacWithPads(ipad: Uint8Array, opad: Uint8Array, msg: Uint8Array): Uint8Array {
  const inner = new Uint8Array(64 + msg.length);
  inner.set(ipad, 0);
  inner.set(msg, 64);
  const innerHash = sha256Bytes(inner);

  const outer = new Uint8Array(64 + 32);
  outer.set(opad, 0);
  outer.set(innerHash, 64);
  return sha256Bytes(outer);
}

export function pbkdf2Sha256Fallback(
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  iterations: number,
  keyLength: number,
): Uint8Array {
  const { ipad, opad } = prepareHmacPads(passwordBytes);
  const blocks = Math.ceil(keyLength / 32);
  const dk = new Uint8Array(blocks * 32);
  const saltPlusIndex = new Uint8Array(saltBytes.length + 4);
  saltPlusIndex.set(saltBytes, 0);

  for (let blockIdx = 1; blockIdx <= blocks; blockIdx++) {
    saltPlusIndex[saltBytes.length] = (blockIdx >>> 24) & 0xff;
    saltPlusIndex[saltBytes.length + 1] = (blockIdx >>> 16) & 0xff;
    saltPlusIndex[saltBytes.length + 2] = (blockIdx >>> 8) & 0xff;
    saltPlusIndex[saltBytes.length + 3] = blockIdx & 0xff;

    let u = hmacWithPads(ipad, opad, saltPlusIndex);
    const t = new Uint8Array(u);
    for (let iter = 1; iter < iterations; iter++) {
      u = hmacWithPads(ipad, opad, u);
      for (let j = 0; j < 32; j++) {
        t[j] ^= u[j];
      }
    }
    dk.set(t, (blockIdx - 1) * 32);
  }

  return dk.slice(0, keyLength);
}
