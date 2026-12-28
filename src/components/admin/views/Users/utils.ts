export interface UserRoleItem {
  id: number;
  name: string;
  guard_name?: string;
}

export interface UserBranchItem {
  id: number;
  name: string;
  code?: string;
}

export type UserAccountStatus = 'active' | 'suspend' | 'non_active';

export interface AdminUserItem {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  roles: UserRoleItem[];
  branch: UserBranchItem | null;
  branch_id?: number | null;
  status?: string;
  is_verified?: boolean;
  profile_locked?: boolean;
  profile_verified_at?: string | null;
  profile_complete?: boolean;
  last_login_at?: string | null;
  inactive_over_6_months?: boolean;
  days_since_last_login?: number | null;
  active_programs_count?: number;
  suspended_programs_count?: number;
  total_programs_count?: number;
  created_at?: string | null;
  updated_at?: string | null;
  profile?: Record<string, any> | null;
  program_accesses?: Array<{
    id: number;
    program_id: number;
    program_title?: string;
    program_slug?: string | null;
    status: string;
    source_type?: string;
    starts_at?: string | null;
    ends_at?: string | null;
    last_accessed_at?: string | null;
    suspended_by_user_status?: boolean;
    overall_payment_status?: string | null;
  }>;
  orders_count?: number;
  certificates_count?: number;
}

export interface UsersStats {
  total_all: number;
  member: number;
  student: number;
  mentor_utama: number;
  mentor_harian: number;
  pengelola: number;
  active: number;
  suspend: number;
  non_active: number;
  verified: number;
  unverified: number;
  inactive_6m_warning: number;
}

export const PENGELOLA_ROLE_KEYS = new Set([
  'superadmin',
  'super_admin',
  'admin',
  'direktur',
  'manajer_cabang',
  'admin_keuangan',
  'admin_cabang',
  'admin_kemitraan',
  'admin_operasional',
  'admin_teknologi',
  'admin_pemasaran',
  'finance',
  'keuangan',
]);

export const SUPER_ADMIN_ROLE_KEYS = new Set(['superadmin', 'super_admin', 'direktur']);

export function isSuperAdminUser(roles?: string[] | null): boolean {
  if (!Array.isArray(roles)) return false;
  return roles.some((r) => SUPER_ADMIN_ROLE_KEYS.has(String(r).toLowerCase()));
}

export function formatRoleLabel(name: string): string {
  return name.replace(/_/g, ' ');
}

export function getRoleNames(user: { roles?: Array<UserRoleItem | string> }): string[] {
  if (!Array.isArray(user.roles) || user.roles.length === 0) return ['member'];
  return user.roles.map((r) => (typeof r === 'string' ? r : r.name)).filter(Boolean);
}

export function isPengelolaRole(roleName: string): boolean {
  return PENGELOLA_ROLE_KEYS.has(roleName.toLowerCase());
}

export function normalizeUserStatus(status?: string | null): UserAccountStatus {
  const s = String(status || 'active').toLowerCase().trim();
  if (s === 'suspend' || s === 'suspended') return 'suspend';
  if (s === 'non_active' || s === 'nonactive' || s === 'non-active' || s === 'inactive') {
    return 'non_active';
  }
  return 'active';
}

export function getStatusMeta(status?: string | null): {
  key: UserAccountStatus;
  label: string;
  description: string;
  badgeClass: string;
} {
  const key = normalizeUserStatus(status);
  if (key === 'suspend') {
    return {
      key,
      label: 'Suspend',
      description: 'Akses belajar program berjalan dipaksa dicabut sementara.',
      badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
    };
  }
  if (key === 'non_active') {
    return {
      key,
      label: 'Non Active',
      description: 'Tidak pernah login minimal 6 bulan (ditetapkan manual oleh admin).',
      badgeClass: 'border-chart-4/45 bg-chart-4/10 text-chart-4',
    };
  }
  return {
    key: 'active',
    label: 'Active',
    description: 'Akun aktif dan dapat mengakses program sesuai hak akses.',
    badgeClass: 'border-chart-3/40 bg-chart-3/10 text-chart-3',
  };
}

export function getRoleBadgeClass(roleName: string): string {
  const lower = roleName.toLowerCase();
  if (isPengelolaRole(lower)) {
    return 'border-primary/35 bg-primary/10 text-primary';
  }
  if (lower.includes('mentor')) {
    return 'border-chart-2/35 bg-chart-2/10 text-chart-2';
  }
  if (lower === 'student') {
    return 'border-chart-3/35 bg-chart-3/10 text-chart-3';
  }
  return 'border-border bg-muted/60 text-foreground';
}

export function getInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatDate(value?: string | null): string {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return 'Belum pernah login';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildWhatsappUrl(phone?: string | null): string | null {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
      ? digits
      : `62${digits}`;
  return `https://wa.me/${normalized}`;
}

export function getPublicStatsUrl(userId: number | string): string {
  const path = `/profil/${userId}/statistik`;
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
