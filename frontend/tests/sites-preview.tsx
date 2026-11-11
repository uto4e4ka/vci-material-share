// Изолированный preview для ручных проверок состояний; не входит в entry приложения.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../src/auth/AuthContext';
import type { MeResponse } from '../src/auth/AuthContext';
import { SitesContext } from '../src/context/SitesContext';
import { MOCK_ORGANIZATIONS } from '../src/data/mockSites';
import { ContextSwitcher } from '../src/components/ContextSwitcher';
import { SitesPage } from '../src/pages/SitesPage';
import { loadMockSites } from '../src/data/mockSites';
import '../src/index.css';

const user = {
  id: 'preview-user', keycloak_id: 'preview-keycloak', role: 'both' as const,
  phone: '', email: '', full_name: 'Учебный пользователь', company_name: null, created_at: '',
};

export function Preview() {
  const [organizationId, selectOrganization] = useState<string | null>(null);
  const [scenario, setScenario] = useState('ready');
  const [attempt, setAttempt] = useState(0);
  const [calls, setCalls] = useState(0);
  const [loader, setLoader] = useState(() => loadMockSites);
  const me: MeResponse = { registered: true, email: '', name: 'Учебный пользователь', user: { ...user, role: scenario === 'admin' ? 'admin' : 'both' } };

  function selectScenario(value: string) {
    setScenario(value);
    setAttempt((current) => current + 1);
    setCalls(0);
    let failures = 0;
    setLoader(() => value === 'error' ? async (...args: Parameters<typeof loadMockSites>) => {
      setCalls((current) => current + 1);
      if (failures++ === 0) throw new Error('Preview error');
      return loadMockSites(...args);
    } : loadMockSites);
  }

  return <MemoryRouter initialEntries={['/sites']}>
    <AuthContext.Provider value={{ status: 'authenticated', me, refresh: async () => 'authenticated', logout: async () => {} }}>
      <SitesContext.Provider value={{ organizationId, selectOrganization, organizations: [...MOCK_ORGANIZATIONS], organizationsLoading: false, organizationsError: false, retryOrganizations: () => {} }}>
        <header className="flex flex-wrap items-center gap-4 border-b p-4">
          <label>Сценарий проверки <select aria-label="Сценарий проверки" value={scenario} onChange={(event) => selectScenario(event.target.value)}>
            <option value="ready">Список</option><option value="error">Ошибка, затем успех</option><option value="admin">Администратор</option>
          </select></label>
          <ContextSwitcher className="rounded border p-2" />
          <output aria-label="Вызовы загрузчика">{calls}</output>
        </header>
        <Routes>
          <Route path="/sites" element={<SitesPage key={attempt} loadSites={loader} />} />
          <Route path="/sites/new" element={<h1>Маршрут создания площадки</h1>} />
          <Route path="/sites/:id" element={<h1>Маршрут карточки площадки</h1>} />
        </Routes>
      </SitesContext.Provider>
    </AuthContext.Provider>
  </MemoryRouter>;
}

createRoot(document.getElementById('root')!).render(<Preview />);
