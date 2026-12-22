import type { ReactNode } from 'react';
import { muted, panel, secondary, title } from './styles';

export function Feedback({ error, retry }: { error?: string; retry: () => void }) {
  if (!error) return <p role="status" className="py-4 text-gray-500">Загрузка…</p>;
  return <div role="alert" className="flex flex-wrap items-center gap-3 py-3 text-red-700">
    {error}
    {error !== 'Нет доступа' && <button type="button" className={secondary} onClick={retry}>Повторить</button>}
  </div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p role="status" className={muted + ' py-5'}>{children}</p>;
}

export function Alert({ message }: { message?: string | null }) {
  return message ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p> : null;
}

export function Denied({ reason }: { reason?: string }) {
  return <div className="mx-auto max-w-lg p-6"><section role="alert" className={panel}>
    <h2 className={title}>Нет доступа</h2>
    {reason && <p className="mt-2 text-gray-600">{reason}</p>}
  </section></div>;
}
