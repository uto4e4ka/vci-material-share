import React from 'react';
import { Navigate } from 'react-router-dom';
import logo from '../assets/logo_main.png';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { peekReturnPath } from '../auth/returnPath';
import { FullScreenSpinner } from '../auth/RequireAuth';

// Стартовая страница для неавторизованных: ведёт на вход или регистрацию в Keycloak
export const WelcomePage: React.FC = () => {
  const { status } = useAuth();

  if (status === 'loading') return <FullScreenSpinner />;
  if (status === 'authenticated') return <Navigate to={peekReturnPath() ?? '/'} replace />;
  if (status === 'onboarding') return <Navigate to="/onboarding" replace />;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F2F2F7] px-4">
      <div className="w-full max-w-[420px] rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <img src={logo} alt="" className="mx-auto h-16 w-16 object-contain" />
        <h1 className="mt-4 text-2xl font-bold text-gray-900">MaterialShare</h1>
        <p className="mt-2 text-sm text-gray-500">
          Шеринг остатков строительных материалов: выставляйте излишки и находите нужное поблизости
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => redirectToKeycloak('login')}
            className="rounded-xl bg-green-600 px-4 py-3 text-[15px] font-semibold text-white hover:bg-green-700"
          >
            Войти
          </button>
          <button
            type="button"
            onClick={() => redirectToKeycloak('register')}
            className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-[15px] font-semibold text-gray-900 hover:bg-gray-50"
          >
            Зарегистрироваться
          </button>
        </div>
      </div>
    </div>
  );
};
