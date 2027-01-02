// All authentication goes through this file. Phase 3 swaps it for Supabase Auth.
import { getDb, saveDb } from '../demo/store.js';

const KEY = 'civicloop-session';
let memorySession = null;

const readSession = () => {
  try {
    return localStorage.getItem(KEY) || memorySession;
  } catch {
    return memorySession;
  }
};

const writeSession = (id) => {
  memorySession = id;
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    // Keep the in-memory session only.
  }
};

const safe = ({ password, ...user }) => user;

export const auth = {
  currentUser() {
    const user = getDb().users.find((u) => u.id === readSession());
    return user?.active ? safe(user) : null;
  },

  async login(email, password) {
    const user = getDb().users.find((u) => u.email === email.trim().toLowerCase());
    if (!user || user.password !== password) throw new Error('Incorrect email or password.');
    if (!user.active) throw new Error('This account has been deactivated.');
    writeSession(user.id);
    return safe(user);
  },

  async register({ name, phone, email, password }) {
    const db = getDb();
    const address = email.trim().toLowerCase();
    if (db.users.some((u) => u.email === address)) throw new Error('This email is already registered.');
    const user = { id: `c${Date.now()}`, name: name.trim(), phone, email: address, password, role: 'citizen', active: true };
    db.users.push(user);
    saveDb();
    writeSession(user.id);
    return safe(user);
  },

  async updateProfile({ name, phone }) {
    const user = getDb().users.find((u) => u.id === readSession());
    Object.assign(user, { name: name.trim(), phone });
    saveDb();
    return safe(user);
  },

  logout: () => writeSession(null),
};
