import crypto from 'node:crypto';
import { env } from '../config/env.ts';
import { ServiceUnavailableError, ValidationError } from './errors.ts';

function tryParseHexKey(rawKey: string): Buffer | null {
  const cleaned = rawKey.trim();
  if (!cleaned || cleaned.includes('REPLACE_WITH')) {
    return null;
  }
  if (!/^[0-9a-fA-F]{64}$/.test(cleaned)) {
    return null;
  }
  const buf = Buffer.from(cleaned, 'hex');
  return buf.length === 32 ? buf : null;
}

function parseHexKey(rawKey: string, label: string): Buffer {
  const buf = tryParseHexKey(rawKey);
  if (!buf) {
    throw new ServiceUnavailableError(
      `Chave criptográfica ${label} deve possuir 32 bytes (64 caracteres hexadecimais).`,
      'LGPD_CRYPTO_NOT_CONFIGURED',
    );
  }
  return buf;
}

export function hasLgpdCryptoKeysConfigured(): boolean {
  return Boolean(
    tryParseHexKey(env.LGPD_CPF_ENCRYPTION_KEY) && tryParseHexKey(env.LGPD_CPF_HMAC_KEY),
  );
}

export function normalizeCpf(rawCpf: string): string {
  const digits = rawCpf.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    throw new ValidationError('CPF inválido. Informe os 11 dígitos válidos.');
  }
  return digits;
}

export function encryptCpf(rawCpf: string): {
  encrypted: Buffer | null;
  hmacHash: string;
  vaultConfigured: boolean;
} {
  const digits = normalizeCpf(rawCpf);
  const aesKey = tryParseHexKey(env.LGPD_CPF_ENCRYPTION_KEY);
  const hmacKey = tryParseHexKey(env.LGPD_CPF_HMAC_KEY);

  if (!aesKey || !hmacKey) {
    // Graceful fallback when AES-256 vault keys are not set in serverless env:
    // store only a non-reversible SHA-256 digest (never plaintext CPF) and avoid blocking guardian creation.
    return {
      encrypted: null,
      hmacHash: crypto.createHash('sha256').update(digits).digest('hex'),
      vaultConfigured: false,
    };
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const ciphertext = Buffer.concat([cipher.update(digits, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format stored in BYTEA: [12 bytes IV][16 bytes AuthTag][N bytes Ciphertext]
  const encrypted = Buffer.concat([iv, authTag, ciphertext]);
  const hmacHash = crypto.createHmac('sha256', hmacKey).update(digits).digest('hex');

  return { encrypted, hmacHash, vaultConfigured: true };
}

export function computeCpfHmac(rawCpf: string): string {
  const digits = normalizeCpf(rawCpf);
  const hmacKey = parseHexKey(env.LGPD_CPF_HMAC_KEY, 'LGPD_CPF_HMAC_KEY');
  return crypto.createHmac('sha256', hmacKey).update(digits).digest('hex');
}

export function sha256Hex(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}
