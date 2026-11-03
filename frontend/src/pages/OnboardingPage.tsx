import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ApiError, apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { FullScreenSpinner } from '../auth/RequireAuth';
import { consumeReturnPath, peekReturnPath } from '../auth/returnPath';

type Role = 'BUYER' | 'SELLER' | 'BOTH';

const ROLES: { value: Role; label: string }[] = [
  { value: 'BOTH', label: 'Покупаю и продаю' },
  { value: 'BUYER', label: 'Только покупаю' },
  { value: 'SELLER', label: 'Только продаю' },
];

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none focus:border-green-500';

// Второй шаг регистрации: аккаунт в Keycloak уже есть, создаём профиль в нашей БД (POST /auth/register)
export const OnboardingPage: React.FC = () => {
  const { status, me, refresh, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(me?.name ?? '');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState<Role>('BOTH');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'loading') return <FullScreenSpinner />;
  if (status === 'anonymous') return <Navigate to="/welcome" replace />;
  if (status === 'authenticated') return <Navigate to={peekReturnPath() ?? '/'} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim(),
          company_name: companyName.trim() || null,
          role,
        }),
      });
      await refresh();
      navigate(consumeReturnPath(), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.body && typeof err.body === 'object' && 'fields' in err.body) {
        setFieldErrors(err.body.fields as Record<string, string>);
      } else {
        setError(err instanceof Error ? err.message : 'Не удалось сохранить профиль');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F2F2F7] px-4 py-10">
      <form
        onSubmit={submit}
        className="w-full max-w-[460px] rounded-3xl border border-gray-200 bg-white p-8 flex flex-col gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Почти готово</h1>
          <p className="mt-1 text-sm text-gray-500">
            Заполните профиль, чтобы начать работу{me?.email ? ` · ${me.email}` : ''}
          </p>
        </div>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
          ФИО
          <input className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          {fieldErrors.fullName && <span className="text-xs text-red-600">{fieldErrors.fullName}</span>}
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
          Телефон
          <input
            className={inputClass}
            type="tel"
            placeholder="+7 900 000-00-00"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          {fieldErrors.phone && <span className="text-xs text-red-600">{fieldErrors.phone}</span>}
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
          Компания <span className="font-normal text-gray-400">необязательно</span>
          <input className={inputClass} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-medium text-gray-700">Как вы будете пользоваться сервисом</legend>
          {ROLES.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="radio"
                name="role"
                value={option.value}
                checked={role === option.value}
                onChange={() => setRole(option.value)}
                className="accent-green-600"
              />
              {option.label}
            </label>
          ))}
        </fieldset>

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 rounded-xl bg-green-600 px-4 py-3 text-[15px] font-semibold text-white hover:bg-green-700 disabled:opacity-60"
        >
          {submitting ? 'Сохраняем…' : 'Продолжить'}
        </button>
        <button type="button" onClick={() => void logout()} className="text-sm text-gray-500 hover:text-gray-700">
          Выйти из аккаунта
        </button>
      </form>
    </div>
  );
};
