export interface LearningTopicItem {
  id: number;
  code: string;
  name: string;
  group?: string | null;
  description?: string | null;
  sort_order?: number;
  is_active?: boolean;
}

export interface MentorBranchItem {
  id: number;
  name: string;
  code?: string;
}

export interface WithdrawalChannelItem {
  id: number;
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
  is_primary?: boolean;
  source?: string;
  updated_at?: string | null;
}

export interface MentorWithdrawalLog {
  id: number;
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
  amount: number;
  status: string;
  transfer_reference?: string | null;
  created_at?: string | null;
}

export interface AdminMentorItem {
  id: number;
  user_id: number;
  branch_id?: number | null;
  name: string;
  email: string;
  phone?: string | null;
  topic_ids: number[];
  learning_topics: Array<{ id: number; code: string; name: string; group?: string | null }>;
  learning_topic?: string;
  specialization?: string;
  bio?: string | null;
  experience_years: number;
  cv_url?: string | null;
  employment_type?: string;
  hourly_rate?: number;
  is_active: boolean;
  status?: 'active' | 'inactive';
  branch: MentorBranchItem | null;
  user?: {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    avatar_url?: string | null;
    branch_id?: number | null;
    status?: string;
  };
  withdrawal_channels?: WithdrawalChannelItem[];
  withdrawals_count?: number;
  pending_withdrawals_count?: number;
  sessions_count?: number;
  recent_withdrawals?: MentorWithdrawalLog[];
  recent_sessions?: Array<{
    id: number;
    topic: string;
    notes?: string | null;
    duration_minutes?: number;
    honor_amount?: number;
    status?: string;
    created_at?: string | null;
  }>;
  created_at?: string | null;
  updated_at?: string | null;
}

const SUPER_ADMIN_ROLE_KEYS = new Set(['superadmin', 'super_admin', 'direktur']);

export function isSuperAdminUser(roles?: string[] | null): boolean {
  if (!Array.isArray(roles)) return false;
  return roles.some((r) => SUPER_ADMIN_ROLE_KEYS.has(String(r).toLowerCase()));
}

export function getMentorStatusMeta(isActive: boolean): {
  label: string;
  description: string;
  badgeClass: string;
} {
  if (isActive) {
    return {
      label: 'Aktif',
      description: 'Mentor aktif mengajar dan tampil di pencarian mentor.',
      badgeClass: 'border-chart-3/40 bg-chart-3/10 text-chart-3',
    };
  }
  return {
    label: 'Tidak Aktif',
    description: 'Mentor tidak lagi mengajar dan tidak muncul di pencarian sebagai mentor.',
    badgeClass: 'border-destructive/35 bg-destructive/10 text-destructive',
  };
}

export function getEmploymentTypeLabel(type?: string | null): string {
  const lower = String(type || '').toLowerCase();
  if (lower === 'mentor_utama') return 'Mentor Utama';
  if (lower === 'mentor_harian') return 'Mentor Harian';
  return 'Mentor';
}

export function getInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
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

export function formatRupiah(value?: number | string | null): string {
  const num = Number(value || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

export function groupLearningTopics(topics: LearningTopicItem[]): Array<{ group: string; items: LearningTopicItem[] }> {
  const map = new Map<string, LearningTopicItem[]>();
  topics.forEach((topic) => {
    const key = topic.group?.trim() || 'Umum';
    const current = map.get(key) || [];
    current.push(topic);
    map.set(key, current);
  });
  return Array.from(map.entries()).map(([group, items]) => ({ group, items }));
}
