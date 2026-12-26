export type ProgramStatusKey = 'pending' | 'paid' | 'refunded' | 'cancelled';
export type StoreStatusKey =
  | 'pending'
  | 'packed'
  | 'shipped'
  | 'completed'
  | 'refunded'
  | 'cancelled';

export interface StatusOption<T extends string> {
  id: T;
  label: string;
  shortLabel: string;
  description: string;
  activeClass: string;
  dotClass: string;
  badgeClass: string;
}

export const PROGRAM_STATUS_OPTIONS: StatusOption<ProgramStatusKey>[] = [
  {
    id: 'pending',
    label: 'Menunggu Pembayaran',
    shortLabel: 'Menunggu',
    description: 'Pesanan telah dibuat dan menunggu pembayaran Anda.',
    activeClass:
      'border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-zinc-950',
    dotClass: 'bg-amber-500',
    badgeClass:
      'border-amber-500/30 bg-amber-500/12 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300',
  },
  {
    id: 'paid',
    label: 'Lunas',
    shortLabel: 'Lunas',
    description: 'Pembayaran telah diterima dan akses program aktif.',
    activeClass:
      'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-zinc-950',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300',
  },
  {
    id: 'refunded',
    label: 'Pengembalian',
    shortLabel: 'Pengembalian',
    description: 'Pengajuan pengembalian dana sedang diproses atau telah diselesaikan.',
    activeClass:
      'border-violet-600 bg-violet-600 text-white dark:border-violet-500 dark:bg-violet-500 dark:text-zinc-950',
    dotClass: 'bg-violet-500',
    badgeClass:
      'border-violet-500/30 bg-violet-500/10 text-violet-700 hover:bg-violet-500/15 dark:text-violet-300',
  },
  {
    id: 'cancelled',
    label: 'Dibatalkan',
    shortLabel: 'Dibatalkan',
    description: 'Pesanan dibatalkan, gagal dibayar, atau telah melewati batas waktu.',
    activeClass: 'border-destructive bg-destructive text-destructive-foreground',
    dotClass: 'bg-destructive',
    badgeClass: 'border-destructive/30 bg-destructive/10 text-destructive',
  },
];

export const STORE_STATUS_OPTIONS: StatusOption<StoreStatusKey>[] = [
  {
    id: 'pending',
    label: 'Belum Bayar',
    shortLabel: 'Belum Bayar',
    description: 'Menunggu pembayaran atau konfirmasi awal pesanan.',
    activeClass:
      'border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-zinc-950',
    dotClass: 'bg-amber-500',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'packed',
    label: 'Dikemas',
    shortLabel: 'Dikemas',
    description: 'Pesanan dikonfirmasi dan sedang disiapkan oleh tim gudang Arkanin.',
    activeClass:
      'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-zinc-950',
    dotClass: 'bg-sky-500',
    badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'shipped',
    label: 'Dikirim',
    shortLabel: 'Dikirim',
    description: 'Paket telah diserahkan ke kurir dan sedang dalam perjalanan.',
    activeClass:
      'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500',
    dotClass: 'bg-indigo-500',
    badgeClass:
      'border-indigo-500/30 bg-indigo-500/10 font-semibold text-indigo-700 dark:text-indigo-300',
  },
  {
    id: 'completed',
    label: 'Selesai',
    shortLabel: 'Selesai',
    description: 'Pesanan telah diterima dengan baik dan transaksi selesai.',
    activeClass:
      'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-zinc-950',
    dotClass: 'bg-emerald-500',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'refunded',
    label: 'Pengembalian',
    shortLabel: 'Pengembalian',
    description: 'Pengajuan pengembalian barang atau dana sedang diproses atau selesai.',
    activeClass:
      'border-violet-600 bg-violet-600 text-white dark:border-violet-500 dark:bg-violet-500 dark:text-zinc-950',
    dotClass: 'bg-violet-500',
    badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
  {
    id: 'cancelled',
    label: 'Dibatalkan',
    shortLabel: 'Dibatalkan',
    description: 'Pesanan telah dibatalkan dan tidak lagi diproses.',
    activeClass: 'border-destructive bg-destructive text-destructive-foreground',
    dotClass: 'bg-destructive',
    badgeClass: 'border-destructive/30 bg-destructive/10 text-destructive',
  },
];

export function normalizeProgramStatus(rawStatus: string): ProgramStatusKey {
  if (rawStatus === 'paid') return 'paid';
  if (rawStatus === 'refunded') return 'refunded';
  if (rawStatus === 'cancelled' || rawStatus === 'failed' || rawStatus === 'expired') {
    return 'cancelled';
  }
  return 'pending';
}

export function normalizeStoreStatus(rawStatus: string): StoreStatusKey {
  if (rawStatus === 'packed' || rawStatus === 'confirmed') return 'packed';
  if (rawStatus === 'shipped') return 'shipped';
  if (rawStatus === 'completed') return 'completed';
  if (rawStatus === 'refunded') return 'refunded';
  if (rawStatus === 'cancelled') return 'cancelled';
  return 'pending';
}

export function matchesProgramStatus(rawStatus: string, filter: ProgramStatusKey): boolean {
  return normalizeProgramStatus(rawStatus) === filter;
}

export function matchesStoreStatus(rawStatus: string, filter: StoreStatusKey): boolean {
  return normalizeStoreStatus(rawStatus) === filter;
}

export function getProgramStatusMeta(rawStatus: string): StatusOption<ProgramStatusKey> {
  const key = normalizeProgramStatus(rawStatus);
  return PROGRAM_STATUS_OPTIONS.find((opt) => opt.id === key) ?? PROGRAM_STATUS_OPTIONS[0];
}

export function getStoreStatusMeta(rawStatus: string): StatusOption<StoreStatusKey> {
  const key = normalizeStoreStatus(rawStatus);
  return STORE_STATUS_OPTIONS.find((opt) => opt.id === key) ?? STORE_STATUS_OPTIONS[0];
}

export function getProgramStatusLabel(rawStatus: string): string {
  return getProgramStatusMeta(rawStatus).label;
}

export function getStoreStatusLabel(rawStatus: string): string {
  return getStoreStatusMeta(rawStatus).label;
}
