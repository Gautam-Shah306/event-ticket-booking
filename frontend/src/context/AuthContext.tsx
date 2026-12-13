import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { createApiClient } from '../api/client';
import type { UserDto } from '../types/api';
import { AuthContext, type AuthContextValue } from './useAuth';

const STORAGE_KEY = 'etb_auth_session';

interface StoredSession {
  token: string;
  user: UserDto;
}

function readStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.token === 'string' && parsed.user && typeof parsed.user.id === 'string') {
      return { token: parsed.token, user: parsed.user };
    }
    return null;
  } catch {
    return null;
  }
}

export interface AuthProviderProps {
  children: ReactNode;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

export function AuthProvider({ children, apiBaseUrl, fetchImpl }: AuthProviderProps) {
  const [session, setSession] = useState<StoredSession | null>(() => readStoredSession());

  const persistSession = useCallback((next: StoredSession | null) => {
    setSession(next);
    if (next) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const logout = useCallback(() => {
    persistSession(null);
  }, [persistSession]);

  const token = session?.token ?? null;

  const api = useMemo(
    () =>
      createApiClient({
        baseUrl: apiBaseUrl,
        fetchImpl,
        getToken: () => token,
        onUnauthorized: logout,
      }),
    [apiBaseUrl, fetchImpl, token, logout],
  );

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      const res = await api.login(input);
      persistSession({ token: res.token, user: res.user });
    },
    [api, persistSession],
  );

  const register = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      const res = await api.register(input);
      persistSession({ token: res.token, user: res.user });
    },
    [api, persistSession],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token,
      isAuthenticated: Boolean(token),
      api,
      login,
      register,
      logout,
    }),
    [session?.user, token, api, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
