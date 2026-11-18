import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { consumeState } from '../auth/keycloak';
import { consumeReturnPath } from '../auth/returnPath';
import { FullScreenSpinner } from '../auth/RequireAuth';

// Сюда Keycloak возвращает пользователя после входа или регистрации.
// Код отдаём бэкенду, он обменивает его на токены и ставит httpOnly-cookie.
export const CallbackPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [error, setError] = useState<string | null>(null);
  // Код одноразовый: в StrictMode эффект запускается дважды, второй обмен Keycloak отклонит
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const fail = (message: string) => setError(message);

    const keycloakError = params.get('error');
    if (keycloakError) {
      fail(params.get('error_description') ?? 'Keycloak отклонил вход');
      return;
    }

    const code = params.get('code');
    if (!code || !consumeState(params.get('state'))) {
      fail('Ссылка входа устарела или повреждена. Попробуйте войти ещё раз.');
      return;
    }

    (async () => {
      try {
        await apiFetch<void>(`/auth/callback?code=${encodeURIComponent(code)}`, { method: 'POST' });
        const status = await refresh();
        navigate(status === 'onboarding' ? '/onboarding' : consumeReturnPath(), { replace: true });
      } catch {
        fail('Не удалось завершить вход. Попробуйте ещё раз.');
      }
    })();
  }, [params, navigate, refresh]);

  if (!error) return <FullScreenSpinner label="Входим…" />;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F2F2F7] px-4">
      <div className="w-full max-w-[420px] rounded-3xl border border-gray-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-gray-900">Вход не выполнен</h1>
        <p className="mt-2 text-sm text-gray-500">{error}</p>
        <Link
          to="/welcome"
          replace
          className="mt-6 inline-block rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700"
        >
          Вернуться ко входу
        </Link>
      </div>
    </div>
  );
};
