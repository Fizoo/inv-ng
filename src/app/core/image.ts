/** Стискає фото до JPEG data URL. Довша сторона не більша за maxSide. */
export async function resizeImage(file: File, maxSide: number, quality: number): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k));
    const h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('Немає canvas');
    ctx.drawImage(bmp, 0, 0, w, h);
    return c.toDataURL('image/jpeg', quality);
  } finally {
    bmp.close();
  }
}
