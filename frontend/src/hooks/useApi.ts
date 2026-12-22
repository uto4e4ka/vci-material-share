import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { saveReturnPath } from '../auth/returnPath';
import { useSitesContext } from '../context/SitesContext';

export function useApiFailure() {
  const navigate = useNavigate();
  const { expireSession } = useAuth();
  return useCallback((error: unknown) => {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        saveReturnPath(window.location.pathname + window.location.search);
        expireSession?.();
        navigate('/welcome', { replace: true });
        return 'Переход ко входу…';
      }
      if (error.status === 403) return 'Нет доступа';
      const body = error.body as { detail?: string; message?: string; fields?: Record<string, string> } | null;
      const fields = Object.values(body?.fields ?? {}).filter(value => typeof value === 'string').join(' ');
      return fields || body?.message || body?.detail || error.message;
    }
    return 'Не удалось получить ответ сервера. Повторите попытку.';
  }, [expireSession, navigate]);
}

function headers(id: string | null) {
  return id ? { 'X-Organization-Id': id } : undefined;
}

export function asList<T>(value: unknown): T[] {
  const items = value && typeof value === 'object' && 'items' in value ? value.items : value;
  if (!Array.isArray(items) || items.some(item => !item || typeof item !== 'object')) throw new Error('Некорректный список');
  return items;
}

type Loader = (path: string, signal: AbortSignal, organizationId: string | null) => Promise<unknown>;

const get: Loader = (path, signal, organizationId) => apiFetch(path, { signal, headers: headers(organizationId) });

export function useQuery<T>(path: string, parse?: (data: unknown) => T, delay = 0, loader: Loader = get) {
  const { organizationId } = useSitesContext();
  const failure = useApiFailure();
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([organizationId, path, revision]);
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const value = await loader(path, signal, organizationId);
        if (value == null) throw new Error('Пустой ответ');
        const data = parse ? parse(value) : value as T;
        if (!signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!signal.aborted) setResult({ key, error: failure(error) });
      }
    }
    const timer = window.setTimeout(load, delay);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key, organizationId, path, failure, parse, delay, loader]);

  const current = result?.key === key ? result : undefined;
  return { data: current?.data, error: current?.error, retry: () => setRevision(n => n + 1) };
}

export function useList<T>(path: string, delay = 0) {
  return useQuery<T[]>(path, asList<T>, delay);
}

export function useMutation() {
  const { organizationId } = useSitesContext();
  const failure = useApiFailure();
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => request.current?.abort(), []);

  async function send<T = void>(path: string, body: unknown, success: (value: T) => void, method = 'POST') {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const value = await apiFetch<T>(path, {
        method, body: JSON.stringify(body), headers: headers(organizationId), signal: controller.signal,
      });
      if (!controller.signal.aborted) success(value);
    } catch (error) {
      if (!controller.signal.aborted) setError(failure(error));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return { send, busy, error, clearError: () => setError('') };
}

export function useContextGuard(dirty: boolean, busy: boolean) {
  const { beforeContextChangeRef } = useSitesContext();
  useEffect(() => {
    if (!beforeContextChangeRef) return;
    beforeContextChangeRef.current = () => !busy && (!dirty || window.confirm('При смене контекста данные формы будут потеряны. Продолжить?'));
    return () => { beforeContextChangeRef.current = null; };
  }, [beforeContextChangeRef, dirty, busy]);
}
