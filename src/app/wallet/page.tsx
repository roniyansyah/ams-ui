'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Coins,
  Download,
  GraduationCap,
  Info,
  KeyRound,
  ListFilter,
  Loader2,
  Lock,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageLoader } from '@/components/ui/loaders';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ViewToggle, type ViewMode } from '@/components/ui/view-toggle';
import { MentorHonorSection } from '@/components/wallet/MentorHonorSection';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import {
  formatRupiah,
  formatWalletDate,
  getWalletCategoryMeta,
  getWalletStatusMeta,
  normalizeWalletCategory,
  normalizeWalletStatus,
  type WalletTransactionItem,
  type WalletTxCategory,
  type WalletTxStatus,
} from '@/lib/walletStatus';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

type CategoryFilter = 'all' | WalletTxCategory;
type StatusFilter = 'all' | WalletTxStatus;
type SortOption =
  | 'date_desc'
  | 'date_asc'
  | 'amount_desc'
  | 'amount_asc'
  | 'desc_asc'
  | 'desc_desc';
type FloatingPanelKey = 'A' | 'B' | null;

const PAGE_SIZE_OPTIONS = [6, 10, 12, 20, 50] as const;

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'date_desc', label: 'Terbaru' },
  { id: 'date_asc', label: 'Terlama' },
  { id: 'amount_desc', label: 'Nominal Terbesar' },
  { id: 'amount_asc', label: 'Nominal Terkecil' },
  { id: 'desc_asc', label: 'Keterangan A–Z' },
  { id: 'desc_desc', label: 'Keterangan Z–A' },
];

const CATEGORY_OPTIONS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'withdrawal', label: 'Tarik Honor' },
  { id: 'refund', label: 'Refund Program' },
  { id: 'honor', label: 'Honor Mengajar' },
  { id: 'payment', label: 'Pembayaran' },
];

const STATUS_OPTIONS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'pending', label: 'Diproses' },
  { id: 'completed', label: 'Selesai' },
  { id: 'rejected', label: 'Ditolak' },
];

interface WalletResponse {
  has_pin: boolean;
  is_pin_locked: boolean;
  is_mentor?: boolean;
  total_balance?: string;
  total_pending_balance?: string;
  student_wallet: { id: number; balance: string; pending_balance: string };
  mentor_wallet: { id: number; balance: string; pending_balance: string };
  recent_transactions: WalletTransactionItem[];
}

interface NormalizedTx {
  id: number;
  category: WalletTxCategory;
  status: WalletTxStatus;
  statusLabel: string;
  direction: 'in' | 'out';
  referenceCode: string;
  description: string;
  amount: number;
  balanceAfter: number;
  createdAt: string;
  hasProof: boolean;
}

function renderStatusIcon(status: WalletTxStatus) {
  if (status === 'pending') return <Clock className="mr-1 size-3 shrink-0" />;
  if (status === 'rejected') return <XCircle className="mr-1 size-3 shrink-0" />;
  return <CheckCircle2 className="mr-1 size-3 shrink-0" />;
}

