/**
 * Where to go after logging in: the in-app page that sent the visitor to the
 * login screen (see ProtectedRoute), otherwise the postings feed.
 */
export function afterLoginPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/postings';
}
