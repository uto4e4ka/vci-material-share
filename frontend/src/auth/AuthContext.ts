import { createContext, useContext } from 'react';

export interface CurrentUser {
  is_admin?: boolean;
  blocked_at?: string | null;
  blocked_reason?: string | null;
  id: string;
  keycloak_id: string;
  role: 'seller' | 'buyer' | 'both' | 'admin';
  phone: string;
  email: string;
  full_name: string;
  company_name: string | null;
  created_at: string;
}

// Ответ GET /api/v1/auth/me
export interface MeResponse {
  email: string | null;
  name: string | null;
  registered: boolean;
  user: CurrentUser | null;
}

// loading — ещё не знаем; anonymous — не вошёл;
// onboarding — вошёл через Keycloak, но не заполнил профиль; authenticated — всё готово
export type AuthStatus = 'loading' | 'anonymous' | 'onboarding' | 'authenticated';

export interface AuthContextValue {
  status: AuthStatus;
  me: MeResponse | null;
  refresh: () => Promise<AuthStatus>;
  expireSession?: () => void;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth должен использоваться внутри <AuthProvider>');
  }
  return value;
}
