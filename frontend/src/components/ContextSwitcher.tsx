import React from 'react';
import { useAuth } from '../auth/AuthContext';
import { menuRoleFromAuth } from '../config/nav';
import { setOrganizationId, useOrganizationId } from '../context/organization';

export const ContextSwitcher: React.FC<{ className?: string }> = ({ className }) => {
  const { me } = useAuth();
  const organizationId = useOrganizationId();
  if (menuRoleFromAuth(me?.user?.role) !== 'user') return null;

  return (
    <select
      className={className}
      aria-label="Контекст"
      value={organizationId ?? 'personal'}
      onChange={(event) => {
        const value = event.target.value;
        setOrganizationId(value === 'personal' ? null : value);
      }}
    >
      <option value="personal">Личный</option>
    </select>
  );
};
