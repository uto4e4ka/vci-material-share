// Изолированный стенд. Не подключается к entry приложения и не подменяет /api.
import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ApiError } from '../src/api/client';
import { AuthContext } from '../src/auth/AuthContext';
import { SitesContext } from '../src/context/SitesContext';
import { getActiveNavId } from '../src/config/nav';
import { SalesPage } from '../src/pages/SalesPage';
import { SalesNewPage } from '../src/pages/SalesNewPage';
import { filterMockSales, loadMockSales, mockSales, sortSales, type SalesLoader } from '../src/data/mockSales';
import '../src/index.css';

function previewLoader(scenario: string): SalesLoader {
  let failed = false;
  return async (context, query, signal) => {
    if (scenario === 'error' && !failed) {
      failed = true;
      throw new Error('Preview failure');
    }
    if (scenario === 'forbidden') throw new ApiError(403, { message: 'Нет доступа' });
    if (scenario === 'empty') return [];
    const items = await loadMockSales(context, query, signal);
    if (scenario === 'empty-filter') {
      return sortSales(filterMockSales(mockSales(context), { sale_type: 'removal', status: 'all' }));
    }
    return items;
  };
}

function PreviewPage() {
  const [scenario, setScenario] = useState('ready');
  const [organizationId, selectOrganization] = useState<string | null>(null);
  const location = useLocation();
  const loader = useMemo(() => previewLoader(scenario), [scenario]);
  const user = {
    id: 'fictional-preview-user',
    keycloak_id: 'fictional-keycloak',
    is_admin: scenario === 'admin',
    role: scenario === 'admin' ? ('admin' as const) : ('both' as const),
    phone: '',
    email: '',
    full_name: 'Учебный пользователь',
    company_name: null,
    created_at: '',
    blocked_at: scenario === 'blocked' ? '2026-11-01' : null,
    blocked_reason: 'Учебная причина блокировки',
  };

  return (
    <AuthContext.Provider
      value={{
        status: 'authenticated',
        me: { registered: true, email: '', name: '', user },
        refresh: async () => 'authenticated',
        logout: async () => {},
      }}
    >
      <SitesContext.Provider
        value={{
          organizationId,
          selectOrganization,
          organizations: [],
          organizationsLoading: false,
          organizationsError: false,
          retryOrganizations: () => {},
        }}
      >
        <header className="flex flex-wrap gap-4 border-b bg-white p-4">
          <label>
            Сценарий{' '}
            <select aria-label="Сценарий" value={scenario} onChange={(event) => setScenario(event.target.value)}>
              <option value="ready">Таблица</option>
              <option value="empty">Пусто</option>
              <option value="empty-filter">Пусто по фильтру</option>
              <option value="error">Ошибка и повтор</option>
              <option value="forbidden">Нет доступа</option>
              <option value="admin">Администратор</option>
              <option value="blocked">Блокировка</option>
            </select>
          </label>
          <label>
            Контекст{' '}
            <select
              aria-label="Контекст"
              value={organizationId ?? ''}
              onChange={(event) => selectOrganization(event.target.value || null)}
            >
              <option value="">Личный</option>
              <option value="fictional-org">Учебная организация</option>
            </select>
          </label>
          <output>{getActiveNavId(location.pathname)}</output>
        </header>
        <Routes>
          <Route path="/sales" element={<SalesPage key={scenario} loadSales={loader} />} />
          <Route path="/sales/new" element={<SalesNewPage />} />
          <Route path="/sales/:id" element={<h1 className="p-6">Карточка продажи — заглушка</h1>} />
        </Routes>
      </SitesContext.Provider>
    </AuthContext.Provider>
  );
}

export function Preview() {
  return (
    <MemoryRouter initialEntries={['/sales']}>
      <PreviewPage />
    </MemoryRouter>
  );
}

createRoot(document.getElementById('root')!).render(<Preview />);
