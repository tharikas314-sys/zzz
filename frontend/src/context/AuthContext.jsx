import { createContext, useContext, useState } from 'react';
import { auth } from '../services/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => auth.currentUser());

  const value = {
    user,
    login: async (email, password) => {
      const next = await auth.login(email, password);
      setUser(next);
      return next;
    },
    register: async (details) => setUser(await auth.register(details)),
    updateProfile: async (details) => setUser(await auth.updateProfile(details)),
    logout: () => {
      auth.logout();
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
