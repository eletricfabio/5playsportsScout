const SAFE_IMAGE_DATA_URI_RE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i;

export function resolveSafeImageSrc(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (SAFE_IMAGE_DATA_URI_RE.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Invalid URL
  }
  return null;
}

export async function prepareCompressedImageUpload(
  file: File,
  options?: { maxDimension?: number; quality?: number },
): Promise<{ file: File; dataUrl: string }> {
  const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
  if (!allowedTypes.has(file.type.toLowerCase())) {
    throw new Error('Formato não suportado. Envie uma imagem PNG, JPEG ou WebP.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('A imagem selecionada excede 6 MB. Escolha um arquivo menor.');
  }

  const maxDim = options?.maxDimension ?? 320;
  const quality = options?.quality ?? 0.86;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Navegador não suporta processamento de imagem.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outputMime = file.type.toLowerCase() === 'image/png' ? 'image/png' : 'image/webp';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Falha ao comprimir a imagem.'));
        },
        outputMime,
        quality,
      );
    });

    const finalBlob =
      blob.size > 380 * 1024
        ? await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (b) => (b ? resolve(b) : reject(new Error('Falha ao comprimir a imagem.'))),
              'image/jpeg',
              0.8,
            );
          })
        : blob;

    const ext =
      finalBlob.type === 'image/png' ? 'png' : finalBlob.type === 'image/webp' ? 'webp' : 'jpg';
    const compressedFile = new File([finalBlob], `upload.${ext}`, { type: finalBlob.type });

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Falha ao gerar pré-visualização da imagem.'));
      reader.readAsDataURL(compressedFile);
    });

    return { file: compressedFile, dataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
