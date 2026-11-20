import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api/client';
import { deleteRestriction, deleteWarehouseItem } from '../../api/warehouse';
import type { WarehouseDeleteTarget } from '../../api/warehouse';
import { useAuth } from '../../auth/AuthContext';
import { menuRoleFromAuth } from '../../config/nav';
import { redirectToKeycloak } from '../../auth/keycloak';
import { saveReturnPath } from '../../auth/returnPath';

// Mount with a key containing user, context and item id so stale requests cannot affect another card.
export function DeleteWarehouseItem({ item, organizationId, onDeleted }: {
  item: WarehouseDeleteTarget; organizationId: string | null; onDeleted: () => void;
}) {
  const { status, me } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const restriction = deleteRestriction(item);
  const allowed = status === 'authenticated' && menuRoleFromAuth(me?.user) === 'user' && !me?.user?.blocked_at;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);
  function close() {
    if (request.current) return;
    dialog.current?.close();
    trigger.current?.focus();
  }
  async function remove() {
    if (!allowed || denied || restriction || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    try {
      await deleteWarehouseItem(item.id, organizationId, controller.signal);
      if (mounted.current && !controller.signal.aborted) onDeleted();
    } catch (failure) {
      if (!mounted.current || controller.signal.aborted) return;
      if (failure instanceof ApiError && failure.status === 401) {
        saveReturnPath(`/warehouse/${encodeURIComponent(item.id)}`);
        redirectToKeycloak('login');
      } else if (failure instanceof ApiError && failure.status === 403) {
        setDenied(true); setError('Нет доступа');
      } else if (failure instanceof ApiError && failure.status === 404) {
        setDenied(true); setError('Позиция не найдена');
      } else if (failure instanceof ApiError && failure.status === 409) {
        const body = failure.body;
        setError(body && typeof body === 'object' && 'message' in body && typeof body.message === 'string'
          ? body.message : 'Не удалось удалить позицию: её состояние изменилось. Обновите карточку.');
      } else setError('Не удалось удалить позицию. Повторите попытку.');
    } finally {
      request.current = null;
      if (mounted.current && !controller.signal.aborted) setPending(false);
    }
  }
  if (!allowed) return null;
  return <div className="mt-6">
    <button ref={trigger} type="button" disabled={Boolean(restriction) || denied || pending} aria-describedby={restriction ? 'warehouse-delete-reason' : undefined}
      onClick={() => { setError(''); dialog.current?.showModal(); }} className="min-h-11 rounded-xl border border-red-300 bg-white px-4 font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-50">Удалить позицию</button>
    {restriction && <p id="warehouse-delete-reason" className="mt-2 text-sm text-gray-600">{restriction}</p>}
    <dialog ref={dialog} aria-labelledby="warehouse-delete-title" aria-describedby="warehouse-delete-description" onCancel={(event) => { event.preventDefault(); close(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-gray-200 p-6 backdrop:bg-black/40">
      <h2 id="warehouse-delete-title" className="text-xl font-semibold">Удалить позицию?</h2>
      <p id="warehouse-delete-description" className="mt-3">Позиция исчезнет со склада. Запись в учёте сохранится, восстановить в этом релизе нельзя. Продолжить?</p>
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3" aria-busy={pending}>
        <button type="button" autoFocus disabled={pending} onClick={close} className="min-h-11 rounded-xl border border-gray-300 px-4 disabled:opacity-50">Отмена</button>
        <button type="button" disabled={pending || denied || Boolean(restriction)} onClick={() => void remove()} className="min-h-11 rounded-xl bg-red-600 px-4 font-semibold text-white disabled:opacity-50">{pending ? 'Удаление…' : 'Удалить'}</button>
      </div>
    </dialog>
  </div>;
}
