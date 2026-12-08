import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const AuthContext = createContext(null);

const STORAGE_KEY = 'medislot_auth';

const getTokenExpiryMs = (jwtToken) => {
  try {
    const parts = String(jwtToken).split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
};

const readStoredAuth = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { user: null, token: null, role: null };
    const parsed = JSON.parse(raw);
    const expMs = parsed.token ? getTokenExpiryMs(parsed.token) : null;
    if (!parsed.token || !expMs || Date.now() >= expMs) {
      localStorage.removeItem(STORAGE_KEY);
      return { user: null, token: null, role: null };
    }
    return {
      user: parsed.user || null,
      token: parsed.token,
      role: parsed.user?.role || parsed.role || null,
    };
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return { user: null, token: null, role: null };
  }
};

export const AuthProvider = ({ children }) => {
  const initial = readStoredAuth();
  const [user, setUser] = useState(initial.user);
  const [token, setToken] = useState(initial.token);
  const [role, setRole] = useState(initial.role);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    setRole(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const login = useCallback((userData, jwtToken) => {
    const userRole = userData?.role || null;
    setUser(userData);
    setToken(jwtToken);
    setRole(userRole);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: userData, token: jwtToken, role: userRole })
    );
  }, []);

  // Auto-logout on token expiration and synchronize auth across browser tabs
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== STORAGE_KEY) return;
      const next = readStoredAuth();
      setUser(next.user);
      setToken(next.token);
      setRole(next.role);
    };
    window.addEventListener('storage', handleStorage);

    let expiryTimer = null;
    if (token) {
      const expMs = getTokenExpiryMs(token);
      if (!expMs || Date.now() >= expMs) {
        logout();
      } else {
        expiryTimer = setTimeout(logout, expMs - Date.now());
      }
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (expiryTimer) clearTimeout(expiryTimer);
    };
  }, [token, logout]);

  return (
    <AuthContext.Provider value={{ user, token, role, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
};
