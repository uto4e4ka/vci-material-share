// Тонкая обёртка над fetch для запросов к бэкенду.
// Токены лежат в httpOnly-cookie, поэтому заголовок Authorization не нужен.
// Личный контекст: заголовок организации не отправляется.
import { getOrganizationId } from '../context/organization';

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    const message =
      body && typeof body === 'object' && 'message' in body && typeof body.message === 'string'
        ? body.message
        : `Ошибка запроса (${status})`;
    super(message);
    this.status = status;
    this.body = body;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const organizationId = getOrganizationId();
  if (organizationId && !headers.has('X-Organization-Id')) {
    headers.set('X-Organization-Id', organizationId);
  }

  const response = await fetch(`/api/v1${path}`, { ...init, headers, credentials: 'include' });
  const text = await response.text();
  const body: unknown = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new ApiError(response.status, body);
  }
  return body as T;
}
