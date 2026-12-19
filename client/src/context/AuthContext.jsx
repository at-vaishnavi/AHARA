/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react';

const SESSION_KEY = 'ahara_preview_session';

const AuthContext = createContext({
  user: null,
  isAuthenticated: false,
  loginPreview: () => {},
  registerPreview: () => {},
  logout: () => {},
});

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredSession);

  const loginPreview = ({ email, role = 'Donor' }) => {
    const nextUser = {
      email,
      name: email.split('@')[0],
      role,
    };
    setUser(nextUser);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
    } catch {
      // Ignore storage quota errors
    }
  };

  const registerPreview = ({ email, fullName, role }) => {
    const nextUser = {
      email,
      name: fullName || email.split('@')[0],
      role,
    };
    setUser(nextUser);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
    } catch {
      // Ignore storage quota errors
    }
  };

  const logout = () => {
    setUser(null);
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loginPreview,
        registerPreview,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
