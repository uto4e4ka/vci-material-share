// Изолированный стенд карточки /sales/:id. Не подключается к entry приложения и не ходит в /api.
import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ApiError } from '../src/api/client';
import { parseSaleDetail } from '../src/api/salesEdit';
import type { SaleReadOptions } from '../src/api/salesEdit';
import { AuthContext } from '../src/auth/AuthContext';
import { SitesContext } from '../src/context/SitesContext';
import type { SalesContext } from '../src/data/mockSales';
import { SaleEditPage } from '../src/pages/SaleEditPage';
import '../src/index.css';

const ownerId = 'fictional-preview-user';

function raw(overrides: Record<string, unknown> = {}) {
  return {
    id: 'preview-116',
    kind: 'SELL',
    sale_type: 'LOT',
    status: 'ACTIVE',
    owner_user_id: ownerId,
    owner_org_id: null,
    created_by: ownerId,
    created_at: '2026-11-28T08:00:00Z',
    updated_at: '2026-11-28T08:00:00Z',
    pickup_available: true,
    delivery_available: true,
    has_deals: false,
    has_active_deals: false,
    deadline_at: '2026-12-16T14:00:00Z',
    desired_date: '2026-12-10',
    desired_time: '10:00',
    items: [{
      id: 'preview-item',
      warehouse_item_id: 'preview-wh',
      title: 'Кирпич облицовочный М150',
      quantity: 1200,
      free_quantity: 1200,
      unit: 'PCS',
      price_per_unit: '28.50',
      min_quantity: '100',
      site_name: 'Склад «Южный»',
    }],
    ...overrides,
  };
}

function bodyFor(scenario: string) {
  if (scenario === 'lot') return raw({ deadline_at: null, desired_date: null, desired_time: null });
  if (scenario === 'expired') return raw({ status: 'EXPIRED', has_deals: false, has_active_deals: false });
  if (scenario === 'active-deals') return raw({ has_deals: true, has_active_deals: true });
  if (scenario === 'admin') return raw({ owner_user_id: 'another-seller', desired_time: null });
  return raw({ desired_time: null });
}

function PreviewPage() {
  const initial = new URLSearchParams(window.location.search).get('scenario') ?? 'active-deals';
  const [scenario, setScenario] = useState(initial);
  const [organizationId, selectOrganization] = useState<string | null>(null);
  const [calls, setCalls] = useState({ save: 0, cancel: 0 });
  const location = useLocation();
  const admin = scenario === 'admin';
  const loadSale = useMemo(() => async (
    _id: string,
    context: SalesContext,
    _signal?: AbortSignal,
    options?: SaleReadOptions,
  ) => {
    if (scenario === 'foreign') throw new ApiError(404, null);
    if (scenario === 'context' && context.organizationId) throw new ApiError(404, null);
    return parseSaleDetail(bodyFor(scenario), context, options);
  }, [scenario]);
  const saveSale = useMemo(() => async (
    _id: string,
    context: SalesContext,
  ) => {
    setCalls((current) => ({ ...current, save: current.save + 1 }));
    return parseSaleDetail(bodyFor('lot'), context);
  }, []);
  const cancelSaleRequest = useMemo(() => async (
    _id: string,
    context: SalesContext,
  ) => {
    setCalls((current) => ({ ...current, cancel: current.cancel + 1 }));
    const removal = scenario !== 'lot';
    return parseSaleDetail(raw({
      ...(removal ? {} : { deadline_at: null, desired_date: null, desired_time: null }),
      status: 'CANCELLED',
      has_deals: false,
      has_active_deals: false,
    }), context);
  }, [scenario]);
  const user = {
    id: ownerId,
    keycloak_id: 'fictional-keycloak',
    is_admin: admin,
    role: admin ? ('admin' as const) : ('both' as const),
    phone: '',
    email: '',
    full_name: 'Учебный пользователь',
    company_name: null,
    created_at: '',
    blocked_at: null,
    blocked_reason: null,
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
        <header className="flex flex-wrap items-center gap-4 border-b bg-white p-4 text-sm">
          <label>
            Сценарий{' '}
            <select aria-label="Сценарий" value={scenario} onChange={(event) => {
              setCalls({ save: 0, cancel: 0 });
              selectOrganization(null);
              setScenario(event.target.value);
            }}>
              <option value="active-deals">Активна, есть сделки</option>
              <option value="active-open">Активна, без сделок</option>
              <option value="expired">Истекла</option>
              <option value="admin">Администратор</option>
              <option value="foreign">Чужой id</option>
              <option value="context">Смена контекста</option>
              <option value="lot">Лот</option>
            </select>
          </label>
          <label>
            Контекст{' '}
            <select aria-label="Контекст" value={organizationId ?? ''} onChange={(event) => selectOrganization(event.target.value || null)}>
              <option value="">Личный</option>
              <option value="fictional-org">Учебная организация</option>
            </select>
          </label>
          <Link to="/sales/preview-116">Карточка</Link>
          <output aria-label="Запросы изменения">{calls.save}/{calls.cancel}</output>
          <output aria-label="Адрес">{location.pathname}</output>
        </header>
        <Routes>
          <Route path="/sales" element={<h1 className="p-6 text-2xl font-bold">Список продаж</h1>} />
          <Route
            path="/sales/:id"
            element={(
              <SaleEditPage
                key={scenario}
                loadSale={loadSale}
                saveSale={saveSale}
                cancelSaleRequest={cancelSaleRequest}
              />
            )}
          />
        </Routes>
      </SitesContext.Provider>
    </AuthContext.Provider>
  );
}

export function Preview() {
  return (
    <MemoryRouter initialEntries={['/sales/preview-116']}>
      <PreviewPage />
    </MemoryRouter>
  );
}

createRoot(document.getElementById('root')!).render(<Preview />);
