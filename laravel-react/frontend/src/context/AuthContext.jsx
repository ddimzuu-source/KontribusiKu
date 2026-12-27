import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!getToken()) {
      setReady(true);
      return;
    }
    api('GET', '/auth/me')
      .then((r) => alive && setUser(r.user))
      .catch(() => setToken(null))
      .finally(() => alive && setReady(true));
    return () => { alive = false; };
  }, []);

  const login = async (email, password) => {
    const r = await api('POST', '/auth/login', { email, password });
    setToken(r.token);
    setUser(r.user);
  };

  const register = async (form) => {
    const r = await api('POST', '/auth/register', form);
    setToken(r.token);
    setUser(r.user);
  };

  const logout = async () => {
    try {
      await api('POST', '/auth/logout');
    } catch {
      /* abaikan */
    }
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
