import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const AuthContext = createContext(null);

/**
 * Decodes the payload of a JWT token without any external library.
 * Returns null if the token is invalid.
 */
function decodeJwtPayload(token) {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    // Replace URL-safe chars and pad to a multiple of 4
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonPayload = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('tw_token'));
  const [user, setUser] = useState(() => {
    const t = localStorage.getItem('tw_token');
    return t ? decodeJwtPayload(t) : null;
  });
  const navigate = useNavigate();

  const login = useCallback((newToken, userObj) => {
    localStorage.setItem('tw_token', newToken);
    setToken(newToken);
    setUser(userObj ?? decodeJwtPayload(newToken));
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('tw_token');
    setToken(null);
    setUser(null);
    navigate('/login');
  }, [navigate]);

  // Keep state in sync if the token changes in another tab
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'tw_token') {
        if (e.newValue) {
          setToken(e.newValue);
          setUser(decodeJwtPayload(e.newValue));
        } else {
          setToken(null);
          setUser(null);
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
