type ContextGuard = (nextContextId: string) => boolean;

let contextGuard: ContextGuard | null = null;

export function setSiteFormContextGuard(guard: ContextGuard | null) {
  contextGuard = guard;
}

export function allowSiteFormContextChange(nextContextId: string) {
  return !contextGuard || contextGuard(nextContextId);
}
