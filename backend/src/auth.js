import { HttpError } from './errors.js';
import { db, must } from './supabase.js';

// Checks the Supabase access token (JWT), then loads the account's role from the database.
export async function authenticate(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new HttpError(401, 'Please sign in.');
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Your session has expired. Please sign in again.');
  const profile = await must(db.from('profiles').select('*').eq('id', data.user.id).maybeSingle());
  if (!profile) throw new HttpError(403, 'No profile exists for this account.');
  if (!profile.is_active) throw new HttpError(403, 'This account has been deactivated.');
  req.user = {
    id: profile.id,
    name: profile.full_name,
    phone: profile.phone || '',
    email: data.user.email,
    role: profile.role,
    departmentId: profile.department_id,
  };
  next();
}

export const allow = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'You do not have permission to do this.');
  next();
};
