import { randomUUID } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import multer from 'multer';
import { HttpError } from './errors.js';
import { db, must } from './supabase.js';

const BUCKET = 'complaint-photos';
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const photos = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 3, fields: 12, fieldSize: 10000 },
}).array('photos', 3);

// Uploads the photos, runs save(paths), and removes the photos again if saving fails.
export async function withPhotos(files = [], save) {
  if (!files.length) throw new HttpError(400, 'Add at least one photograph.');
  // Look at the file contents: a renamed file or a false content type is not trusted.
  const checked = await Promise.all(files.map(async (file) => {
    const type = await fileTypeFromBuffer(file.buffer);
    if (!TYPES.includes(type?.mime)) throw new HttpError(400, 'Only JPEG, PNG or WebP photos are allowed.');
    return { buffer: file.buffer, ...type };
  }));

  const paths = [];
  try {
    for (const file of checked) {
      const path = `uploads/${randomUUID()}.${file.ext}`;
      await must(db.storage.from(BUCKET).upload(path, file.buffer, { contentType: file.mime }));
      paths.push(path);
    }
    return await save(paths);
  } catch (error) {
    if (paths.length) await db.storage.from(BUCKET).remove(paths);
    throw error;
  }
}

// Short-lived links to private photos. Call only after checking the user may see them.
export async function signedUrls(paths) {
  if (!paths.length) return {};
  const data = await must(db.storage.from(BUCKET).createSignedUrls(paths, 3600));
  return Object.fromEntries(data.map((item) => [item.path, item.signedUrl]));
}
