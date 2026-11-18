import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { saveReturnPath } from './returnPath';

export const FullScreenSpinner: React.FC<{ label?: string }> = ({ label = 'Загрузка…' }) => (
  <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F2F2F7] text-gray-500">
    <span className="w-8 h-8 rounded-full border-[3px] border-green-200 border-t-green-600 animate-spin" />
    <span className="text-sm">{label}</span>
  </div>
);

// Пускает на страницу только пользователя с заполненным профилем
export const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullScreenSpinner />;
  if (status === 'anonymous') {
    saveReturnPath(`${location.pathname}${location.search}`);
    return <Navigate to="/welcome" replace />;
  }
  if (status === 'onboarding') return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
};
