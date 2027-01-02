export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_BYTES = 5 * 1024 * 1024;

// Draws an image or video frame onto a canvas no larger than 1280px and returns a JPEG.
export function toJpeg(source, width, height) {
  const scale = Math.min(1, 1280 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75);
}

export async function compressFile(file) {
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error(`${file.name}: only JPEG, PNG or WebP is allowed.`);
  if (file.size > MAX_BYTES) throw new Error(`${file.name}: larger than 5 MB.`);
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name}: this is not a readable image.`);
  });
  return toJpeg(bitmap, bitmap.width, bitmap.height);
}
