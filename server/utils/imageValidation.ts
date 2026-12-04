import { ValidationError } from './errors.ts';

export const MAX_IMAGE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB raw upload
export const MAX_STORED_IMAGE_BYTES = 512 * 1024; // 512 KB stored data URI binary limit

export type AllowedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export function detectImageMimeFromBuffer(buf: Buffer): AllowedImageMime | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function bufferToValidatedImageDataUri(buf: Buffer): string {
  if (!buf || buf.length === 0) {
    throw new ValidationError('Arquivo de imagem vazio.', 'EMPTY_IMAGE_FILE');
  }
  if (buf.length > MAX_STORED_IMAGE_BYTES) {
    throw new ValidationError(
      'Imagem excede o tamanho máximo armazenável (512 KB após otimização). Envie uma foto menor.',
      'IMAGE_TOO_LARGE',
    );
  }

  const detectedMime = detectImageMimeFromBuffer(buf);
  if (!detectedMime) {
    throw new ValidationError(
      'Formato de imagem inválido. Utilize apenas arquivos reais PNG, JPEG ou WebP.',
      'INVALID_IMAGE_SIGNATURE',
    );
  }

  return `data:${detectedMime};base64,${buf.toString('base64')}`;
}

export function validateImageStorageValue(
  rawValue: string | null | undefined,
): string | null {
  if (rawValue === null || rawValue === undefined) return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('data:')) {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(trimmed);
    if (!match) {
      throw new ValidationError(
        'Imagem inválida. Utilize apenas PNG, JPEG ou WebP em base64.',
        'INVALID_IMAGE_DATA_URI',
      );
    }
    const declaredMime = match[1].toLowerCase() as AllowedImageMime;
    const base64Body = match[2];
    const decoded = Buffer.from(base64Body, 'base64');
    if (decoded.length === 0 || decoded.length > MAX_STORED_IMAGE_BYTES) {
      throw new ValidationError(
        'Imagem excede o limite permitido de 512 KB.',
        'IMAGE_TOO_LARGE',
      );
    }
    const detectedMime = detectImageMimeFromBuffer(decoded);
    if (!detectedMime || detectedMime !== declaredMime) {
      throw new ValidationError(
        'Assinatura binária da imagem não corresponde ao formato informado.',
        'INVALID_IMAGE_SIGNATURE',
      );
    }
    return `data:${detectedMime};base64,${decoded.toString('base64')}`;
  }

  if (trimmed.startsWith('/assets/') && !trimmed.includes('..') && trimmed.length <= 500) {
    return trimmed;
  }

  if (trimmed.length <= 500) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      // Fall through to error
    }
  }

  throw new ValidationError(
    'Referência de imagem inválida. Faça upload de um arquivo PNG, JPEG ou WebP.',
    'INVALID_IMAGE_REFERENCE',
  );
}
