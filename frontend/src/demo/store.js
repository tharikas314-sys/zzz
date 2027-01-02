// A tiny "database" kept in the browser. Phase 2 replaces it with Supabase.
import { createSeed } from './seed.js';

const KEY = 'civicloop-demo-db';
const listeners = new Set();
let db = null;

export function getDb() {
  if (db) return db;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.version === 1) db = saved;
  } catch {
    // Storage is blocked or damaged: fall back to fresh demo data.
  }
  if (!db) {
    db = createSeed();
    persist();
  }
  return db;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    console.warn('Browser storage is full or blocked. Changes last only until you reload.');
  }
}

export function saveDb() {
  persist();
  listeners.forEach((listener) => listener());
}

export function resetDb() {
  db = createSeed();
  saveDb();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Keeps two open tabs in step (stands in for Supabase Realtime).
window.addEventListener('storage', (event) => {
  if (event.key !== KEY) return;
  db = null;
  listeners.forEach((listener) => listener());
});
