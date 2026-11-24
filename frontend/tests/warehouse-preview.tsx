// Изолированный стенд. Не подключается к entry приложения и не подменяет /api.
import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext } from '../src/auth/AuthContext';
import { SitesContext } from '../src/context/SitesContext';
import { WarehousePage } from '../src/pages/WarehousePage';
import { WarehouseFormPage } from '../src/pages/WarehouseFormPage';
import { loadMockWarehouse } from '../src/data/mockWarehouse';
import { mockCreateWarehouseItem } from '../src/data/mockWarehouseCreate';
import type { WarehouseLoader } from '../src/data/mockWarehouse';
import type { Site } from '../src/api/sites';
import type { CategoryLeaf } from '../src/api/categories';
import { getActiveNavId } from '../src/config/nav';
import { buildCreateRequest, mockPhotoUrls, type ItemDraft } from '../src/warehouse/itemDraft';
import '../src/index.css';

const previewSites = async (context: { userId: string; organizationId: string | null }): Promise<Site[]> => [{
  id: 'fictional-site',
  name: context.organizationId ? 'Учебный склад организации' : 'Учебный склад',
  address_text: 'Учебный адрес',
  is_active: true,
  owner_user_id: context.organizationId ? null : context.userId,
  owner_org_id: context.organizationId,
}];

const previewCategories = async (): Promise<CategoryLeaf[]> => [
  { id: 1, name: 'Кирпич', parent_id: null, slug: 'brick' },
  { id: 2, name: 'Пиломатериалы', parent_id: null, slug: 'timber' },
];
const previewSave = (draft: ItemDraft, files: readonly File[], _organizationId: string | null, signal: AbortSignal) =>
  mockCreateWarehouseItem(buildCreateRequest(draft, mockPhotoUrls(files.length)), signal);

function previewLoader(scenario: string): WarehouseLoader {
  let failed = false;
  return async (context, signal) => {
    if (scenario === 'error' && !failed) { failed = true; throw new Error('Preview failure'); }
    const data = await loadMockWarehouse(context, signal);
    return scenario === 'empty' || scenario === 'no-sites' ? { items: [], has_active_sites: scenario === 'empty' } : data;
  };
}

function PreviewPage() {
  const [scenario, setScenario] = useState('ready');
  const [organizationId, selectOrganization] = useState<string | null>(null);
  const location = useLocation();
  const loader = useMemo(() => previewLoader(scenario), [scenario]);
  const user = { id: 'fictional-preview-user', keycloak_id: 'fictional-keycloak', is_admin: scenario === 'admin',
    role: 'both' as const, phone: '', email: '', full_name: 'Учебный пользователь', company_name: null, created_at: '',
    blocked_at: scenario === 'blocked' ? '2026-11-01' : null, blocked_reason: 'Учебная причина блокировки' };
  return <AuthContext.Provider value={{ status: 'authenticated', me: { registered: true, email: '', name: '', user }, refresh: async () => 'authenticated', logout: async () => {} }}>
    <SitesContext.Provider value={{ organizationId, selectOrganization, organizations: [], organizationsLoading: false, organizationsError: false, retryOrganizations: () => {} }}>
      <header className="flex flex-wrap gap-4 border-b p-4">
        <label>Сценарий <select aria-label="Сценарий" value={scenario} onChange={(event) => setScenario(event.target.value)}>
          <option value="ready">Таблица</option><option value="empty">Пусто</option><option value="no-sites">Нет площадок</option><option value="error">Ошибка и повтор</option><option value="admin">Администратор</option><option value="blocked">Блокировка</option>
        </select></label>
        <label>Контекст <select aria-label="Контекст" value={organizationId ?? ''} onChange={(event) => selectOrganization(event.target.value || null)}><option value="">Личный</option><option value="fictional-org">Учебная организация</option></select></label>
        <output>{getActiveNavId(location.pathname)}</output>
      </header>
      <Routes><Route path="/warehouse" element={<WarehousePage key={scenario} loadWarehouse={loader} />} />
        <Route path="/warehouse/new" element={<WarehouseFormPage loadSites={previewSites} loadCategories={previewCategories} saveItem={previewSave} />} />
        <Route path="/warehouse/:id" element={<h1>Позиция склада — заглушка</h1>} />
        <Route path="/sites/new" element={<h1>Создание площадки</h1>} />
        <Route path="/sales/new" element={<h1>Создание лота — заглушка</h1>} /></Routes>
    </SitesContext.Provider>
  </AuthContext.Provider>;
}
export function Preview() { return <MemoryRouter initialEntries={['/warehouse']}><PreviewPage /></MemoryRouter>; }
createRoot(document.getElementById('root')!).render(<Preview />);
