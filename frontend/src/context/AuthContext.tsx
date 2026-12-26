import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import type { User } from '../types';
import { cacheTrustedContactsOffline } from '../utils/offlineDb';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  loading: true,
  login: () => {},
  logout: () => {},
  refreshUser: async () => {},
  setUser: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('safeher_token'));
  const [user, setUserState] = useState<User | null>(() => {
    const raw = localStorage.getItem('safeher_user');
    try {
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(true);

  const persistUser = (nextUser: User | null) => {
    setUserState(nextUser);
    if (nextUser) localStorage.setItem('safeher_user', JSON.stringify(nextUser));
    else localStorage.removeItem('safeher_user');
  };

  const syncContactsToOfflineCache = useCallback(async () => {
    try {
      const res = await api.get('/contacts');
      if (res.data?.contacts) {
        await cacheTrustedContactsOffline(res.data.contacts);
      }
    } catch {
      // Offline or unauthenticated
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem('safeher_token');
    if (!activeToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      persistUser(res.data.user);
      connectSocket(activeToken);
      await syncContactsToOfflineCache();
    } catch (err) {
      // Only clear credentials on explicit 401; preserve session when offline!
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 401) {
        localStorage.removeItem('safeher_token');
        setToken(null);
        persistUser(null);
        disconnectSocket();
      }
    } finally {
      setLoading(false);
    }
  }, [syncContactsToOfflineCache]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = (newToken: string, newUser: User) => {
    localStorage.setItem('safeher_token', newToken);
    setToken(newToken);
    persistUser(newUser);
    connectSocket(newToken);
    syncContactsToOfflineCache();
  };

  const logout = () => {
    api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('safeher_token');
    setToken(null);
    persistUser(null);
    disconnectSocket();
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, logout, refreshUser, setUser: persistUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
