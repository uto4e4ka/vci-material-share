import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, apiFetch } from '../api/client';
import { AuthContext, type AuthStatus, type MeResponse } from './AuthContext';

interface AuthState {
  status: AuthStatus;
  me: MeResponse | null;
}

async function loadMe(): Promise<AuthState> {
  try {
    const me = await apiFetch<MeResponse>('/auth/me');
    if (me.user && typeof me.user.is_admin === 'boolean') {
      me.user.role = me.user.is_admin ? 'admin' : 'both';
    }
    return { status: me.registered ? 'authenticated' : 'onboarding', me };
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      console.error('Не удалось получить текущего пользователя', error);
    }
    return { status: 'anonymous', me: null };
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({ status: 'loading', me: null });

  const refresh = useCallback(async (): Promise<AuthStatus> => {
    const next = await loadMe();
    setState(next);
    return next.status;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch<void>('/auth/logout', { method: 'POST' });
    } finally {
      setState({ status: 'anonymous', me: null });
    }
  }, []);

  // Первичная проверка сессии при загрузке приложения
  useEffect(() => {
    let cancelled = false;
    loadMe().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(
    () => ({ status: state.status, me: state.me, refresh, logout }),
    [state, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
