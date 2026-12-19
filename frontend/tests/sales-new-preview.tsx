// Изолированный стенд мастера /sales/new. Не подключается к entry приложения.
import { useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ApiError } from '../src/api/client';
import { AuthContext } from '../src/auth/AuthContext';
import { SitesContext } from '../src/context/SitesContext';
import { getActiveNavId } from '../src/config/nav';
import { SalesNewPage } from '../src/pages/SalesNewPage';
import { SalesPage } from '../src/pages/SalesPage';
import { loadMockFreeWarehouseItems, mockCreateLot, mockCreateRemoval } from '../src/data/mockLotCreate';
import { loadMockSales } from '../src/data/mockSales';
import type { CreateLotSaver, CreateRemovalSaver, FreeItemsLoader } from '../src/api/sales';
import '../src/index.css';

function previewFreeLoader(scenario: string): FreeItemsLoader {
  return async (context, signal) => {
    if (scenario === 'error') throw new Error('Preview failure');
    if (scenario === 'forbidden') throw new ApiError(403, { message: 'Нет доступа' });
    if (scenario === 'empty') return [];
    return loadMockFreeWarehouseItems(context, signal);
  };
}

function previewSave(scenario: string): CreateLotSaver {
  return async (context, body, signal) => {
    if (scenario === 'conflict') {
      throw new ApiError(409, { message: 'Позиция уже выставлена в другой продаже' });
    }
    return mockCreateLot(context, body, signal);
  };
}

function previewSaveRemoval(scenario: string): CreateRemovalSaver {
  return async (context, body, signal) => {
    if (scenario === 'conflict') {
      throw new ApiError(409, { message: 'Позиция уже выставлена в другой продаже' });
    }
    return mockCreateRemoval(context, body, signal);
  };
}

function PreviewPage() {
  const [scenario, setScenario] = useState('ready');
  const [organizationId, selectOrganization] = useState<string | null>(null);
  const beforeContextChangeRef = useRef<(() => boolean) | null>(null);
  const location = useLocation();
  const loadFreeItems = useMemo(() => previewFreeLoader(scenario), [scenario]);
  const saveLot = useMemo(() => previewSave(scenario), [scenario]);
  const saveRemoval = useMemo(() => previewSaveRemoval(scenario), [scenario]);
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
          selectOrganization: (id) => {
            if (beforeContextChangeRef.current && !beforeContextChangeRef.current()) return;
            selectOrganization(id);
          },
          organizations: [{ id: 'fictional-org', name: 'Учебная организация' }],
          organizationsLoading: false,
          organizationsError: false,
          beforeContextChangeRef,
          retryOrganizations: () => {},
        }}
      >
        <header className="flex flex-wrap gap-4 border-b bg-white p-4">
          <label>
            Сценарий{' '}
            <select aria-label="Сценарий" value={scenario} onChange={(event) => setScenario(event.target.value)}>
              <option value="ready">Мастер лота</option>
              <option value="empty">Нет свободных</option>
              <option value="error">Ошибка загрузки</option>
              <option value="forbidden">Нет доступа</option>
              <option value="conflict">409 конфликт</option>
              <option value="admin">Администратор</option>
              <option value="blocked">Блокировка</option>
            </select>
          </label>
          <label>
            Контекст{' '}
            <select
              aria-label="Контекст"
              value={organizationId ?? ''}
              onChange={(event) => {
                const next = event.target.value || null;
                if (beforeContextChangeRef.current && !beforeContextChangeRef.current()) {
                  event.target.value = organizationId ?? '';
                  return;
                }
                selectOrganization(next);
              }}
            >
              <option value="">Личный</option>
              <option value="fictional-org">Учебная организация</option>
            </select>
          </label>
          <output>{getActiveNavId(location.pathname)}</output>
        </header>
        <Routes>
          <Route
            path="/sales/new"
            element={<SalesNewPage key={scenario} loadFreeItems={loadFreeItems} saveLot={saveLot} saveRemoval={saveRemoval} />}
          />
          <Route path="/sales" element={<SalesPage loadSales={loadMockSales} />} />
        </Routes>
      </SitesContext.Provider>
    </AuthContext.Provider>
  );
}

export function Preview() {
  return (
    <MemoryRouter
      initialEntries={[
        {
          pathname: '/sales/new',
          state: {
            selectedItemIds: [
              'fictional-preview-user-brick',
              'fictional-preview-user-cement',
            ],
          },
        },
      ]}
    >
      <PreviewPage />
    </MemoryRouter>
  );
}

createRoot(document.getElementById('root')!).render(<Preview />);
