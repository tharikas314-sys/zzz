const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. Copy backend/.env.example to backend/.env and fill it in.`);
  return value;
};

export const config = {
  port: Number(process.env.PORT) || 4000,
  supabaseUrl: required('SUPABASE_URL'),
  secretKey: required('SUPABASE_SERVICE_ROLE_KEY'),
  origins: (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim().replace(/\/$/, '')),
  production: process.env.NODE_ENV === 'production',
};

if (config.secretKey.startsWith('sb_publishable_')) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY holds the publishable key. Use the SECRET key (sb_secret_...).');
}
