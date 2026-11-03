const RETURN_KEY = 'post_login_path';

function isSafePath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/welcome') && !path.startsWith('/callback');
}

export function saveReturnPath(path: string): void {
  if (isSafePath(path)) sessionStorage.setItem(RETURN_KEY, path);
}

export function peekReturnPath(): string | null {
  const path = sessionStorage.getItem(RETURN_KEY);
  return path && isSafePath(path) ? path : null;
}

export function consumeReturnPath(): string {
  const path = peekReturnPath();
  sessionStorage.removeItem(RETURN_KEY);
  return path ?? '/';
}
