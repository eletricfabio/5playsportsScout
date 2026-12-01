import crypto from 'node:crypto';
import { env } from '../config/env.ts';
import { ServiceUnavailableError, ValidationError } from './errors.ts';

function parseHexKey(rawKey: string, label: string): Buffer {
  const cleaned = rawKey.trim();
  if (!cleaned || cleaned.includes('REPLACE_WITH')) {
    throw new ServiceUnavailableError(
      `Chave criptográfica ${label} não configurada no ambiente para proteção de PII (LGPD).`,
      'LGPD_CRYPTO_NOT_CONFIGURED',
    );
  }
  const buf = Buffer.from(cleaned, 'hex');
  if (buf.length !== 32) {
    throw new ServiceUnavailableError(
      `Chave criptográfica ${label} deve possuir 32 bytes (64 caracteres hexadecimais).`,
      'LGPD_CRYPTO_INVALID_KEY',
    );
  }
  return buf;
}

export function normalizeCpf(rawCpf: string): string {
  const digits = rawCpf.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    throw new ValidationError('CPF inválido para criptografia LGPD.');
  }
  return digits;
}

export function encryptCpf(rawCpf: string): { encrypted: Buffer; hmacHash: string } {
  const digits = normalizeCpf(rawCpf);
  const aesKey = parseHexKey(env.LGPD_CPF_ENCRYPTION_KEY, 'LGPD_CPF_ENCRYPTION_KEY');
  const hmacKey = parseHexKey(env.LGPD_CPF_HMAC_KEY, 'LGPD_CPF_HMAC_KEY');

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const ciphertext = Buffer.concat([cipher.update(digits, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format stored in BYTEA: [12 bytes IV][16 bytes AuthTag][N bytes Ciphertext]
  const encrypted = Buffer.concat([iv, authTag, ciphertext]);
  const hmacHash = crypto.createHmac('sha256', hmacKey).update(digits).digest('hex');

  return { encrypted, hmacHash };
}

export function computeCpfHmac(rawCpf: string): string {
  const digits = normalizeCpf(rawCpf);
  const hmacKey = parseHexKey(env.LGPD_CPF_HMAC_KEY, 'LGPD_CPF_HMAC_KEY');
  return crypto.createHmac('sha256', hmacKey).update(digits).digest('hex');
}

export function sha256Hex(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}
