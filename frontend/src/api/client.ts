// Тонкая обёртка над fetch для запросов к бэкенду.
// Токены лежат в httpOnly-cookie, поэтому заголовок Authorization не нужен.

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
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api/v1${path}`, { ...init, headers, credentials: 'include' });
  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      // Сохраняем HTTP-статус не-JSON ошибки (например, HTML от proxy).
      // Успешный не-JSON ответ не выдаём за валидные данные.
      if (response.ok) throw new Error('Некорректный ответ сервера');
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, body);
  }
  return body as T;
}
