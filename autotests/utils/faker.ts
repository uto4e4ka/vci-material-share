export function uniqueEmail(prefix: string = 'qa'): string {
  const ts = Date.now();
  const rand = Math.floor(Math.random() * 100000);
  return `${prefix}.${ts}.${rand}@example.com`;
}

export function uniquePhone(): string {
  const rand = Math.floor(Math.random() * 100000000);
  return `+79${rand.toString().padStart(9, '0')}`;
}

export function uniqueCompanyName(): string {
  return `QA Company ${Date.now()}`;
}
