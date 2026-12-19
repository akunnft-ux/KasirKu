export type ProcessedImage = {
  dataUrl: string;
  mime: string;
  bytes: number;
  width: number;
  height: number;
};

export function estimateBase64Bytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  return Math.floor((base64.length * 3) / 4);
}

export async function processImageToSquareWebp(
  sourceDataUrl: string,
  size = 360,
  quality = 0.7,
): Promise<ProcessedImage> {
  const img = await loadImage(sourceDataUrl);
  const side = Math.min(img.width, img.height);
  const sx = Math.floor((img.width - side) / 2);
  const sy = Math.floor((img.height - side) / 2);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

  let out = canvas.toDataURL('image/webp', quality);
  let mime = 'image/webp';
  if (!out.startsWith('data:image/webp')) {
    out = canvas.toDataURL('image/jpeg', quality);
    mime = 'image/jpeg';
  }
  return { dataUrl: out, mime, bytes: estimateBase64Bytes(out), width: size, height: size };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = src;
  });
}
