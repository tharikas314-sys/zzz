import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';
import { HttpError } from './errors.js';

// This client bypasses Row Level Security, so every route must check permissions itself.
export const db = createClient(config.supabaseUrl, config.secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Error codes raised on purpose by our SQL functions carry messages that are safe to show.
const SAFE = { P0001: 400, CL403: 403, CL404: 404 };

export async function must(request) {
  const { data, error } = await request;
  if (!error) return data;
  if (SAFE[error.code]) throw new HttpError(SAFE[error.code], error.message);
  if (error.code === '23505') throw new HttpError(409, 'This already exists.');
  throw error; // unexpected: logged, and the user sees a general message
}

export const rpc = (name, args) => must(db.rpc(name, args));
