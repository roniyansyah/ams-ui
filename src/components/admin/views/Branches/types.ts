export type BranchType = 'Core' | 'Chapter' | 'Partnership';

export interface BranchItem {
  id: number;
  code: string;
  name: string;
  type: BranchType;
  province: string | null;
  city: string | null;
  address: string | null;
  maps_url: string | null;
  front_photo_url: string | null;
  phone: string | null;
  operational_whatsapp: string | null;
  operational_email: string | null;
  pj_name: string | null;
  pj_phone: string | null;
  pj_email: string | null;
  expires_at: string | null;
  days_remaining?: number | null;
  is_expired?: boolean;
  manager_id: number | null;
  manager_name?: string | null;
  manager_email?: string | null;
  manager_phone?: string | null;
  row_status: number;
  is_active?: boolean;
  total_users?: number;
  total_students?: number;
  total_mentor_utama?: number;
  total_mentor_harian?: number;
  total_mentors?: number;
  total_wallet_balance?: number;
  total_points_balance?: number;
  total_orders?: number;
  total_revenue?: number;
  total_certificates?: number;
  created_at?: string;
  updated_at?: string;
}

export interface BranchStaffMember {
  id: number;
  name: string;
  email: string;
  phone: string | null;
}

export interface BranchStaffSlot {
  role: string;
  label: string;
  members: BranchStaffMember[];
}

export interface BranchActivityItem {
  id: string;
  category: 'payment' | 'wallet_point' | 'activity';
  type: string;
  title: string;
  description: string;
  amount: number | null;
  unit: 'IDR' | 'PTS' | null;
  direction: 'in' | 'out' | 'neutral';
  status: string;
  actor_name: string | null;
  created_at: string;
}

export interface BranchDetail extends BranchItem {
  staff: BranchStaffSlot[];
  activities: BranchActivityItem[];
}

export interface ManagerOption {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  roles?: string[];
}

export interface PublicBranchDetail {
  id: number;
  code: string;
  name: string;
  type: BranchType;
  province: string | null;
  city: string | null;
  address: string | null;
  maps_url: string | null;
  front_photo_url: string | null;
  phone: string | null;
  operational_whatsapp: string | null;
  operational_email: string | null;
  row_status: number;
  is_active: boolean;
  created_at?: string;
  viewer_is_admin?: boolean;
}

export const ADMIN_ROLES_LIST = [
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
];

export function isUserAdmin(user?: { roles?: string[] } | null): boolean {
  if (!user || !Array.isArray(user.roles)) return false;
  return ADMIN_ROLES_LIST.some((role) => user.roles?.includes(role));
}

export const BRANCH_TYPE_OPTIONS: BranchType[] = ['Core', 'Chapter', 'Partnership'];

export const BRANCH_PHOTO_PRESETS = [
  { label: 'Foto Modern', url: '/images/branch-modern.jpg' },
  { label: 'Foto Klasik', url: '/images/branch-classic.jpg' },
];

export function isBranchActive(branch: BranchItem): boolean {
  return branch.is_active ?? branch.row_status === 1;
}

export function formatCurrency(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val || 0);
}

export function formatPoints(val: number): string {
  return `${new Intl.NumberFormat('id-ID').format(val || 0)} pts`;
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function buildWhatsappUrl(phone?: string | null): string | null {
  if (!phone) return null;
  let digits = String(phone).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

export function getSafeExternalUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export function getBranchTypeBadgeClass(type?: BranchType | string | null): string {
  switch (type) {
    case 'Core':
      return 'border-primary/40 bg-primary/10 text-primary';
    case 'Chapter':
      return 'border-chart-2/40 bg-chart-2/10 text-chart-2';
    case 'Partnership':
      return 'border-chart-4/40 bg-chart-4/10 text-chart-4';
    default:
      return 'border-border bg-muted text-muted-foreground';
  }
}

export function getExpiryInfo(
  expiresAt?: string | null,
  daysRemaining?: number | null
): {
  label: string;
  shortLabel: string;
  toneClass: string;
  isExpired: boolean;
  isUrgent: boolean;
} {
  if (!expiresAt) {
    return {
      label: 'Belum diatur',
      shortLabel: '—',
      toneClass: 'border-border bg-muted/50 text-muted-foreground',
      isExpired: false,
      isUrgent: false,
    };
  }

  let days = daysRemaining;
  if (days === undefined || days === null) {
    const expiryTime = new Date(expiresAt).getTime();
    if (Number.isNaN(expiryTime)) {
      return {
        label: 'Belum diatur',
        shortLabel: '—',
        toneClass: 'border-border bg-muted/50 text-muted-foreground',
        isExpired: false,
        isUrgent: false,
      };
    }
    days = Math.ceil((expiryTime - Date.now()) / (1000 * 60 * 60 * 24));
  }

  if (days < 0) {
    const overdue = Math.abs(days);
    return {
      label: `Kedaluwarsa ${overdue} hari lalu`,
      shortLabel: `Lewat ${overdue}h`,
      toneClass: 'border-destructive/40 bg-destructive/10 text-destructive',
      isExpired: true,
      isUrgent: true,
    };
  }

  if (days === 0) {
    return {
      label: 'Berakhir hari ini',
      shortLabel: 'Hari ini',
      toneClass: 'border-destructive/40 bg-destructive/10 text-destructive',
      isExpired: false,
      isUrgent: true,
    };
  }

  if (days <= 30) {
    return {
      label: `${days} hari lagi (seg. perpanjang)`,
      shortLabel: `${days} hari`,
      toneClass: 'border-chart-4/45 bg-chart-4/15 text-chart-4',
      isExpired: false,
      isUrgent: true,
    };
  }

  return {
    label: `${days} hari lagi`,
    shortLabel: `${days} hari`,
    toneClass: 'border-chart-3/40 bg-chart-3/10 text-chart-3',
    isExpired: false,
    isUrgent: false,
  };
}
