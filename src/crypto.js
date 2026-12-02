import { vault } from './data/vault.data.js';

function b64ToBytes(value) {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function toHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) hex += bytes[i].toString(16).padStart(2, '0');
  return hex;
}

export function formatSignature(bytes) {
  const hex = toHex(bytes).slice(0, 16).toUpperCase();
  return (hex.match(/.{1,4}/g) ?? [hex]).join(' ');
}

export function formatPayload(bytes) {
  const pairs = toHex(bytes).toUpperCase().match(/.{1,2}/g) ?? [];
  const lines = [];
  for (let i = 0; i < pairs.length; i += 8) lines.push(pairs.slice(i, i + 8).join(' '));
  return lines.join('\n');
}

export function presentCipher(record) {
  const bytes = b64ToBytes(record.ciphertext);
  return {
    bytes,
    signature: formatSignature(bytes),
    payload: formatPayload(bytes),
  };
}

function subtle() {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto is unavailable');
  }
  return globalThis.crypto.subtle;
}

let keyPromise;

function cryptoKey() {
  if (!keyPromise) {
    keyPromise = subtle().importKey(
      'raw',
      b64ToBytes(vault.key),
      { name: 'AES-GCM' },
      false,
      ['decrypt'],
    );
  }
  return keyPromise;
}

export async function decryptRecord(record) {
  const key = await cryptoKey();
  const iv = b64ToBytes(record.iv);
  const data = b64ToBytes(record.ciphertext);
  const plainBuf = await subtle().decrypt({ name: 'AES-GCM', iv }, key, data);
  const bytes = new Uint8Array(plainBuf);
  const name = new TextDecoder().decode(bytes);
  const digest = new Uint8Array(await subtle().digest('SHA-256', bytes));
  const verified = toHex(digest) === record.sha256 && /[\u0600-\u06FF]/.test(name);
  return { name, verified };
}

export const RECORDS = vault.records;
export const RECORD_IDS = new Set(RECORDS.map((record) => record.id));

export function getRecord(id) {
  return RECORDS.find((record) => record.id === id) ?? null;
}
