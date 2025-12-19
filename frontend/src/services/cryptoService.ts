// src/services/cryptoService.ts
// Web Crypto helpers for AES-GCM per-chunk encryption and decryption.
// Provides extractable key generation only when explicitly required.

export const DEFAULT_IV_BYTES = 12;

/**
 * Generate non-extractable AES-GCM key (recommended for normal encrypt/decrypt)
 */
export async function generateAESKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false, // non-extractable by default
    ["encrypt", "decrypt"]
  );
}

/**
 * Generate extractable AES key (use only when you must export the raw key, e.g., to encrypt for owner)
 */
export async function generateExtractableAESKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true, // extractable
    ["encrypt", "decrypt"]
  );
}

/**
 * Export CryptoKey (raw) to base64. Throws if key is not extractable.
 */
export async function exportKeyToBase64(key: CryptoKey): Promise<string> {
  try {
    const raw = await crypto.subtle.exportKey("raw", key);
    return arrayBufferToBase64(raw);
  } catch (err: any) {
    if (err?.name === "InvalidAccessError") {
      throw new Error("Key is not extractable. Use generateExtractableAESKey() to create an exportable key.");
    }
    throw err;
  }
}

/**
 * Import base64 raw -> CryptoKey for AES-GCM decrypt (non-extractable after import)
 */
export async function importKeyFromBase64(base64: string): Promise<CryptoKey> {
  if (!base64 || typeof base64 !== "string") throw new Error("Invalid base64 key");
  const raw = base64ToArrayBuffer(base64);
  return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["decrypt"]);
}

/**
 * Encrypt a chunk (ArrayBuffer) with key and AAD = chunkIndex.
 * Returns { packed: Blob, iv: Uint8Array }
 * Packed format: [iv(12 bytes)] + ciphertext
 */
export async function encryptChunk(key: CryptoKey, data: ArrayBuffer, chunkIndex: number): Promise<{ packed: Blob; iv: Uint8Array }> {
  const iv = crypto.getRandomValues(new Uint8Array(DEFAULT_IV_BYTES));
  const aad = new TextEncoder().encode(String(chunkIndex));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad }, key, data);
  const packed = new Uint8Array(iv.byteLength + ciphertext.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(ciphertext), iv.byteLength);
  return { packed: new Blob([packed.buffer]), iv };
}

/**
 * Decrypt chunk packed data (ArrayBuffer) with key and AAD = chunkIndex.
 * Expects input format [iv(12)] + ciphertext
 * Returns plaintext ArrayBuffer
 */
export async function decryptChunk(key: CryptoKey, packedArrayBuffer: ArrayBuffer, chunkIndex: number): Promise<ArrayBuffer> {
  const packed = new Uint8Array(packedArrayBuffer);
  if (packed.length < DEFAULT_IV_BYTES + 1) throw new Error("Packed data too small");
  const iv = packed.slice(0, DEFAULT_IV_BYTES);
  const ciphertext = packed.slice(DEFAULT_IV_BYTES).buffer;
  const aad = new TextEncoder().encode(String(chunkIndex));
  return crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: aad }, key, ciphertext);
}

/* ---------------------------
   Helpers: base64 <-> ArrayBuffer
   --------------------------- */

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const chunk = bytes.subarray(i, i + CHUNK);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