export default function WalletPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [data, setData] = useState<WalletResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Collapsible Wallet Info & Terms
  const [infoOpen, setInfoOpen] = useState(false);

  // PIN modal (Wallet PIN only, separate from Points PIN)
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinLoading, setPinLoading] = useState(false);

  // Withdraw modal (Mentor only)
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [withdrawPin, setWithdrawPin] = useState('');
  const [withdrawNotes, setWithdrawNotes] = useState('');
  const [withdrawLoading, setWithdrawLoading] = useState(false);

  // Filters, sorting, pagination & view state (matching /orders & /saldo-dan-points)
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');
  const [view, setView] = useState<ViewMode>('list');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(10);
  const [openPanel, setOpenPanel] = useState<FloatingPanelKey>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const floatingDockRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const fetchWallet = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.wallet.me();
      if (res.data) setData(res.data);
    } catch (err) {
      alertActions.error('Gagal memuat dompet', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void fetchWallet();
  }, [fetchWallet]);

  // Auto-focus search when Panel A opens
  useEffect(() => {
    if (openPanel === 'A') {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 80);
      return () => window.clearTimeout(id);
    }
  }, [openPanel]);

  // Close floating panel on outside click or Escape
  useEffect(() => {
    if (!openPanel) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (floatingDockRef.current && !floatingDockRef.current.contains(event.target as Node)) {
        setOpenPanel(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenPanel(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPanel]);

  const roleIsMentor = Boolean(
    user?.mentor ||
      user?.roles?.some((r) => ['mentor', 'mentor_utama', 'mentor_harian'].includes(r))
  );
  const isMentor = data?.is_mentor !== undefined ? Boolean(data.is_mentor) : roleIsMentor;

  const studentBalance = Number(data?.student_wallet?.balance ?? 0);
  const mentorBalance = Number(data?.mentor_wallet?.balance ?? 0);
  const totalBalance =
    data?.total_balance !== undefined ? Number(data.total_balance) : studentBalance + mentorBalance;
  const totalPending =
    data?.total_pending_balance !== undefined
      ? Number(data.total_pending_balance)
      : Number(data?.student_wallet?.pending_balance ?? 0) +
        Number(data?.mentor_wallet?.pending_balance ?? 0);

  const handleSavePin = async () => {
    if (!/^\d{6}$/.test(pinInput)) {
      alertActions.error('PIN tidak valid', 'PIN Wallet harus berupa 6 digit angka.');
      return;
    }
    setPinLoading(true);
    try {
      await apiClient.wallet.setPin(pinInput);
      alertActions.success(
        'PIN Wallet tersimpan',
        'PIN transaksi 6-digit khusus Saldo Wallet berhasil disimpan.'
      );
      setPinModalOpen(false);
      setPinInput('');
      void fetchWallet();
    } catch (err) {
      alertActions.error('Gagal menyimpan PIN', getErrorMessage(err));
    } finally {
      setPinLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!isMentor) {
      alertActions.error('Akses terbatas', 'Fitur tarik honor ke rekening hanya aktif untuk Mentor.');
      return;
    }
    const amount = Number(withdrawAmount);
    if (!amount || amount < 10000) {
      alertActions.error('Nominal tidak valid', 'Minimal penarikan adalah Rp10.000.');
      return;
    }
    if (amount > totalBalance) {
      alertActions.error('Saldo tidak cukup', 'Nominal melebihi saldo wallet yang tersedia.');
      return;
    }
    if (!bankName.trim() || !accountNumber.trim() || !accountName.trim()) {
      alertActions.error('Data rekening belum lengkap', 'Mohon isi nama bank, nomor, dan pemilik rekening.');
      return;
    }
    if (!/^\d{6}$/.test(withdrawPin)) {
      alertActions.error('PIN tidak valid', 'PIN Wallet harus berupa 6 digit angka.');
      return;
    }

    setWithdrawLoading(true);
    try {
      await apiClient.wallet.withdraw({
        amount,
        bank_name: bankName.trim(),
        bank_account_number: accountNumber.trim(),
        bank_account_name: accountName.trim(),
        pin: withdrawPin,
        notes: withdrawNotes.trim() || undefined,
      });
      alertActions.success(
        'Pengajuan Terkirim',
        'Permintaan tarik honor sedang diproses admin. Anda dapat memantau status dan bukti transaksi di detail mutasi.'
      );
      setWithdrawModalOpen(false);
      setWithdrawAmount('');
      setWithdrawPin('');
      setWithdrawNotes('');
      void fetchWallet();
    } catch (err) {
      alertActions.error('Penarikan Gagal', getErrorMessage(err));
    } finally {
      setWithdrawLoading(false);
    }
  };

  const normalizedTxs = useMemo<NormalizedTx[]>(() => {
    const rawList = Array.isArray(data?.recent_transactions) ? data.recent_transactions : [];
    return rawList.map((tx) => {
      const category = normalizeWalletCategory(tx.category, tx.reference_type);
      const status = normalizeWalletStatus(tx.status);
      const statusMeta = getWalletStatusMeta(status);
      return {
        id: Number(tx.id),
        category,
        status,
        statusLabel: tx.status_label || statusMeta.label,
        direction: tx.type === 'credit' ? 'in' : 'out',
        referenceCode: tx.reference_code || `WLT-${String(tx.id).padStart(5, '0')}`,
        description: tx.description || 'Transaksi Saldo Wallet',
        amount: Math.abs(Number(tx.amount ?? 0)),
        balanceAfter: Number(tx.balance_after ?? 0),
        createdAt: tx.created_at || new Date().toISOString(),
        hasProof: Boolean(tx.has_proof || category === 'withdrawal' || category === 'refund'),
      };
    });
  }, [data]);

  const normalizedSearch = search.trim().toLocaleLowerCase('id-ID');

  const filteredAndSorted = useMemo(() => {
    const filtered = normalizedTxs.filter((tx) => {
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (!normalizedSearch) return true;
      const catLabel = getWalletCategoryMeta(tx.category).label;
      return [
        tx.description,
        tx.referenceCode,
        catLabel,
        tx.statusLabel,
        String(tx.amount),
        formatWalletDate(tx.createdAt),
      ].some((h) => h.toLocaleLowerCase('id-ID').includes(normalizedSearch));
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'date_asc':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'date_desc':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'amount_desc':
          return b.amount - a.amount;
        case 'amount_asc':
          return a.amount - b.amount;
        case 'desc_asc':
          return a.description.localeCompare(b.description, 'id-ID');
        case 'desc_desc':
          return b.description.localeCompare(a.description, 'id-ID');
      }
    });
  }, [normalizedTxs, categoryFilter, statusFilter, normalizedSearch, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, filteredAndSorted.length);
  const paginatedTxs = filteredAndSorted.slice(startIndex, endIndex);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, statusFilter, sortBy, perPage]);

  const visiblePageNumbers = useMemo(() => {
    const pages: number[] = [];
    const windowStart = Math.max(1, safePage - 2);
    const windowEnd = Math.min(totalPages, windowStart + 4);
    for (let p = windowStart; p <= windowEnd; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [safePage, totalPages]);

  const searchActive = Boolean(search.trim());
  const filterActiveCount =
    (categoryFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'date_desc' ? 1 : 0);
  const hasAnyFilter = searchActive || filterActiveCount > 0;

  const resetAllFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setSortBy('date_desc');
    setOpenPanel(null);
  };

  const toggleColumnSort = (column: 'date' | 'desc' | 'amount') => {
    setSortBy((prev) => {
      if (column === 'date') return prev === 'date_desc' ? 'date_asc' : 'date_desc';
      if (column === 'amount') return prev === 'amount_desc' ? 'amount_asc' : 'amount_desc';
      return prev === 'desc_asc' ? 'desc_desc' : 'desc_asc';
    });
  };

  const renderSortIcon = (column: 'date' | 'desc' | 'amount') => {
    const isAsc =
      (column === 'date' && sortBy === 'date_asc') ||
      (column === 'amount' && sortBy === 'amount_asc') ||
      (column === 'desc' && sortBy === 'desc_asc');
    const isDesc =
      (column === 'date' && sortBy === 'date_desc') ||
      (column === 'amount' && sortBy === 'amount_desc') ||
      (column === 'desc' && sortBy === 'desc_desc');
    if (isAsc) return <ChevronUp className="size-3.5 text-primary" />;
    if (isDesc) return <ChevronDown className="size-3.5 text-primary" />;
    return <ArrowUpDown className="size-3 opacity-50" />;
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    setPage(clamped);
    if (resultsRef.current) {
      const top = resultsRef.current.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  if (authLoading) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat dompet Anda..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <Wallet className="size-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Dompet Saya</h1>
        <p className="text-sm text-muted-foreground">
          Silakan masuk terlebih dahulu untuk mengakses saldo terpadu, pengaturan PIN Wallet, dan riwayat mutasi lengkap Anda.
        </p>
        <Button asChild>
          <Link href="/auth/login?redirect=/wallet">Masuk ke Akun</Link>
        </Button>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat saldo dan mutasi wallet..." />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-44 pt-8 sm:px-6 md:pb-24 md:pt-12 lg:px-8">
      {/* Header */}
      <header className="mx-auto max-w-3xl text-center">
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground">
          Dompet Terpadu Siswa &amp; Mentor
        </p>
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          Dompet Saya
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:mt-4 sm:text-base">
          Satu dompet untuk pembayaran program, pengembalian dana (refund), serta honor mengajar mentor lengkap dengan bukti transaksi.
        </p>
      </header>

      {/* Unified Gradient Wallet Card (Mobile & Tablet Friendly) */}
      <section className="mt-6 sm:mt-8">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 p-5 text-white shadow-lg sm:rounded-3xl sm:p-7">
          <div className="pointer-events-none absolute -right-14 -top-14 size-52 rounded-full bg-white/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 left-1/4 size-48 rounded-full bg-cyan-300/10 blur-3xl" />

          <div className="relative z-10 flex flex-col gap-5">
            {/* Top Row: Unified Balance + Role Badge */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-100/90">
                  <Wallet className="size-4 shrink-0" />
                  Total Saldo Wallet Terpadu
                </p>
                <p className="mt-1.5 truncate text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
                  {formatRupiah(totalBalance)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-emerald-50/90 sm:text-xs">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/12 px-2.5 py-1 tabular-nums backdrop-blur-sm">
                    Deposit &amp; Refund: <strong>{formatRupiah(studentBalance)}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/12 px-2.5 py-1 tabular-nums backdrop-blur-sm">
                    <GraduationCap className="size-3.5 shrink-0" />
                    Honor Mentor: <strong>{formatRupiah(mentorBalance)}</strong>
                  </span>
                  {totalPending > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300/40 bg-amber-400/20 px-2.5 py-1 font-medium text-amber-100 tabular-nums">
                      <Clock className="size-3 shrink-0" />
                      Diproses: {formatRupiah(totalPending)}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
                  {isMentor ? (
                    <>
                      <GraduationCap className="size-3.5 text-emerald-200" />
                      Akun Mentor
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="size-3.5 text-emerald-200" />
                      Akun Siswa
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Action Buttons (Mobile-Friendly Grid) */}
            <div className="grid grid-cols-1 gap-2.5 border-t border-white/15 pt-4 sm:grid-cols-3">
              <Button
                asChild
                size="sm"
                className="h-10 rounded-xl bg-white px-4 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 sm:text-sm"
              >
                <Link href="/programs">
                  <BookOpen className="mr-1.5 size-4 shrink-0" />
                  Belanja Program
                </Link>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPinModalOpen(true)}
                className="h-10 rounded-xl border-white/25 bg-white/10 px-4 text-xs font-medium text-white backdrop-blur-sm hover:bg-white/20 hover:text-white sm:text-sm"
              >
                <KeyRound className="mr-1.5 size-4 shrink-0" />
                {data?.has_pin ? 'Ubah PIN Wallet' : 'Atur PIN Wallet'}
              </Button>

              <Button
                type="button"
                size="sm"
                disabled={!isMentor || totalBalance < 10000}
                onClick={() => setWithdrawModalOpen(true)}
                className={
                  isMentor
                    ? 'h-10 rounded-xl border border-cyan-200/40 bg-cyan-400/25 px-4 text-xs font-semibold text-white backdrop-blur-sm hover:bg-cyan-400/35 disabled:opacity-50 sm:text-sm'
                    : 'h-10 rounded-xl border border-white/15 bg-black/20 px-4 text-xs font-medium text-white/70 hover:bg-black/20 sm:text-sm'
                }
              >
                {isMentor ? (
                  <>
                    <Download className="mr-1.5 size-4 shrink-0" />
                    Tarik Honor ke Rekening
                  </>
                ) : (
                  <>
                    <Lock className="mr-1.5 size-3.5 shrink-0" />
                    Tarik Honor (Khusus Mentor)
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Wallet Information & Terms (Directly above Riwayat Mutasi) */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card/80">
        <button
          type="button"
          onClick={() => setInfoOpen((prev) => !prev)}
          aria-expanded={infoOpen}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40 sm:px-5"
        >
          <span className="flex min-w-0 items-center gap-2.5 text-xs font-semibold text-foreground sm:text-sm">
            <Info className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate">Informasi &amp; Ketentuan Pengelolaan Wallet</span>
          </span>
          <ChevronDown
            className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
              infoOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {infoOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-border"
            >
              <div className="space-y-3 p-4 text-xs leading-relaxed text-muted-foreground sm:p-5 sm:text-sm">
                <ul className="space-y-2.5">
                  <li className="flex items-start gap-2.5">
                    <Wallet className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      <strong className="text-foreground">Saldo Terpadu Siswa &amp; Mentor:</strong>{' '}
                      Deposit, pengembalian dana (refund) program, dan honor mengajar kini digabung dalam satu saldo dompet agar lebih ringkas dan mudah digunakan.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Download className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400" />
                    <span>
                      <strong className="text-foreground">Tarik Honor ke Rekening (Khusus Mentor):</strong>{' '}
                      Fitur pencairan ke rekening bank hanya aktif untuk akun <strong>Mentor</strong> dengan minimal penarikan <strong>Rp10.000</strong>. Alurnya sederhana: <em>Diajukan → Diproses Admin / Selesai</em> (atau <em>Ditolak</em> jika data tidak sesuai dan saldo kembali otomatis).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <RotateCcw className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-400" />
                    <span>
                      <strong className="text-foreground">Alur Refund Program ke Wallet:</strong>{' '}
                      Pengembalian dana pesanan program yang memenuhi syarat akan masuk otomatis ke Saldo Wallet Anda dengan alur sederhana: <em>Pengajuan Refund → Dana Masuk Wallet (Selesai)</em> disertai bukti transaksi digital.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck
                      className={`mt-0.5 size-4 shrink-0 ${
                        data?.has_pin
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <span>
                      <strong className="text-foreground">
                        PIN Wallet ({data?.has_pin ? 'Aktif' : 'Belum diatur'}):
                      </strong>{' '}
                      PIN 6-digit khusus untuk pembayaran program dengan wallet dan penarikan honor. PIN ini terpisah dari <strong>PIN Poin</strong> di halaman Saldo &amp; Poin.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ReceiptText className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      <strong className="text-foreground">Bukti Transaksi:</strong>{' '}
                      Klik baris mutasi atau tombol <strong>Detail</strong> pada tabel di bawah untuk melihat rincian refund, rekening penarikan honor, linimasa status, serta bukti transaksi yang dapat dicetak.
                    </span>
                  </li>
                </ul>

                <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-xs">
                    <Link href="/saldo-dan-points">
                      <Coins className="mr-1.5 size-3.5" /> Buka Saldo &amp; Poin
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-xs">
                    <Link href="/orders">
                      <ShoppingBag className="mr-1.5 size-3.5" /> Riwayat Order
                    </Link>
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Toolbar: Count, Active Chips, Sort Select, Refresh, ViewToggle */}
      <div
        ref={resultsRef}
        className="mb-5 mt-8 flex flex-col gap-3 border-b border-border/70 pb-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <h2 className="mr-1 text-base font-semibold text-foreground sm:text-lg">
            Riwayat Mutasi Saldo
          </h2>
          <p className="text-muted-foreground tabular-nums">
            (<span className="font-semibold text-foreground">{filteredAndSorted.length}</span> data)
          </p>

          {searchActive && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Search className="size-3 text-muted-foreground" />
              <span className="max-w-[140px] truncate">{search.trim()}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {categoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
            >
              <span>{getWalletCategoryMeta(categoryFilter).label}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              <span>{getWalletStatusMeta(statusFilter).label}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              <RotateCcw className="size-3" /> Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Select value={sortBy} onValueChange={(val) => setSortBy(val as SortOption)}>
            <SelectTrigger
              aria-label="Urutkan mutasi wallet"
              className="h-9 w-[160px] rounded-lg bg-card text-xs sm:w-[175px]"
            >
              <ArrowUpDown className="mr-1.5 size-3.5 shrink-0 text-muted-foreground" />
              <SelectValue placeholder="Urutkan" />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground">
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.id} value={opt.id} className="text-xs">
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void fetchWallet()}
            className="h-9 rounded-lg text-xs"
          >
            <RefreshCw className={`mr-1.5 size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Segarkan</span>
          </Button>
          <ViewToggle view={view} onViewChange={setView} />
        </div>
      </div>

      {/* Mutation Content: Grid / Desktop Table / Mobile Stacked Cards */}
      {paginatedTxs.length > 0 ? (
        view === 'grid' ? (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedTxs.map((tx, idx) => {
              const catMeta = getWalletCategoryMeta(tx.category);
              const statusMeta = getWalletStatusMeta(tx.status);
              const isIn = tx.direction === 'in';
              return (
                <motion.div
                  key={tx.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.1) }}
                >
                  <Card className="flex h-full flex-col border-border bg-card shadow-none transition-colors hover:border-foreground/25">
                    <CardContent className="flex flex-1 flex-col gap-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="outline" className={catMeta.badgeClass}>
                          {catMeta.label}
                        </Badge>
                        <Badge variant="outline" className={statusMeta.badgeClass}>
                          {renderStatusIcon(tx.status)}
                          {tx.statusLabel}
                        </Badge>
                      </div>

                      <div className="space-y-1">
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                          {tx.description}
                        </p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {tx.referenceCode} · {formatWalletDate(tx.createdAt)}
                        </p>
                      </div>

                      <div className="mt-auto flex items-end justify-between gap-2 border-t border-border pt-3">
                        <div>
                          <p className="text-[10px] text-muted-foreground">Nominal</p>
                          <p
                            className={`text-base font-bold tabular-nums ${
                              isIn
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isIn ? '+' : '-'}
                            {formatRupiah(tx.amount)}
                          </p>
                        </div>
                        <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-xs">
                          <Link href={`/wallet/${tx.id}`}>
                            <ReceiptText className="mr-1.5 size-3.5" />
                            Detail
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Landscape Table */}
            <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleColumnSort('date')}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
                        >
                          Tanggal {renderSortIcon('date')}
                        </button>
                      </th>
                      <th className="px-4 py-3.5">Kategori</th>
                      <th className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleColumnSort('desc')}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
                        >
                          Keterangan &amp; Referensi {renderSortIcon('desc')}
                        </button>
                      </th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleColumnSort('amount')}
                          className="ml-auto inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
                        >
                          Nominal {renderSortIcon('amount')}
                        </button>
                      </th>
                      <th className="px-4 py-3.5 text-right">Saldo Akhir</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedTxs.map((tx) => {
                      const catMeta = getWalletCategoryMeta(tx.category);
                      const statusMeta = getWalletStatusMeta(tx.status);
                      const isIn = tx.direction === 'in';
                      return (
                        <tr key={tx.id} className="transition-colors hover:bg-muted/40">
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground tabular-nums">
                            {formatWalletDate(tx.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <Badge variant="outline" className={catMeta.badgeClass}>
                              {catMeta.label}
                            </Badge>
                          </td>
                          <td className="max-w-[300px] px-4 py-3.5">
                            <Link
                              href={`/wallet/${tx.id}`}
                              className="block truncate font-semibold text-foreground transition-colors hover:text-primary"
                            >
                              {tx.description}
                            </Link>
                            <p className="mt-0.5 text-[11px] font-mono text-muted-foreground">
                              {tx.referenceCode}
                              {tx.hasProof ? ' · Bukti tersedia' : ''}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <Badge variant="outline" className={statusMeta.badgeClass}>
                              {renderStatusIcon(tx.status)}
                              {tx.statusLabel}
                            </Badge>
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums ${
                              isIn
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1">
                              {isIn ? (
                                <ArrowDownLeft className="size-3.5" />
                              ) : (
                                <ArrowUpRight className="size-3.5" />
                              )}
                              {isIn ? '+' : '-'}
                              {formatRupiah(tx.amount)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs font-semibold tabular-nums text-foreground">
                            {formatRupiah(tx.balanceAfter)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-xs">
                              <Link href={`/wallet/${tx.id}`}>
                                Detail
                                <ChevronRight className="ml-1 size-3.5" />
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile & Small Tablet Stacked Card View */}
            <div className="grid gap-2.5 md:hidden">
              {paginatedTxs.map((tx) => {
                const catMeta = getWalletCategoryMeta(tx.category);
                const statusMeta = getWalletStatusMeta(tx.status);
                const isIn = tx.direction === 'in';
                return (
                  <Link key={tx.id} href={`/wallet/${tx.id}`} className="block">
                    <Card className="overflow-hidden border-border bg-card shadow-none transition-colors hover:border-foreground/30">
                      <CardContent className="space-y-2.5 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge variant="outline" className={catMeta.badgeClass}>
                            {catMeta.label}
                          </Badge>
                          <Badge variant="outline" className={statusMeta.badgeClass}>
                            {renderStatusIcon(tx.status)}
                            {tx.statusLabel}
                          </Badge>
                        </div>

                        <div>
                          <p className="text-sm font-semibold leading-snug text-foreground">
                            {tx.description}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                            {tx.referenceCode} · {formatWalletDate(tx.createdAt)}
                          </p>
                        </div>

                        <div className="flex items-end justify-between border-t border-border pt-2.5">
                          <div>
                            <p
                              className={`text-sm font-bold tabular-nums ${
                                isIn
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {isIn ? '+' : '-'}
                              {formatRupiah(tx.amount)}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              Sisa: <span className="font-semibold text-foreground">{formatRupiah(tx.balanceAfter)}</span>
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                            Lihat Detail
                            <ChevronRight className="size-3.5" />
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </>
        )
      ) : (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-border bg-card/50 p-6 text-center">
          <div>
            <Wallet className="mx-auto mb-3 size-8 text-muted-foreground" />
            <h3 className="text-base font-semibold text-foreground">
              {hasAnyFilter ? 'Mutasi tidak ditemukan' : 'Belum ada riwayat mutasi'}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasAnyFilter
                ? 'Ubah kata kunci, kategori, atau status melalui panel kiri bawah.'
                : 'Transaksi pembayaran, refund program, honor mengajar, dan penarikan akan tampil di sini.'}
            </p>
            {hasAnyFilter && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetAllFilters}
                className="mt-4 min-h-10"
              >
                <RotateCcw className="mr-2 size-4" />
                Reset semua filter
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Pagination */}
      {filteredAndSorted.length > 0 && (
        <nav
          aria-label="Navigasi halaman mutasi wallet"
          className="mt-8 flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between md:pl-16"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
            <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
              Menampilkan <span className="font-medium text-foreground">{startIndex + 1}</span>–
              <span className="font-medium text-foreground">{endIndex}</span> dari{' '}
              <span className="font-medium text-foreground">{filteredAndSorted.length}</span> mutasi
            </p>

            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-xs text-muted-foreground">Per halaman:</span>
              <Select
                value={String(perPage)}
                onValueChange={(value) => setPerPage(Number(value))}
              >
                <SelectTrigger
                  aria-label="Jumlah mutasi per halaman"
                  className="h-9 w-[76px] bg-card text-xs tabular-nums"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover text-popover-foreground">
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <SelectItem key={size} value={String(size)} className="text-xs tabular-nums">
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage <= 1 || loading}
              onClick={() => handlePageChange(safePage - 1)}
              className="min-h-11 gap-1 px-3.5 text-xs sm:min-h-9"
            >
              <ChevronLeft className="size-4" />
              Prev
            </Button>

            <span className="px-2 text-xs font-medium text-muted-foreground tabular-nums sm:hidden">
              Hal {safePage} / {totalPages}
            </span>

            <div className="hidden items-center gap-1 sm:flex">
              {visiblePageNumbers.map((pageNum) => {
                const isActive = pageNum === safePage;
                return (
                  <Button
                    key={pageNum}
                    type="button"
                    variant={isActive ? 'default' : 'outline'}
                    size="icon"
                    disabled={loading}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handlePageChange(pageNum)}
                    className="size-9 text-xs tabular-nums"
                  >
                    {pageNum}
                  </Button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages || loading}
              onClick={() => handlePageChange(safePage + 1)}
              className="min-h-11 gap-1 px-3.5 text-xs sm:min-h-9"
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </nav>
      )}

      {/* Mentor Honor Recap & Digital Payslip (moved from Workspace Schedule) */}
      {isMentor && <MentorHonorSection />}

      {/* PIN Wallet Dialog */}
      <Dialog open={pinModalOpen} onOpenChange={setPinModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-emerald-600 dark:text-emerald-400" />
              {data?.has_pin ? 'Ubah PIN Wallet 6-Digit' : 'Atur PIN Wallet 6-Digit'}
            </DialogTitle>
            <DialogDescription>
              PIN 6-digit ini khusus untuk otentikasi transaksi dan penarikan <strong>Saldo Wallet</strong> (terpisah dari PIN Poin).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="wallet-new-pin">Masukkan 6 Digit Angka</Label>
            <Input
              id="wallet-new-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="••••••"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              disabled={pinLoading}
              autoFocus
              className="h-11 text-center font-mono text-lg tracking-[0.4em]"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="ghost"
              disabled={pinLoading}
              onClick={() => {
                setPinModalOpen(false);
                setPinInput('');
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={() => void handleSavePin()}
              disabled={pinLoading || pinInput.length !== 6}
            >
              {pinLoading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                'Simpan PIN Wallet'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Withdraw Honor Dialog (Mentor Only) */}
      <Dialog open={withdrawModalOpen} onOpenChange={setWithdrawModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Download className="size-5 text-emerald-600 dark:text-emerald-400" />
              Tarik Honor ke Rekening
            </DialogTitle>
            <DialogDescription>
              Khusus akun Mentor. Saldo tersedia: <strong>{formatRupiah(totalBalance)}</strong> (minimal Rp10.000).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2 text-sm">
            <div>
              <Label htmlFor="w-amount">Nominal Penarikan (Rp)</Label>
              <Input
                id="w-amount"
                type="number"
                inputMode="numeric"
                placeholder="Contoh: 150000"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="w-bank">Nama Bank</Label>
                <Input
                  id="w-bank"
                  placeholder="BCA / Mandiri / BNI / BRI"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="w-acc-num">Nomor Rekening</Label>
                <Input
                  id="w-acc-num"
                  inputMode="numeric"
                  placeholder="1234567890"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="w-acc-name">Nama Pemilik Rekening</Label>
              <Input
                id="w-acc-name"
                placeholder="Sesuai buku tabungan"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="w-pin">PIN Wallet (6 Digit)</Label>
              <Input
                id="w-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="••••••"
                value={withdrawPin}
                onChange={(e) => setWithdrawPin(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            <div>
              <Label htmlFor="w-notes">Catatan (Opsional)</Label>
              <Input
                id="w-notes"
                placeholder="Contoh: Pencairan honor sesi bulan ini"
                value={withdrawNotes}
                onChange={(e) => setWithdrawNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={() => setWithdrawModalOpen(false)}>
              Batal
            </Button>
            <Button type="button" onClick={() => void handleWithdraw()} disabled={withdrawLoading}>
              {withdrawLoading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                'Ajukan Penarikan'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mobile Backdrop */}
      <AnimatePresence>
        {openPanel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] md:hidden"
            aria-hidden="true"
            onClick={() => setOpenPanel(null)}
          />
        )}
      </AnimatePresence>

      {/* Unified Bottom-Left Floating Dock & Side Panel */}
      <div
        ref={floatingDockRef}
        aria-label="Panel pencarian dan filter wallet"
        className="fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6"
      >
        <AnimatePresence>
          {openPanel && (
            <motion.div
              key={openPanel}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className={`absolute bottom-full left-0 mb-3 flex max-h-[68vh] flex-col overflow-hidden rounded-2xl border border-border bg-card/98 shadow-2xl backdrop-blur-md md:bottom-0 md:left-full md:mb-0 md:ml-3 md:max-h-[78vh] ${
                openPanel === 'A'
                  ? 'w-[calc(100vw-24px)] max-w-[360px] md:w-[340px]'
                  : 'w-[calc(100vw-24px)] max-w-[400px] md:w-[370px]'
              }`}
            >
              {/* Panel Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex size-7 items-center justify-center rounded-lg ${
                      openPanel === 'A'
                        ? 'bg-primary/10 text-primary'
                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {openPanel === 'A' ? <Search className="size-4" /> : <ListFilter className="size-4" />}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold leading-tight text-foreground">
                      {openPanel === 'A' ? 'Cari Mutasi' : 'Filter & Urutkan'}
                    </h3>
                    <p className="text-[11px] leading-tight text-muted-foreground">
                      {openPanel === 'A'
                        ? 'Referensi, keterangan, atau nominal'
                        : 'Kategori, status, dan urutan data'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  aria-label="Tutup panel"
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Panel Body */}
              <div className="overflow-y-auto p-4">
                {openPanel === 'A' && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      ref={searchInputRef}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setOpenPanel(null);
                      }}
                      placeholder="Cari refund, tarik honor, BCA, TRF..."
                      className="h-10 rounded-xl bg-background pl-9 pr-9 text-sm"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        aria-label="Hapus kata kunci"
                        className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {openPanel === 'B' && (
                  <div className="space-y-4">
                    <section className="rounded-xl border border-border/80 bg-muted/20 p-3">
                      <h4 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                        Kategori Mutasi
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {CATEGORY_OPTIONS.map((opt) => {
                          const isActive = categoryFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setCategoryFilter(opt.id)}
                              className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                                isActive
                                  ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-zinc-950'
                                  : 'border-border bg-background text-foreground hover:bg-muted'
                              }`}
                            >
                              {opt.label}
                              {isActive && <Check className="ml-1 size-3" />}
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <section className="rounded-xl border border-border/80 bg-muted/20 p-3">
                      <h4 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                        Status Transaksi
                      </h4>
                      <div className="grid grid-cols-2 gap-1.5">
                        {STATUS_OPTIONS.map((opt) => {
                          const isActive = statusFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setStatusFilter(opt.id)}
                              className={`flex h-9 items-center justify-between rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                                isActive
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-background text-foreground hover:bg-muted'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {isActive && <Check className="size-3 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <section className="rounded-xl border border-border/80 bg-muted/20 p-3">
                      <h4 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                        Urutkan
                      </h4>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SORT_OPTIONS.map((opt) => {
                          const isActive = sortBy === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setSortBy(opt.id)}
                              className={`flex h-9 items-center justify-between rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                                isActive
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-background text-foreground hover:bg-muted'
                              }`}
                            >
                              <span className="truncate">{opt.label}</span>
                              {isActive && <Check className="ml-1 size-3 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-2.5">
                <span className="text-xs text-muted-foreground tabular-nums">
                  <strong className="font-semibold text-foreground">{filteredAndSorted.length}</strong>{' '}
                  mutasi cocok
                </span>
                <div className="flex items-center gap-1.5">
                  {((openPanel === 'A' && searchActive) || (openPanel === 'B' && filterActiveCount > 0)) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (openPanel === 'A') setSearch('');
                        else {
                          setCategoryFilter('all');
                          setStatusFilter('all');
                          setSortBy('date_desc');
                        }
                      }}
                      className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Reset
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpenPanel(null)}
                    className="h-8 rounded-lg px-3 text-xs"
                  >
                    {openPanel === 'A' ? 'Lihat hasil' : 'Terapkan'}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Vertical Trigger Dock */}
        <div className="flex flex-col items-stretch gap-1 rounded-2xl border border-border/90 bg-card/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'A' ? null : 'A'))}
            aria-expanded={openPanel === 'A'}
            aria-label="Cari mutasi wallet"
            title="Cari mutasi"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'A' || searchActive
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {openPanel === 'A' ? <X className="size-4 shrink-0" /> : <Search className="size-4 shrink-0" />}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'A'
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Cari
            </span>
            {searchActive && openPanel !== 'A' && (
              <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-emerald-400 ring-2 ring-primary" />
            )}
          </button>

          <div className="mx-2 h-px bg-border/70" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'B' ? null : 'B'))}
            aria-expanded={openPanel === 'B'}
            aria-label="Filter dan urutkan mutasi"
            title="Filter & Urutkan"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'B' || filterActiveCount > 0
                ? 'bg-emerald-600 text-white shadow-sm dark:bg-emerald-500 dark:text-zinc-950'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {openPanel === 'B' ? <X className="size-4 shrink-0" /> : <ListFilter className="size-4 shrink-0" />}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'B'
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Filter
            </span>
            {filterActiveCount > 0 && openPanel !== 'B' && (
              <span className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-emerald-700 tabular-nums shadow-sm dark:bg-zinc-950 dark:text-emerald-400">
                {filterActiveCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
