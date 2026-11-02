import React from 'react';
import { useAuth } from '../auth/AuthContext';
import { menuRoleFromAuth } from '../config/nav';

export const ContextSwitcher: React.FC<{ className?: string }> = ({ className }) => {
  const { me } = useAuth();
  if (menuRoleFromAuth(me?.user?.role) !== 'user') return null;

  return (
    <select
      className={className}
      aria-label="Контекст"
      defaultValue="personal"
    >
      <option value="personal">Личный</option>
    </select>
  );
};
