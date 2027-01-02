/**
 * An app's request for approval, kept while the person signs in. It lives in this tab only.
 */
const KEY = 'davdeploy.pending-approval';
const KEEP_MS = 30 * 60_000;

export function keepPendingApproval(search: string): void {
  window.sessionStorage.setItem(KEY, JSON.stringify({ search, at: Date.now() }));
}

export function clearPendingApproval(): void {
  window.sessionStorage.removeItem(KEY);
}

/** Where to go after signing in: back to a waiting approval, or the workspace. */
export function afterSignIn(): string {
  try {
    const kept = JSON.parse(window.sessionStorage.getItem(KEY) ?? 'null') as {
      search?: unknown;
      at?: unknown;
    } | null;
    if (
      typeof kept?.search === 'string' &&
      kept.search.startsWith('?') &&
      typeof kept.at === 'number' &&
      Date.now() - kept.at < KEEP_MS
    ) {
      return `/authorize${kept.search}`;
    }
  } catch {
    clearPendingApproval();
  }
  return '/overview';
}
