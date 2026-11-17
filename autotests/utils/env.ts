/** Префикс всех данных, которые создают автотесты. По нему и только по нему тесты чистят за собой. */
export const AUTO_PREFIX = 'QA-AUTO';

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Не задана переменная окружения ${name}: см. .env.example и раздел «Секреты» в README`);
  }
  return value;
}

export function optionalEnv(name: string): string | undefined {
  const value = process.env[name];
  return value ? value : undefined;
}

export function uniqueName(label = ''): string {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  const tail = Math.random().toString(36).slice(2, 7);
  return [AUTO_PREFIX, label, `${stamp}-${tail}`].filter(Boolean).join(' ');
}
