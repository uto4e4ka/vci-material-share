import React, { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { allowSiteFormContextChange } from './siteFormContextGuard';
import { menuRoleFromAuth } from '../config/nav';

export const ContextSwitcher: React.FC<{ className?: string }> = ({ className }) => {
  const { me } = useAuth();
  const [value, setValue] = useState('personal');
  if (menuRoleFromAuth(me?.user?.role) !== 'user') return null;

  const changeContext = (next: string) => {
    if (next === value) return;
    if (!allowSiteFormContextChange(next)) return;
    setValue(next);
  };

  return (
    <select
      className={className}
      aria-label="Контекст"
      value={value}
      onChange={(event) => changeContext(event.target.value)}
    >
      <option value="personal">Личный</option>
    </select>
  );
};
