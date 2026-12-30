/**
 * Validates that a redirect query parameter is a safe internal app path.
 * Blocks external URLs, protocol-relative URLs (`//...`), backslashes, and auth loops.
 */
export function getSafeRedirectPath(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//')) return null;
  if (trimmed.includes('\\')) return null;
  if (trimmed.startsWith('/auth/')) return null;
  if (trimmed === '/auth') return null;

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return null;
    if (parsed.pathname.startsWith('/auth')) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function buildAuthHref(path: '/auth/login' | '/auth/register' | '/auth/forgot-password', redirect?: string | null): string {
  const safe = getSafeRedirectPath(redirect);
  if (!safe) return path;
  return `${path}?redirect=${encodeURIComponent(safe)}`;
}

export function getDefaultPostLoginPath(roles?: string[] | null): string {
  const adminRoles = [
    'superadmin',
    'admin',
    'direktur',
    'manajer_cabang',
    'admin_keuangan',
    'admin_cabang',
    'admin_kemitraan',
    'admin_operasional',
    'admin_teknologi',
    'admin_pemasaran',
  ];
  if (roles?.some((role) => adminRoles.includes(role))) {
    return '/admin';
  }
  return '/dashboard';
}
