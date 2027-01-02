import multer from 'multer';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(error, req, res, next) {
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error instanceof ZodError) return res.status(400).json({ error: error.issues[0]?.message || 'Invalid input.' });
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 5 MB or less.' : 'Upload at most 3 photos.' });
  }
  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') return res.status(400).json({ error: 'Invalid request.' });
  console.error(req.method, req.path, error.message || error);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
