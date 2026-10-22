/**
 * Where to go after logging in: the in-app page that sent the visitor to the
 * login screen (see ProtectedRoute), otherwise the role's home — the admin
 * area for administrators (US-25), the postings feed for students.
 */
export function afterLoginPath(state: unknown, role?: string): string {
  const from = (state as { from?: unknown } | null)?.from;
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) {
    return from;
  }
  return role === 'ADMIN' ? '/admin' : '/postings';
}
