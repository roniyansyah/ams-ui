'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  FileText,
  KeyRound,
  Layers,
  ListFilter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Wallet,
  X,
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
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

type MutationSourceFilter = 'all' | 'saldo' | 'point';
type MutationDirectionFilter = 'all' | 'in' | 'out';
type SortOption =
  | 'date_desc'
  | 'date_asc'
  | 'amount_desc'
  | 'amount_asc'
  | 'desc_asc'
  | 'desc_desc';
type FloatingPanelKey = 'A' | 'B' | 'C' | null;

const PAGE_SIZE_OPTIONS = [6, 10, 12, 20, 50] as const;

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'date_desc', label: 'Terbaru' },
  { id: 'date_asc', label: 'Terlama' },
  { id: 'amount_desc', label: 'Nominal Terbesar' },
  { id: 'amount_asc', label: 'Nominal Terkecil' },
  { id: 'desc_asc', label: 'Keterangan A–Z' },
  { id: 'desc_desc', label: 'Keterangan Z–A' },
];

interface UnifiedMutation {
  uid: string;
  source: 'saldo' | 'point';
  direction: 'in' | 'out';
  rawType: string;
  referenceLabel: string;
  description: string;
  amount: number;
  balanceAfter: number | null;
  createdAt: string;
}

function formatRupiah(value?: string | number | null): string {
  const amount = Number(value ?? 0);
  if (amount <= 0) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function humanizeReference(raw?: string | null): string {
  if (!raw) return 'Umum';
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getRawTypeLabel(source: 'saldo' | 'point', rawType: string): string {
  if (source === 'saldo') {
    return rawType === 'credit' ? 'Saldo Masuk' : 'Saldo Keluar';
  }
  if (rawType === 'earn') return 'Poin Masuk';
  if (rawType === 'expire') return 'Kedaluwarsa';
  return 'Poin Keluar';
}

export default function SaldoDanPointsPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();

  // Wallet state
  const [studentBalance, setStudentBalance] = useState<number>(0);
  const [studentPending, setStudentPending] = useState<number>(0);
  const [mentorBalance, setMentorBalance] = useState<number>(0);
  const [hasWalletPin, setHasWalletPin] = useState<boolean>(false);
  const [walletTxs, setWalletTxs] = useState<any[]>([]);

  // Separate PIN Poin modal state
  const [hasPointPin, setHasPointPin] = useState<boolean>(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinSaving, setPinSaving] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  // Points state
  const [pointBalance, setPointBalance] = useState<number>(0);
  const [totalEarned, setTotalEarned] = useState<number>(0);
  const [totalSpent, setTotalSpent] = useState<number>(0);
  const [pointTxs, setPointTxs] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);

  // Filters, sorting, pagination & view state (matching /programs, /store & /orders)
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<MutationSourceFilter>('all');
  const [directionFilter, setDirectionFilter] = useState<MutationDirectionFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');
  const [view, setView] = useState<ViewMode>('list');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(10);
  const [openPanel, setOpenPanel] = useState<FloatingPanelKey>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const floatingDockRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const fetchData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [walletRes, pointsRes] = await Promise.all([
        apiClient.wallet.me().catch(() => null),
        apiClient.points.me().catch(() => null),
      ]);

      if (walletRes?.data) {
        setStudentBalance(Number(walletRes.data.student_wallet?.balance ?? 0));
        setStudentPending(Number(walletRes.data.student_wallet?.pending_balance ?? 0));
        setMentorBalance(Number(walletRes.data.mentor_wallet?.balance ?? 0));
        setHasWalletPin(Boolean(walletRes.data.has_pin));
        setWalletTxs(
          Array.isArray(walletRes.data.recent_transactions)
            ? walletRes.data.recent_transactions
            : []
        );
      }

      if (pointsRes?.data) {
        setPointBalance(Number(pointsRes.data.balance ?? 0));
        setTotalEarned(Number(pointsRes.data.total_earned ?? 0));
        setTotalSpent(Number(pointsRes.data.total_spent ?? 0));
        setHasPointPin(Boolean(pointsRes.data.has_pin));
        const txData = pointsRes.data.transactions as any;
        const txItems = txData?.data || txData || [];
        setPointTxs(Array.isArray(txItems) ? txItems : []);
      }
    } catch (err) {
      console.error('Failed to load saldo & points:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleSavePointPin = async () => {
    if (!/^\d{6}$/.test(pinInput)) {
      alertActions.error('PIN Poin tidak valid', 'PIN Poin harus berupa 6 digit angka.');
      return;
    }
    setPinSaving(true);
    try {
      await apiClient.points.setPin(pinInput);
      setHasPointPin(true);
      setPinModalOpen(false);
      setPinInput('');
      alertActions.success(
        'PIN Poin tersimpan',
        'PIN Poin 6-digit Anda aktif dan terpisah dari PIN Saldo Wallet.'
      );
    } catch (err) {
      alertActions.error('Gagal menyimpan PIN Poin', getErrorMessage(err));
    } finally {
      setPinSaving(false);
    }
  };

  // Auto-focus search when Panel A opens
  useEffect(() => {
    if (openPanel === 'A') {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 80);
      return () => window.clearTimeout(id);
    }
  }, [openPanel]);

  // Close floating panel on outside pointer or Escape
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

  // Merge wallet & point mutations into unified list
  const unifiedMutations = useMemo<UnifiedMutation[]>(() => {
    const saldoRows: UnifiedMutation[] = walletTxs.map((tx: any) => {
      const rawType = String(tx.type ?? '').toLowerCase();
      const isCredit = rawType === 'credit';
      return {
        uid: `saldo-${tx.id}`,
        source: 'saldo',
        direction: isCredit ? 'in' : 'out',
        rawType,
        referenceLabel: humanizeReference(tx.reference_type),
        description: tx.description || 'Transaksi Saldo Wallet',
        amount: Math.abs(Number(tx.amount ?? 0)),
        balanceAfter: tx.balance_after !== undefined ? Number(tx.balance_after) : null,
        createdAt: tx.created_at || new Date().toISOString(),
      };
    });

    const pointRows: UnifiedMutation[] = pointTxs.map((tx: any) => {
      const rawType = String(tx.type ?? '').toLowerCase();
      const isEarn = rawType === 'earn';
      return {
        uid: `point-${tx.id}`,
        source: 'point',
        direction: isEarn ? 'in' : 'out',
        rawType,
        referenceLabel: humanizeReference(tx.source_type),
        description: tx.description || 'Transaksi Poin Reward',
        amount: Math.abs(Number(tx.amount ?? 0)),
        balanceAfter: tx.balance_after !== undefined ? Number(tx.balance_after) : null,
        createdAt: tx.created_at || new Date().toISOString(),
      };
    });

    return [...saldoRows, ...pointRows];
  }, [walletTxs, pointTxs]);

  const saldoCount = useMemo(
    () => unifiedMutations.filter((m) => m.source === 'saldo').length,
    [unifiedMutations]
  );
  const pointCount = useMemo(
    () => unifiedMutations.filter((m) => m.source === 'point').length,
    [unifiedMutations]
  );
  const inCount = useMemo(
    () =>
      unifiedMutations.filter(
        (m) => (sourceFilter === 'all' || m.source === sourceFilter) && m.direction === 'in'
      ).length,
    [unifiedMutations, sourceFilter]
  );
  const outCount = useMemo(
    () =>
      unifiedMutations.filter(
        (m) => (sourceFilter === 'all' || m.source === sourceFilter) && m.direction === 'out'
      ).length,
    [unifiedMutations, sourceFilter]
  );

  const normalizedSearch = search.trim().toLocaleLowerCase('id-ID');

  const filteredAndSorted = useMemo(() => {
    const filtered = unifiedMutations.filter((m) => {
      if (sourceFilter !== 'all' && m.source !== sourceFilter) return false;
      if (directionFilter !== 'all' && m.direction !== directionFilter) return false;
      if (!normalizedSearch) return true;

      const haystacks = [
        m.source === 'saldo' ? 'saldo wallet rupiah' : 'poin point reward',
        getRawTypeLabel(m.source, m.rawType),
        m.referenceLabel,
        m.description,
        String(m.amount),
        formatDate(m.createdAt),
      ];
      return haystacks.some((h) => h.toLocaleLowerCase('id-ID').includes(normalizedSearch));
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
  }, [unifiedMutations, sourceFilter, directionFilter, normalizedSearch, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, filteredAndSorted.length);
  const paginatedMutations = filteredAndSorted.slice(startIndex, endIndex);

  useEffect(() => {
    setPage(1);
  }, [search, sourceFilter, directionFilter, sortBy, perPage]);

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
  const sourceActiveCount = sourceFilter !== 'all' ? 1 : 0;
  const directionActiveCount = directionFilter !== 'all' ? 1 : 0;
  const sortActive = sortBy !== 'date_desc';
  const panelCActiveCount = directionActiveCount + (sortActive ? 1 : 0);
  const hasAnyFilter = searchActive || sourceActiveCount > 0 || directionActiveCount > 0 || sortActive;

  const resetAllFilters = () => {
    setSearch('');
    setSourceFilter('all');
    setDirectionFilter('all');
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

  const formatMutationAmount = (m: UnifiedMutation) => {
    const prefix = m.direction === 'in' ? '+' : '-';
    if (m.source === 'saldo') {
      return `${prefix}${formatRupiah(m.amount)}`;
    }
    return `${prefix}${m.amount.toLocaleString('id-ID')} Poin`;
  };

  const formatBalanceAfter = (m: UnifiedMutation) => {
    if (m.balanceAfter === null) return '-';
    if (m.source === 'saldo') {
      return formatRupiah(m.balanceAfter);
    }
    return `${m.balanceAfter.toLocaleString('id-ID')} Poin`;
  };

  if (authLoading) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat saldo dan poin..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <Wallet className="size-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Saldo &amp; Poin</h1>
        <p className="text-sm text-muted-foreground">
          Saldo Wallet dan Poin bersifat pribadi. Silakan masuk terlebih dahulu untuk memantau saldo, poin, dan seluruh riwayat mutasi akun Anda.
        </p>
        <Button asChild>
          <Link href="/auth/login?redirect=/saldo-dan-points">Masuk ke Akun</Link>
        </Button>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-44 pt-8 sm:px-6 md:pb-24 md:pt-12 lg:px-8">
      {/* Header (matching /programs, /store & /orders) */}
      <header className="mx-auto max-w-3xl text-center">
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground">
          Keuangan &amp; Reward Pribadi
        </p>
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          Saldo &amp; Poin
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:mt-4 sm:text-base">
          Pantau saldo wallet, poin reward pribadi, serta seluruh riwayat mutasi masuk dan keluar dalam satu halaman terpadu.
        </p>
      </header>

      {/* Minimalist Gradient Bar Cards (Mobile & Tablet Friendly) */}
      <section className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:gap-4 md:grid-cols-2">
        {/* Saldo Wallet Aktif — Gradient Bar */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 p-4 text-white shadow-md sm:p-5">
          <div className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-white/10 blur-2xl" />
          <div className="relative z-10 flex flex-col gap-3 sm:gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-100/90 sm:text-xs">
                  <Wallet className="size-3.5 shrink-0" />
                  Saldo Wallet Aktif
                </p>
                <p className="mt-1 truncate text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                  {formatRupiah(studentBalance)}
                </p>
                <p className="mt-1 text-[11px] text-emerald-100/80 tabular-nums">
                  Tertahan {formatRupiah(studentPending)}
                  {mentorBalance > 0 ? ` · Mentor ${formatRupiah(mentorBalance)}` : ` · ${saldoCount} mutasi`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                asChild
                size="sm"
                className="h-9 rounded-xl bg-white px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                <Link href="/programs">
                  <BookOpen className="mr-1.5 size-3.5 shrink-0" />
                  <span className="truncate">Beli Program</span>
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="h-9 rounded-xl border-white/25 bg-white/10 px-2.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
              >
                <Link href="/wallet">
                  <KeyRound className="mr-1.5 size-3.5 shrink-0" />
                  <span className="truncate">Kelola Wallet &amp; PIN</span>
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Saldo Poin Aktif — Gradient Bar */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 via-amber-600 to-orange-800 p-4 text-white shadow-md sm:p-5">
          <div className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-white/15 blur-2xl" />
          <div className="relative z-10 flex flex-col gap-3 sm:gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-amber-50/90 sm:text-xs">
                  <Coins className="size-3.5 shrink-0" />
                  Saldo Poin Aktif
                </p>
                <p className="mt-1 flex items-baseline gap-1.5 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                  <span>{pointBalance.toLocaleString('id-ID')}</span>
                  <span className="text-xs font-medium text-amber-100/90 sm:text-sm">Poin</span>
                </p>
                <p className="mt-1 text-[11px] text-amber-50/85 tabular-nums">
                  Masuk {totalEarned.toLocaleString('id-ID')} · Keluar {totalSpent.toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                asChild
                size="sm"
                className="h-9 rounded-xl bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-50"
              >
                <Link href="/store">
                  <ShoppingBag className="mr-1.5 size-3.5 shrink-0" />
                  <span className="truncate">Tukar di Store</span>
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPinModalOpen(true)}
                className="h-9 rounded-xl border-white/25 bg-white/10 px-2.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
              >
                <KeyRound className="mr-1.5 size-3.5 shrink-0" />
                <span className="truncate">Kelola PIN Poin</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Rules Dropdown */}
      <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card/70">
        <button
          type="button"
          onClick={() => setRulesOpen((prev) => !prev)}
          aria-expanded={rulesOpen}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        >
          <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground sm:text-sm">
            <FileText className="size-4 shrink-0 text-primary" />
            <span className="truncate">Peraturan Pengelolaan Saldo &amp; Poin</span>
          </span>
          <ChevronDown
            className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
              rulesOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {rulesOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-border"
            >
              <div className="space-y-3 p-4 text-xs leading-relaxed text-muted-foreground">
                <ul className="space-y-2.5">
                  <li className="flex items-start gap-2.5">
                    <Wallet className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      <strong className="text-foreground">Saldo Wallet:</strong> Digunakan untuk pembayaran program, menerima pengembalian dana (refund), serta menampung honor mentor yang dapat ditarik ke rekening.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Coins className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                      <strong className="text-foreground">Poin Reward:</strong> Bersifat pribadi (tidak ditampilkan publik di halaman ini), diperoleh dari aktivitas belajar/misi, dan dapat ditukarkan dengan produk di Store.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck
                      className={`mt-0.5 size-3.5 shrink-0 ${
                        hasWalletPin
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <span>
                      <strong className="text-foreground">
                        PIN Wallet ({hasWalletPin ? 'Aktif' : 'Belum diatur'}):
                      </strong>{' '}
                      Terpisah dari PIN Poin. Digunakan khusus untuk otentikasi pembayaran dompet dan penarikan saldo melalui menu <strong>Kelola Wallet &amp; PIN</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <KeyRound
                      className={`mt-0.5 size-3.5 shrink-0 ${
                        hasPointPin
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <span>
                      <strong className="text-foreground">
                        PIN Poin ({hasPointPin ? 'Aktif' : 'Belum diatur'}):
                      </strong>{' '}
                      PIN 6-digit khusus untuk menjaga keamanan penukaran Poin Reward melalui menu <strong>Kelola PIN Poin</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Layers className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span>
                      <strong className="text-foreground">Transparansi Mutasi:</strong> Seluruh transaksi masuk dan keluar Saldo maupun Poin tercatat otomatis di tabel mutasi serta dapat dicari, difilter, dan diurutkan kapan saja.
                    </span>
                  </li>
                </ul>

                <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-xs">
                    <Link href="/wallet">
                      <Wallet className="mr-1.5 size-3.5" /> Kelola Wallet &amp; PIN
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPinModalOpen(true)}
                    className="h-8 rounded-lg text-xs"
                  >
                    <KeyRound className="mr-1.5 size-3.5" /> Kelola PIN Poin
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Dedicated Kelola PIN Poin Dialog */}
      <Dialog open={pinModalOpen} onOpenChange={setPinModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="size-5 text-amber-500" />
              {hasPointPin ? 'Ubah PIN Poin' : 'Atur PIN Poin'}
            </DialogTitle>
            <DialogDescription>
              PIN 6-digit ini khusus untuk keamanan penukaran <strong>Poin Reward</strong> dan terpisah dari PIN Saldo Wallet.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="saldo-poin-pin">PIN Poin 6 Digit Angka</Label>
            <Input
              id="saldo-poin-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="••••••"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              disabled={pinSaving}
              autoFocus
              className="h-11 text-center font-mono text-lg tracking-[0.4em]"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="ghost"
              disabled={pinSaving}
              onClick={() => {
                setPinModalOpen(false);
                setPinInput('');
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={() => void handleSavePointPin()}
              disabled={pinSaving || pinInput.length !== 6}
            >
              {pinSaving ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                'Simpan PIN Poin'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Toolbar: Count, Active Chips, Sort Select, Refresh, ViewToggle */}
      <div
        ref={resultsRef}
        className="mb-5 mt-9 flex flex-col gap-3 border-b border-border/70 pb-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <h2 className="mr-1 text-base font-semibold text-foreground sm:text-lg">
            Riwayat Mutasi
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

          {sourceFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setSourceFilter('all')}
              className={
                sourceFilter === 'saldo'
                  ? 'inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300'
              }
            >
              <span>{sourceFilter === 'saldo' ? 'Mutasi Saldo' : 'Mutasi Poin'}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {directionFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setDirectionFilter('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              <span>{directionFilter === 'in' ? 'Masuk (+)' : 'Keluar (-)'}</span>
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
              aria-label="Urutkan mutasi"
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
            onClick={() => void fetchData()}
            className="h-9 rounded-lg text-xs"
          >
            <RefreshCw className={`mr-1.5 size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Segarkan</span>
          </Button>
          <ViewToggle view={view} onViewChange={setView} />
        </div>
      </div>

      {/* Mutation Content (Table / Mobile List / Grid) */}
      {loading && unifiedMutations.length === 0 ? (
        <PageLoader text="Memuat riwayat mutasi saldo & poin..." />
      ) : paginatedMutations.length > 0 ? (
        view === 'grid' ? (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedMutations.map((m, idx) => {
              const isIn = m.direction === 'in';
              const isSaldo = m.source === 'saldo';
              return (
                <motion.div
                  key={m.uid}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.1) }}
                >
                  <Card className="flex h-full flex-col border-border bg-card shadow-none transition-colors hover:border-foreground/25">
                    <CardContent className="flex flex-1 flex-col gap-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <Badge
                          variant="outline"
                          className={
                            isSaldo
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }
                        >
                          {isSaldo ? (
                            <Wallet className="mr-1 size-3" />
                          ) : (
                            <Coins className="mr-1 size-3" />
                          )}
                          {isSaldo ? 'Saldo' : 'Poin'}
                        </Badge>

                        <Badge
                          variant="outline"
                          className={
                            isIn
                              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                          }
                        >
                          {isIn ? (
                            <ArrowDownLeft className="mr-1 size-3" />
                          ) : (
                            <ArrowUpRight className="mr-1 size-3" />
                          )}
                          {getRawTypeLabel(m.source, m.rawType)}
                        </Badge>
                      </div>

                      <div className="space-y-1">
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                          {m.description}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {m.referenceLabel} · {formatDate(m.createdAt)}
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
                            {formatMutationAmount(m)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-muted-foreground">
                            {isSaldo ? 'Saldo Akhir' : 'Poin Akhir'}
                          </p>
                          <p className="text-xs font-semibold tabular-nums text-foreground">
                            {formatBalanceAfter(m)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Landscape Table View */}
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
                      <th className="px-4 py-3.5">Sumber</th>
                      <th className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleColumnSort('desc')}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
                        >
                          Keterangan &amp; Referensi {renderSortIcon('desc')}
                        </button>
                      </th>
                      <th className="px-4 py-3.5">Tipe</th>
                      <th className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleColumnSort('amount')}
                          className="ml-auto inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
                        >
                          Nominal {renderSortIcon('amount')}
                        </button>
                      </th>
                      <th className="px-4 py-3.5 text-right">Saldo / Poin Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedMutations.map((m) => {
                      const isIn = m.direction === 'in';
                      const isSaldo = m.source === 'saldo';
                      return (
                        <tr key={m.uid} className="transition-colors hover:bg-muted/40">
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground tabular-nums">
                            {formatDate(m.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <Badge
                              variant="outline"
                              className={
                                isSaldo
                                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                              }
                            >
                              {isSaldo ? (
                                <Wallet className="mr-1 size-3" />
                              ) : (
                                <Coins className="mr-1 size-3" />
                              )}
                              {isSaldo ? 'Saldo' : 'Poin'}
                            </Badge>
                          </td>
                          <td className="max-w-[320px] px-4 py-3.5">
                            <p className="truncate font-semibold text-foreground">{m.description}</p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {m.referenceLabel}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <Badge
                              variant="outline"
                              className={
                                isIn
                                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                              }
                            >
                              {isIn ? (
                                <ArrowDownLeft className="mr-1 size-3" />
                              ) : (
                                <ArrowUpRight className="mr-1 size-3" />
                              )}
                              {getRawTypeLabel(m.source, m.rawType)}
                            </Badge>
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums ${
                              isIn
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {formatMutationAmount(m)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs font-semibold tabular-nums text-foreground">
                            {formatBalanceAfter(m)}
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
              {paginatedMutations.map((m) => {
                const isIn = m.direction === 'in';
                const isSaldo = m.source === 'saldo';
                return (
                  <Card key={m.uid} className="overflow-hidden border-border bg-card shadow-none">
                    <CardContent className="space-y-2.5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className={
                            isSaldo
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }
                        >
                          {isSaldo ? (
                            <Wallet className="mr-1 size-3" />
                          ) : (
                            <Coins className="mr-1 size-3" />
                          )}
                          {isSaldo ? 'Saldo' : 'Poin'}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {formatDate(m.createdAt)}
                        </span>
                      </div>

                      <div>
                        <p className="text-sm font-semibold leading-snug text-foreground">
                          {m.description}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {m.referenceLabel} · {getRawTypeLabel(m.source, m.rawType)}
                        </p>
                      </div>

                      <div className="flex items-end justify-between border-t border-border pt-2.5">
                        <p
                          className={`text-sm font-bold tabular-nums ${
                            isIn
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatMutationAmount(m)}
                        </p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          Sisa:{' '}
                          <span className="font-semibold text-foreground">
                            {formatBalanceAfter(m)}
                          </span>
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </>
        )
      ) : (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-border bg-card/50 p-6 text-center">
          <div>
            <Coins className="mx-auto mb-3 size-8 text-muted-foreground" />
            <h3 className="text-base font-semibold text-foreground">
              {hasAnyFilter ? 'Mutasi tidak ditemukan' : 'Belum ada riwayat mutasi'}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasAnyFilter
                ? 'Ubah kata kunci, filter sumber, atau arah transaksi melalui panel kiri bawah.'
                : 'Transaksi saldo wallet dan perolehan/penukaran poin Anda akan tercatat di sini.'}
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

      {/* Pagination (matching /programs, /store & /orders) */}
      {filteredAndSorted.length > 0 && (
        <nav
          aria-label="Navigasi halaman mutasi saldo dan poin"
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

      {/* Mobile backdrop only when floating panel is open */}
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

      {/* UNIFIED Bottom-Left Floating Dock & Panels (matching /orders) */}
      <div
        ref={floatingDockRef}
        aria-label="Panel pencarian dan filter mutasi mengambang"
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
                  : openPanel === 'B'
                    ? 'w-[calc(100vw-24px)] max-w-[360px] md:w-[330px]'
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
                        : openPanel === 'B'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {openPanel === 'A' && <Search className="size-4" />}
                    {openPanel === 'B' && <Layers className="size-4" />}
                    {openPanel === 'C' && <ListFilter className="size-4" />}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold leading-tight text-foreground">
                      {openPanel === 'A'
                        ? 'Cari Mutasi'
                        : openPanel === 'B'
                          ? 'Sumber Mutasi'
                          : 'Filter & Urutkan'}
                    </h3>
                    <p className="text-[11px] leading-tight text-muted-foreground">
                      {openPanel === 'A'
                        ? 'Keterangan, referensi, atau nominal'
                        : openPanel === 'B'
                          ? 'Pilih mutasi Saldo atau Poin'
                          : 'Arah transaksi & urutan data'}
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
                      placeholder="Cari refund, cashback, honor, nominal..."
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
                  <div className="flex flex-col gap-2">
                    {[
                      {
                        id: 'all' as const,
                        label: 'Semua Mutasi',
                        description: 'Gabungan Saldo & Poin',
                        count: unifiedMutations.length,
                        icon: Layers,
                        iconBg: 'bg-primary/10 text-primary',
                        activeBorder: 'border-primary/60 bg-primary/5',
                      },
                      {
                        id: 'saldo' as const,
                        label: 'Mutasi Saldo',
                        description: 'Transaksi wallet Rupiah',
                        count: saldoCount,
                        icon: Wallet,
                        iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                        activeBorder: 'border-emerald-500/60 bg-emerald-500/5',
                      },
                      {
                        id: 'point' as const,
                        label: 'Mutasi Poin',
                        description: 'Perolehan & penukaran poin',
                        count: pointCount,
                        icon: Coins,
                        iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                        activeBorder: 'border-amber-500/60 bg-amber-500/5',
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const isActive = sourceFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSourceFilter(opt.id);
                            setOpenPanel(null);
                          }}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                            isActive
                              ? opt.activeBorder
                              : 'border-border bg-background hover:bg-muted/60'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${opt.iconBg}`}
                            >
                              <Icon className="size-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground">{opt.label}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {opt.description}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                              {opt.count}
                            </span>
                            <span
                              className={`flex size-5 items-center justify-center rounded-full border ${
                                isActive
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border text-transparent'
                              }`}
                              aria-hidden="true"
                            >
                              <Check className="size-3" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {openPanel === 'C' && (
                  <div className="space-y-4">
                    <section className="rounded-xl border border-border/80 bg-muted/20 p-3">
                      <h4 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                        Arah Transaksi
                      </h4>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'all' as const, label: 'Semua', count: inCount + outCount },
                          { id: 'in' as const, label: 'Masuk', count: inCount },
                          { id: 'out' as const, label: 'Keluar', count: outCount },
                        ].map((opt) => {
                          const isActive = directionFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setDirectionFilter(opt.id)}
                              className={`flex h-9 items-center justify-between gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                                isActive
                                  ? opt.id === 'in'
                                    ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-zinc-950'
                                    : opt.id === 'out'
                                      ? 'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500 dark:text-zinc-950'
                                      : 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-background text-foreground hover:bg-muted'
                              }`}
                            >
                              <span>{opt.label}</span>
                              <span
                                className={`rounded px-1 text-[10px] tabular-nums ${
                                  isActive
                                    ? 'bg-black/15 text-current dark:bg-white/15'
                                    : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                {opt.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <section className="rounded-xl border border-border/80 bg-muted/20 p-3">
                      <h4 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                        Urutkan Berdasarkan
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
                  <strong className="font-semibold text-foreground">
                    {filteredAndSorted.length}
                  </strong>{' '}
                  mutasi cocok
                </span>
                <div className="flex items-center gap-1.5">
                  {((openPanel === 'A' && searchActive) ||
                    (openPanel === 'B' && sourceActiveCount > 0) ||
                    (openPanel === 'C' && panelCActiveCount > 0)) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (openPanel === 'A') setSearch('');
                        else if (openPanel === 'B') setSourceFilter('all');
                        else {
                          setDirectionFilter('all');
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

        {/* Tidy Unified Vertical Trigger Dock */}
        <div className="flex flex-col items-stretch gap-1 rounded-2xl border border-border/90 bg-card/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'A' ? null : 'A'))}
            aria-expanded={openPanel === 'A'}
            aria-label="Cari mutasi"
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
            aria-label="Filter sumber mutasi"
            title="Sumber Mutasi (Saldo / Poin)"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'B' || sourceActiveCount > 0
                ? 'bg-emerald-600 text-white shadow-sm dark:bg-emerald-500 dark:text-zinc-950'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {openPanel === 'B' ? <X className="size-4 shrink-0" /> : <Layers className="size-4 shrink-0" />}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'B'
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Sumber
            </span>
            {sourceActiveCount > 0 && openPanel !== 'B' && (
              <span className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-emerald-700 tabular-nums shadow-sm dark:bg-zinc-950 dark:text-emerald-400">
                {sourceActiveCount}
              </span>
            )}
          </button>

          <div className="mx-2 h-px bg-border/70" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'C' ? null : 'C'))}
            aria-expanded={openPanel === 'C'}
            aria-label="Filter arah dan urutkan mutasi"
            title="Filter & Urutkan"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'C' || panelCActiveCount > 0
                ? 'bg-amber-600 text-white shadow-sm dark:bg-amber-500 dark:text-zinc-950'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {openPanel === 'C' ? <X className="size-4 shrink-0" /> : <ListFilter className="size-4 shrink-0" />}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'C'
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Urut
            </span>
            {panelCActiveCount > 0 && openPanel !== 'C' && (
              <span className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-amber-800 tabular-nums shadow-sm dark:bg-zinc-950 dark:text-amber-400">
                {panelCActiveCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
