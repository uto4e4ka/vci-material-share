import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getWarehouseDeleteTarget } from '../api/warehouse';
import type { WarehouseDeleteTarget } from '../api/warehouse';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';
import { DeleteWarehouseItem } from '../components/warehouse/DeleteWarehouseItem';

// Minimal integration host for task 64; editing the card belongs to task 63.
export function WarehouseItemPage() {
  const { id = '' } = useParams();
  const { status, me } = useAuth();
  const { organizationId } = useSitesContext();
  const [initialContext] = useState(organizationId);
  const path = `/warehouse/${encodeURIComponent(id)}`;
  useEffect(() => {
    if (status === 'anonymous') { saveReturnPath(path); redirectToKeycloak('login'); }
  }, [status, path]);
  if (status === 'loading' || status === 'anonymous') return <p role="status" className="p-6">Загрузка…</p>;
  if (status === 'onboarding') return <Navigate to="/onboarding" replace />;
  if (me?.user?.blocked_at) return <div role="alert" className="p-6"><h2>Доступ заблокирован</h2><p>{me.user.blocked_reason || 'Доступ к платформе ограничен'}</p></div>;
  if (menuRoleFromAuth(me?.user) !== 'user' || !me?.user) return <p role="alert" className="p-6">Нет доступа</p>;
  if (initialContext !== organizationId) return <Navigate to="/warehouse" replace />;
  return <Item key={`${me.user.id}:${organizationId}:${id}`} id={id} organizationId={organizationId} />;
}
function Item({ id, organizationId }: { id: string; organizationId: string | null }) {
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  return <section className="min-h-full bg-[#F2F2F7] p-4 md:p-6">
    <Link to="/warehouse" className="inline-flex min-h-11 items-center text-green-700">Назад на склад</Link>
    <ItemContent key={attempt} id={id} organizationId={organizationId} retry={() => setAttempt((n) => n + 1)} onDeleted={() => navigate('/warehouse', { replace: true })} />
  </section>;
}
function ItemContent({ id, organizationId, retry, onDeleted }: {
  id: string; organizationId: string | null; retry: () => void; onDeleted: () => void;
}) {
  const [result, setResult] = useState<{ item: WarehouseDeleteTarget } | { error: string; retry: boolean } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void getWarehouseDeleteTarget(id, organizationId, controller.signal).then((item) => {
      if (!controller.signal.aborted) setResult({ item });
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        saveReturnPath(`/warehouse/${encodeURIComponent(id)}`); redirectToKeycloak('login'); return;
      }
      const code = error instanceof ApiError ? error.status : 0;
      setResult({ error: code === 403 ? 'Нет доступа' : code === 404 ? 'Позиция не найдена' : 'Не удалось загрузить позицию', retry: code !== 403 && code !== 404 });
    });
    return () => controller.abort();
  }, [id, organizationId]);
  if (!result) return <p role="status">Загрузка позиции…</p>;
  if ('error' in result) return <div role="alert"><p>{result.error}</p>{result.retry && <button type="button" onClick={retry} className="mt-3 min-h-11 rounded-xl border px-4">Повторить</button>}</div>;
  return <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-6">
    <h1 className="text-xl font-bold">{result.item.title}</h1>
    <DeleteWarehouseItem item={result.item} organizationId={organizationId} onDeleted={onDeleted} />
  </div>;
}
