import axios from 'axios';
import { supabase } from './supabase.js';

// Empty VITE_API_URL means "same address", which Vite forwards to the backend during development.
export const http = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || ''}/api`, timeout: 30000 });

// Send the signed-in user's token with every request.
http.interceptors.request.use(async (config) => {
  const { data } = (await supabase?.auth.getSession()) ?? { data: {} };
  if (data.session) config.headers.Authorization = `Bearer ${data.session.access_token}`;
  return config;
});

// Show the backend's own message when there is one.
http.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(new Error(error.response?.data?.error || 'Cannot reach the server. Check that the backend is running.')),
);
