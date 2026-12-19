/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { TOKEN_KEY } from '../services/api';

const AuthContext = createContext({
  user: null,
  isAuthenticated: false,
  authLoading: false,
  login: async () => ({}),
  register: async () => ({}),
  logout: () => {},
  refreshUser: async () => null,
});

function hasStoredToken() {
  try {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(hasStoredToken);

  const refreshUser = useCallback(async () => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) {
        setUser(null);
        setAuthLoading(false);
        return null;
      }

      const { data } = await api.get('/auth/me');
      setUser(data.user || null);
      return data.user || null;
    } catch {
      try {
        localStorage.removeItem(TOKEN_KEY);
      } catch {
        // Ignore storage errors
      }
      setUser(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const token = localStorage.getItem(TOKEN_KEY);
        if (!token) {
          if (active) {
            setUser(null);
            setAuthLoading(false);
          }
          return;
        }

        const { data } = await api.get('/auth/me');
        if (active) {
          setUser(data.user || null);
        }
      } catch {
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {
          // Ignore storage errors
        }
        if (active) setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const login = async ({ email, password }) => {
    const { data } = await api.post('/auth/login', { email, password });
    try {
      localStorage.setItem(TOKEN_KEY, data.token);
    } catch {
      // Ignore storage errors
    }
    setUser(data.user);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    try {
      localStorage.setItem(TOKEN_KEY, data.token);
    } catch {
      // Ignore storage errors
    }
    setUser(data.user);
    return data;
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        authLoading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
