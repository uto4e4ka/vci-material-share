// Isolated disposable fixture. Not imported by the application entry point.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthContext } from '../src/auth/AuthContext';
import { DeleteWarehouseItem } from '../src/components/warehouse/DeleteWarehouseItem';
import { ACTIVE_DEALS } from '../src/api/warehouse';
import '../src/index.css';
let requestCount = 0;
let scenario = 'success';
globalThis.fetch = async () => {
  requestCount++;
  await new Promise((resolve) => setTimeout(resolve, 650));
  const status = scenario === 'conflict' ? 409 : scenario === 'forbidden' ? 403 : scenario === 'missing' ? 404 : scenario === 'error' ? 500 : 200;
  return new Response(JSON.stringify(status === 200 ? { id: 'fixture', deleted_at: '2026-11-21T00:00:00Z' } : { message: ACTIVE_DEALS }), { status });
};
export function Preview() {
  const [mode, setMode] = useState('success');
  const [org, setOrg] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [count, setCount] = useState(0);
  const user = { id: 'fixture-user', keycloak_id: 'fixture', role: 'both' as const, is_admin: mode === 'admin', phone: '', email: '', full_name: 'Учебный пользователь', company_name: null, created_at: '' };
  return <AuthContext.Provider value={{ status: mode === 'guest' ? 'anonymous' : 'authenticated', me: { user, email: '', name: '', registered: true }, refresh: async () => 'authenticated', logout: async () => {} }}>
    <main className="p-6"><h1>Проверка удаления №64</h1>
      <label>Сценарий <select aria-label="Сценарий" value={mode} onChange={(e) => { scenario = e.target.value; setMode(e.target.value); setDeleted(false); requestCount = 0; setCount(0); }}>
        {['success','sale','deals','conflict','forbidden','missing','error','admin','guest'].map((x) => <option key={x}>{x}</option>)}
      </select></label>
      <button className="m-4 min-h-11 border px-4" onClick={() => setOrg(org ? null : 'fixture-org')}>Сменить контекст</button>
      <button className="min-h-11 border px-4" onClick={() => setCount(requestCount)}>Проверить запросы</button><output className="m-4">Запросов: {count}</output>
      {deleted ? <h2>Возврат на /warehouse</h2> : <DeleteWarehouseItem key={`${mode}:${org}`} item={{ id: 'fixture', title: 'Учебный материал', can_delete: mode !== 'sale' && mode !== 'deals', has_active_sell: mode === 'sale', has_active_deals: mode === 'deals' }} organizationId={org} onDeleted={() => { setDeleted(true); setCount(requestCount); }} />}
    </main>
  </AuthContext.Provider>;
}
createRoot(document.getElementById('root')!).render(<Preview />);

