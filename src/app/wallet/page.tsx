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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ViewToggle, type ViewMode } from '@/components/ui/view-toggle';
import { MentorHonorSection } from '@/components/wallet/MentorHonorSection';
import { PageLoader } from '@/components/ui/loaders';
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
  const { isAuthenticated, isLoading: authLoading, user } = useAuthStore();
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
      if (res.data) {
        setData(res.data);
        const primaryChannel = res.data.primary_withdrawal_channel;
        if (primaryChannel) {
          setBankName((prev) => prev || primaryChannel.bank_name || '');
          setAccountNumber((prev) => prev || primaryChannel.bank_account_number || '');
          setAccountName((prev) => prev || primaryChannel.bank_account_name || '');
        }
      }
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
      ].some((value) => value.toLocaleLowerCase('id-ID').includes(normalizedSearch));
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

  const searchActive = Boolean(search.trim());
  const hasAnyFilter =
    searchActive || categoryFilter !== 'all' || statusFilter !== 'all' || sortBy !== 'date_desc';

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

      {/* Transactions History */}
      <Card className="border-zinc-200 shadow-sm dark:border-zinc-800">
        <CardHeader>
          <CardTitle className="text-xl">Riwayat Mutasi Saldo</CardTitle>
          <CardDescription>Catatan ledger mutasi kredit dan debit terkini.</CardDescription>
        </CardHeader>
        <CardContent>
          {!data?.recent_transactions?.length ? (
            <div className="py-12 text-center text-zinc-500">
              <Wallet className="size-10 mx-auto text-zinc-400 mb-2 opacity-60" />
              <p>Belum ada transaksi mutasi di dompet Anda.</p>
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
      )}
        </CardContent>
      </Card>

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
              Khusus akun Mentor. Saldo tersedia:{' '}
              <strong>{formatRupiah(totalBalance)}</strong> (minimal Rp10.000). Rekening yang Anda
              gunakan akan tersimpan sebagai <strong>Withdrawal Channel</strong> (dapat juga diubah
              di menu Pengaturan).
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

    </main>
  );
}
