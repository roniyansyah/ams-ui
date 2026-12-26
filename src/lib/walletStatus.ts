export type WalletTxCategory = 'withdrawal' | 'refund' | 'honor' | 'payment' | 'other';
export type WalletTxStatus = 'pending' | 'completed' | 'rejected';

export interface WalletTxMeta {
  label: string;
  badgeClass: string;
}

export interface WalletTransactionItem {
  id: number;
  wallet_id: number;
  wallet_type?: 'student' | 'mentor';
  user_id: number;
  type: 'credit' | 'debit';
  reference_type?: string | null;
  reference_id?: number | null;
  reference_code?: string | null;
  category?: WalletTxCategory;
  status?: WalletTxStatus;
  status_label?: string;
  has_proof?: boolean;
  amount: number | string;
  balance_after: number | string;
  description: string;
  created_at: string;
}

export interface WalletTimelineStep {
  step: number;
  title: string;
  description: string;
  timestamp?: string | null;
  state: 'done' | 'current' | 'rejected';
}

export interface WalletTransactionDetail {
  transaction: WalletTransactionItem;
  withdrawal: {
    id: number;
    bank_name: string;
    bank_account_number: string;
    bank_account_name: string;
    amount: number;
    status: WalletTxStatus;
    transfer_reference?: string | null;
    proof_url?: string | null;
    notes?: string | null;
    approved_by_name?: string | null;
    created_at: string;
    updated_at: string;
  } | null;
  refund: {
    order_id?: number | null;
    payment_reference: string;
    program_names: string[];
    refund_reason: string;
    refunded_at: string;
    destination: string;
    status: WalletTxStatus;
    status_label: string;
  } | null;
  honor: {
    id: number;
    topic: string;
    duration_minutes: number;
    hourly_rate: number;
    honor_amount: number;
    notes?: string | null;
    created_at: string;
  } | null;
  order: {
    id: number;
    payment_reference: string;
    status: string;
    total: string | number;
    items: Array<{ program_name?: string; unit_price?: string | number }>;
  } | null;
  timeline: WalletTimelineStep[];
  proof: {
    receipt_number: string;
    issued_at: string;
    proof_url?: string | null;
    sender: string;
    recipient: string;
    method: string;
    amount: number;
    balance_after: number;
    status: WalletTxStatus;
    status_label: string;
  };
}

export function normalizeWalletCategory(
  category?: string | null,
  referenceType?: string | null
): WalletTxCategory {
  if (category === 'withdrawal' || category === 'refund' || category === 'honor' || category === 'payment') {
    return category;
  }
  const ref = String(referenceType || '').toLowerCase();
  if (ref.includes('withdraw')) return 'withdrawal';
  if (ref.includes('refund')) return 'refund';
  if (ref.includes('honor')) return 'honor';
  if (ref.includes('order_payment') || ref.includes('payment')) return 'payment';
  return 'other';
}

export function normalizeWalletStatus(status?: string | null): WalletTxStatus {
  const s = String(status || '').toLowerCase();
  if (s === 'pending' || s === 'processing') return 'pending';
  if (s === 'rejected' || s === 'failed' || s === 'cancelled') return 'rejected';
  return 'completed';
}

export function getWalletCategoryMeta(category: WalletTxCategory): WalletTxMeta {
  switch (category) {
    case 'withdrawal':
      return {
        label: 'Tarik Honor',
        badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
      };
    case 'refund':
      return {
        label: 'Refund Program',
        badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
      };
    case 'honor':
      return {
        label: 'Honor Mengajar',
        badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      };
    case 'payment':
      return {
        label: 'Pembayaran',
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      };
    default:
      return {
        label: 'Mutasi Umum',
        badgeClass: 'border-border bg-muted/60 text-muted-foreground',
      };
  }
}

export function getWalletStatusMeta(status: WalletTxStatus): WalletTxMeta {
  switch (status) {
    case 'pending':
      return {
        label: 'Diproses',
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      };
    case 'rejected':
      return {
        label: 'Ditolak',
        badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      };
    default:
      return {
        label: 'Selesai',
        badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      };
  }
}

export function formatRupiah(value?: string | number | null): string {
  const amount = Number(value ?? 0);
  if (amount === 0) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatWalletDate(iso?: string | null, withMonthName = false): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: withMonthName ? 'long' : 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
