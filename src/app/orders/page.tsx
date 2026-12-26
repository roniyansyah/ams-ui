'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Layers,
  ListFilter,
  Package,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import {
  PROGRAM_STATUS_OPTIONS,
  STORE_STATUS_OPTIONS,
  getProgramStatusLabel,
  getStoreStatusLabel,
  matchesProgramStatus,
  matchesStoreStatus,
  type ProgramStatusKey,
  type StoreStatusKey,
} from '@/lib/orderStatus';
import { useAuthStore } from '@/store/useAuthStore';
import { useSalesStore } from '@/store/useSalesStore';
import type { Order } from '@/types/sales';

type OrderKindFilter = 'all' | 'program' | 'store';
type ProgramStatusFilter = ProgramStatusKey;
type StoreStatusFilter = StoreStatusKey;
type FloatingPanelKey = 'A' | 'B' | 'C' | null;

const PAGE_SIZE_OPTIONS = [6, 10, 12, 20, 50] as const;

interface StoreOrderItem {
  id: number;
  product_name: string;
  quantity: number;
  points_each: number;
  cash_each: string | number;
}

interface StoreOrder {
  id: number;
  order_number: string;
  status: string;
  total_points: number;
  total_cash: string | number;
  payment_method: string;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  shipping_city: string | null;
  shipping_postal_code: string | null;
  tracking_number: string | null;
  notes: string | null;
  created_at: string;
  items: StoreOrderItem[];
}

type UnifiedOrder =
  | { kind: 'program'; id: string; createdAt: string; data: Order }
  | { kind: 'store'; id: string; createdAt: string; data: StoreOrder };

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

function renderProgramStatus(status: string) {
  switch (status) {
    case 'paid':
      return (
        <Badge className="whitespace-nowrap border-emerald-500/30 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300">
          <CheckCircle2 className="mr-1 size-3" /> Lunas
        </Badge>
      );
    case 'pending':
      return (
        <Badge className="whitespace-nowrap border-amber-500/30 bg-amber-500/12 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300">
          <Clock className="mr-1 size-3" /> Menunggu Pembayaran
        </Badge>
      );
    case 'refunded':
      return (
        <Badge
          variant="outline"
          className="whitespace-nowrap border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
        >
          <RotateCcw className="mr-1 size-3" /> Pengembalian
        </Badge>
      );
    case 'cancelled':
    case 'failed':
    case 'expired':
      return (
        <Badge variant="destructive" className="whitespace-nowrap">
          <XCircle className="mr-1 size-3" /> Dibatalkan
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

function renderStoreStatus(status: string) {
  switch (status) {
    case 'pending':
      return (
        <Badge
          variant="outline"
          className="whitespace-nowrap border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
        >
          <Clock className="mr-1 size-3" /> Belum Bayar
        </Badge>
      );
    case 'packed':
    case 'confirmed':
      return (
        <Badge
          variant="outline"
          className="whitespace-nowrap border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300"
        >
          <PackageCheck className="mr-1 size-3" /> Dikemas
        </Badge>
      );
    case 'shipped':
      return (
        <Badge
          variant="outline"
          className="whitespace-nowrap border-indigo-500/30 bg-indigo-500/10 font-semibold text-indigo-700 dark:text-indigo-300"
        >
          <Truck className="mr-1 size-3" /> Dikirim
        </Badge>
      );
    case 'completed':
      return (
        <Badge
          variant="outline"
          className="whitespace-nowrap border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="mr-1 size-3" /> Selesai
        </Badge>
      );
    case 'refunded':
      return (
        <Badge
          variant="outline"
          className="whitespace-nowrap border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
        >
          <RotateCcw className="mr-1 size-3" /> Pengembalian
        </Badge>
      );
    case 'cancelled':
      return (
        <Badge variant="destructive" className="whitespace-nowrap">
          <XCircle className="mr-1 size-3" /> Dibatalkan
        </Badge>
      );
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export default function OrderHistoryPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const { orders: programOrders, fetchOrders: fetchProgramOrders, isLoading: programLoading } =
    useSalesStore();

  const [storeOrders, setStoreOrders] = useState<StoreOrder[]>([]);
  const [storeLoading, setStoreLoading] = useState(false);

  // Filters & view state (matching /programs and /store)
  const [search, setSearch] = useState('');
  const [selectedKind, setSelectedKind] = useState<OrderKindFilter>('all');
  const [selectedProgramStatus, setSelectedProgramStatus] = useState<ProgramStatusFilter | null>(
    null
  );
  const [selectedStoreStatus, setSelectedStoreStatus] = useState<StoreStatusFilter | null>(null);

  const [view, setView] = useState<ViewMode>('list');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(10);

  // Bottom-left floating side panels: A = Search, B = Tipe (Program/Store), C = Status Order
  const [openPanel, setOpenPanel] = useState<FloatingPanelKey>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const floatingDockRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const loadStoreOrders = useCallback(async () => {
    setStoreLoading(true);
    try {
      const res = await apiClient.store.orders();
      const items = res.data?.data || res.data || [];
      setStoreOrders(Array.isArray(items) ? items : []);
    } catch (err) {
      console.error('Failed to load store orders:', err);
      setStoreOrders([]);
    } finally {
      setStoreLoading(false);
    }
  }, []);

  const refreshAll = useCallback(() => {
    if (!isAuthenticated) return;
    void fetchProgramOrders();
    void loadStoreOrders();
  }, [isAuthenticated, fetchProgramOrders, loadStoreOrders]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Auto-focus search input when Panel A opens
  useEffect(() => {
    if (openPanel === 'A') {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 80);
      return () => window.clearTimeout(id);
    }
  }, [openPanel]);

  // Close open floating panel on outside pointer or Escape key
  useEffect(() => {
    if (!openPanel) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (floatingDockRef.current && !floatingDockRef.current.contains(event.target as Node)) {
        setOpenPanel(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenPanel(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPanel]);

  const unifiedOrders = useMemo<UnifiedOrder[]>(() => {
    const programs: UnifiedOrder[] = programOrders.map((order) => ({
      kind: 'program',
      id: `program-${order.id}`,
      createdAt: order.created_at,
      data: order,
    }));
    const stores: UnifiedOrder[] = storeOrders.map((order) => ({
      kind: 'store',
      id: `store-${order.id}`,
      createdAt: order.created_at,
      data: order,
    }));
    return [...programs, ...stores].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [programOrders, storeOrders]);

  const normalizedSearch = search.trim().toLocaleLowerCase('id-ID');

  const filteredOrders = useMemo(() => {
    return unifiedOrders.filter((entry) => {
      // 1. Kind filter (all / program / store)
      if (selectedKind !== 'all' && entry.kind !== selectedKind) {
        return false;
      }

      // 2. Status filter (program status and/or store status)
      const hasProgramStatus = Boolean(selectedProgramStatus);
      const hasStoreStatus = Boolean(selectedStoreStatus);

      if (hasProgramStatus || hasStoreStatus) {
        if (entry.kind === 'program') {
          if (!selectedProgramStatus) return false;
          if (!matchesProgramStatus(entry.data.status, selectedProgramStatus)) return false;
        } else {
          if (!selectedStoreStatus) return false;
          if (!matchesStoreStatus(entry.data.status, selectedStoreStatus)) return false;
        }
      }

      // 3. Search filter
      if (!normalizedSearch) return true;

      if (entry.kind === 'program') {
        const haystacks = [
          `#${entry.data.id}`,
          String(entry.data.id),
          'program',
          entry.data.status,
          getProgramStatusLabel(entry.data.status),
          entry.data.payment_reference ?? '',
          ...entry.data.items.map((item) => item.program_name),
        ];
        return haystacks.some((v) => v.toLocaleLowerCase('id-ID').includes(normalizedSearch));
      }

      const haystacks = [
        `#${entry.data.order_number}`,
        entry.data.order_number,
        'store',
        entry.data.status,
        getStoreStatusLabel(entry.data.status),
        entry.data.shipping_name,
        entry.data.shipping_phone,
        entry.data.shipping_address,
        entry.data.shipping_city ?? '',
        entry.data.tracking_number ?? '',
        ...(entry.data.items?.map((item) => item.product_name) ?? []),
      ];
      return haystacks.some((v) => v.toLocaleLowerCase('id-ID').includes(normalizedSearch));
    });
  }, [unifiedOrders, selectedKind, selectedProgramStatus, selectedStoreStatus, normalizedSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, filteredOrders.length);
  const paginatedOrders = filteredOrders.slice(startIndex, endIndex);

  useEffect(() => {
    setPage(1);
  }, [search, selectedKind, selectedProgramStatus, selectedStoreStatus, perPage]);

  const searchActive = Boolean(search.trim());
  const kindActiveCount = selectedKind !== 'all' ? 1 : 0;
  const statusActiveCount = (selectedProgramStatus ? 1 : 0) + (selectedStoreStatus ? 1 : 0);
  const hasAnyFilter = searchActive || kindActiveCount > 0 || statusActiveCount > 0;
  const isBusy = programLoading || storeLoading;

  const resetAllFilters = () => {
    setSearch('');
    setSelectedKind('all');
    setSelectedProgramStatus(null);
    setSelectedStoreStatus(null);
    setOpenPanel(null);
  };

  const handleSelectKind = (kind: OrderKindFilter) => {
    setSelectedKind(kind);
    if (kind === 'program') {
      setSelectedStoreStatus(null);
    } else if (kind === 'store') {
      setSelectedProgramStatus(null);
    }
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    setPage(clamped);
    if (resultsRef.current) {
      const top = resultsRef.current.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const visiblePageNumbers = useMemo(() => {
    const pages: number[] = [];
    const windowStart = Math.max(1, safePage - 2);
    const windowEnd = Math.min(totalPages, windowStart + 4);
    for (let p = windowStart; p <= windowEnd; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [safePage, totalPages]);

  const activeProgramStatusOpt = selectedProgramStatus
    ? PROGRAM_STATUS_OPTIONS.find((opt) => opt.id === selectedProgramStatus) ?? null
    : null;
  const activeStoreStatusOpt = selectedStoreStatus
    ? STORE_STATUS_OPTIONS.find((opt) => opt.id === selectedStoreStatus) ?? null
    : null;

  const programStatusCounts = useMemo(() => {
    const counts: Record<ProgramStatusFilter, number> = {
      pending: 0,
      paid: 0,
      refunded: 0,
      cancelled: 0,
    };
    for (const order of programOrders) {
      for (const opt of PROGRAM_STATUS_OPTIONS) {
        if (matchesProgramStatus(order.status, opt.id)) {
          counts[opt.id] += 1;
        }
      }
    }
    return counts;
  }, [programOrders]);

  const storeStatusCounts = useMemo(() => {
    const counts: Record<StoreStatusFilter, number> = {
      pending: 0,
      packed: 0,
      shipped: 0,
      completed: 0,
      refunded: 0,
      cancelled: 0,
    };
    for (const order of storeOrders) {
      for (const opt of STORE_STATUS_OPTIONS) {
        if (matchesStoreStatus(order.status, opt.id)) {
          counts[opt.id] += 1;
        }
      }
    }
    return counts;
  }, [storeOrders]);

  if (authLoading) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat riwayat order..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
        <ShoppingBag className="mx-auto size-12 text-muted-foreground" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Riwayat Order</h1>
        <p className="text-sm text-muted-foreground">
          Silakan masuk terlebih dahulu untuk melihat seluruh riwayat pesanan Program dan Store Anda.
        </p>
        <Button asChild>
          <Link href="/auth/login?redirect=/orders">Masuk ke Akun</Link>
        </Button>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-44 pt-8 sm:px-6 md:pb-24 md:pt-12 lg:px-8">
      {/* Header (matching /programs style) */}
      <header className="mx-auto max-w-3xl text-center">
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground">
          Transaksi &amp; Pengiriman Arkanin
        </p>
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          Riwayat Order
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:mt-4 sm:text-base">
          Pantau seluruh pesanan Program Digital maupun Produk Store Fisik — termasuk yang masih menunggu pembayaran hingga selesai.
        </p>
      </header>

      {/* Toolbar + Active Filter Summary Chips + Refresh + ViewToggle */}
      <div
        ref={resultsRef}
        className="mb-5 mt-8 flex flex-col gap-3 border-b border-border/70 pb-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <p className="text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">{filteredOrders.length}</span> order tersedia
          </p>

          {searchActive && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Search className="size-3 text-muted-foreground" />
              <span className="max-w-[160px] truncate">{search.trim()}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {selectedKind !== 'all' && (
            <button
              type="button"
              onClick={() => handleSelectKind('all')}
              className={
                selectedKind === 'program'
                  ? 'inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-medium text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:text-indigo-300'
                  : 'inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300'
              }
            >
              <span
                className={
                  selectedKind === 'program'
                    ? 'size-1.5 rounded-[1px] bg-indigo-500'
                    : 'size-1.5 rounded-[1px] bg-amber-500'
                }
                aria-hidden="true"
              />
              <span>{selectedKind === 'program' ? 'Program' : 'Store'}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {activeProgramStatusOpt && (
            <button
              type="button"
              onClick={() => setSelectedProgramStatus(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-medium text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:text-indigo-300"
            >
              <span className={`size-1.5 rounded-full ${activeProgramStatusOpt.dotClass}`} aria-hidden="true" />
              <span>Program: {activeProgramStatusOpt.label}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {activeStoreStatusOpt && (
            <button
              type="button"
              onClick={() => setSelectedStoreStatus(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <span className={`size-1.5 rounded-full ${activeStoreStatusOpt.dotClass}`} aria-hidden="true" />
              <span>Store: {activeStoreStatusOpt.label}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              <RotateCcw className="size-3" />
              Reset
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 self-end sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={refreshAll}
            className="h-9 rounded-lg text-xs"
          >
            <RefreshCw className={`mr-1.5 size-3.5 ${isBusy ? 'animate-spin' : ''}`} />
            Segarkan
          </Button>
          <ViewToggle view={view} onViewChange={setView} />
        </div>
      </div>

      {/* Orders Content (Table/List & Grid) */}
      {isBusy && unifiedOrders.length === 0 ? (
        <PageLoader text="Memuat riwayat order Program & Store..." />
      ) : paginatedOrders.length > 0 ? (
        view === 'grid' ? (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {paginatedOrders.map((entry, index) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.12) }}
                className="h-full"
              >
                {entry.kind === 'program' ? (
                  <Card className="flex h-full flex-col overflow-hidden border-border bg-card shadow-none transition-colors hover:border-foreground/25">
                    <CardContent className="flex flex-1 flex-col gap-3.5 p-5">
                      <div className="flex items-start justify-between gap-2">
                        <Badge
                          variant="outline"
                          className="border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                        >
                          <BookOpen className="mr-1 size-3" /> Program
                        </Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          #{entry.data.id}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {renderProgramStatus(entry.data.status)}
                        <h2 className="line-clamp-2 pt-1 text-base font-semibold leading-snug text-foreground">
                          {entry.data.items.map((item) => item.program_name).join(', ')}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(entry.data.created_at)}
                        </p>
                      </div>

                      <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3.5">
                        <div>
                          <p className="text-[11px] text-muted-foreground">Total Pembayaran</p>
                          <p className="text-base font-bold tabular-nums text-foreground">
                            {formatRupiah(entry.data.total)}
                          </p>
                        </div>
                        <Button asChild variant="outline" size="sm" className="shrink-0">
                          <Link href={`/orders/${entry.data.id}`}>
                            Detail <ArrowRight className="ml-1 size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="flex h-full flex-col overflow-hidden border-border bg-card shadow-none transition-colors hover:border-foreground/25">
                    <CardContent className="flex flex-1 flex-col gap-3.5 p-5">
                      <div className="flex items-start justify-between gap-2">
                        <Badge
                          variant="outline"
                          className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        >
                          <Package className="mr-1 size-3" /> Store
                        </Badge>
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                          #{entry.data.order_number}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {renderStoreStatus(entry.data.status)}
                        <div className="space-y-0.5 pt-1">
                          {entry.data.items?.map((item) => (
                            <p
                              key={item.id}
                              className="line-clamp-1 text-sm font-semibold text-foreground"
                            >
                              {item.product_name}{' '}
                              <span className="text-xs font-normal text-muted-foreground">
                                × {item.quantity}
                              </span>
                            </p>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(entry.data.created_at)}
                        </p>
                        {entry.data.tracking_number && (
                          <p className="inline-flex w-fit items-center gap-1 rounded-md border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                            <Truck className="size-3" /> Resi: {entry.data.tracking_number}
                          </p>
                        )}
                      </div>

                      <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3.5">
                        <div>
                          <p className="text-[11px] text-muted-foreground">Total Pembayaran</p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {entry.data.total_points > 0 && (
                              <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">
                                <Coins className="size-3.5" />
                                {entry.data.total_points.toLocaleString('id-ID')} Poin
                              </span>
                            )}
                            {entry.data.total_cash && Number(entry.data.total_cash) > 0 && (
                              <span className="text-base font-bold tabular-nums text-foreground">
                                {formatRupiah(entry.data.total_cash)}
                              </span>
                            )}
                          </div>
                        </div>
                        <Button asChild variant="outline" size="sm" className="shrink-0">
                          <Link href={`/store/orders/${entry.data.id}`}>
                            Detail <ArrowRight className="ml-1 size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </motion.div>
            ))}
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3.5">No. Order</th>
                      <th className="px-4 py-3.5">Tipe</th>
                      <th className="px-4 py-3.5">Item &amp; Keterangan</th>
                      <th className="px-4 py-3.5">Tanggal</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Total</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedOrders.map((entry) =>
                      entry.kind === 'program' ? (
                        <tr
                          key={entry.id}
                          className="transition-colors hover:bg-muted/40"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-foreground">
                            #{entry.data.id}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <Badge
                              variant="outline"
                              className="border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                            >
                              <BookOpen className="mr-1 size-3" /> Program
                            </Badge>
                          </td>
                          <td className="max-w-[300px] px-4 py-3.5">
                            <p className="truncate font-semibold text-foreground">
                              {entry.data.items.map((item) => item.program_name).join(', ')}
                            </p>
                            {entry.data.payment_reference && (
                              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                Ref: {entry.data.payment_reference}
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground">
                            {formatDate(entry.data.created_at)}
                          </td>
                          <td className="px-4 py-3.5">
                            {renderProgramStatus(entry.data.status)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-foreground">
                            {formatRupiah(entry.data.total)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                              <Link href={`/orders/${entry.data.id}`}>
                                Detail <ArrowRight className="ml-1 size-3.5" />
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      ) : (
                        <tr
                          key={entry.id}
                          className="transition-colors hover:bg-muted/40"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-foreground">
                            #{entry.data.order_number}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <Badge
                              variant="outline"
                              className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            >
                              <Package className="mr-1 size-3" /> Store
                            </Badge>
                          </td>
                          <td className="max-w-[300px] px-4 py-3.5">
                            <p className="truncate font-semibold text-foreground">
                              {entry.data.items
                                ?.map((item) => `${item.product_name} × ${item.quantity}`)
                                .join(', ')}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                              <span className="truncate">
                                {entry.data.shipping_name}
                                {entry.data.shipping_city ? `, ${entry.data.shipping_city}` : ''}
                              </span>
                              {entry.data.tracking_number && (
                                <span className="inline-flex items-center gap-1 rounded border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 font-medium text-indigo-700 dark:text-indigo-300">
                                  <Truck className="size-3" /> {entry.data.tracking_number}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground">
                            {formatDate(entry.data.created_at)}
                          </td>
                          <td className="px-4 py-3.5">
                            {renderStoreStatus(entry.data.status)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                            <div className="flex flex-col items-end gap-0.5">
                              {entry.data.total_points > 0 && (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                                  <Coins className="size-3.5" />
                                  {entry.data.total_points.toLocaleString('id-ID')} Poin
                                </span>
                              )}
                              {entry.data.total_cash && Number(entry.data.total_cash) > 0 && (
                                <span className="text-sm font-semibold text-foreground">
                                  {formatRupiah(entry.data.total_cash)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                              <Link href={`/store/orders/${entry.data.id}`}>
                                Detail <ArrowRight className="ml-1 size-3.5" />
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile List View */}
            <div className="grid gap-2.5 md:hidden">
              {paginatedOrders.map((entry) =>
                entry.kind === 'program' ? (
                  <Card
                    key={entry.id}
                    className="overflow-hidden border-border bg-card shadow-none"
                  >
                    <CardContent className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className="border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                          >
                            <BookOpen className="mr-1 size-3" /> Program
                          </Badge>
                          <span className="font-mono text-xs text-muted-foreground">
                            #{entry.data.id}
                          </span>
                        </div>
                        {renderProgramStatus(entry.data.status)}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {entry.data.items.map((item) => item.program_name).join(', ')}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDate(entry.data.created_at)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-border pt-2.5">
                        <p className="text-sm font-bold tabular-nums text-foreground">
                          {formatRupiah(entry.data.total)}
                        </p>
                        <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                          <Link href={`/orders/${entry.data.id}`}>
                            Detail <ArrowRight className="ml-1 size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card
                    key={entry.id}
                    className="overflow-hidden border-border bg-card shadow-none"
                  >
                    <CardContent className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          >
                            <Package className="mr-1 size-3" /> Store
                          </Badge>
                          <span className="font-mono text-xs font-semibold text-muted-foreground">
                            #{entry.data.order_number}
                          </span>
                        </div>
                        {renderStoreStatus(entry.data.status)}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {entry.data.items
                            ?.map((item) => `${item.product_name} × ${item.quantity}`)
                            .join(', ')}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDate(entry.data.created_at)}
                        </p>
                        {entry.data.tracking_number && (
                          <p className="mt-1.5 inline-flex items-center gap-1 rounded border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                            <Truck className="size-3" /> Resi: {entry.data.tracking_number}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-border pt-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {entry.data.total_points > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold tabular-nums text-amber-600 dark:text-amber-400">
                              <Coins className="size-3.5" />
                              {entry.data.total_points.toLocaleString('id-ID')} Poin
                            </span>
                          )}
                          {entry.data.total_cash && Number(entry.data.total_cash) > 0 && (
                            <span className="text-sm font-bold tabular-nums text-foreground">
                              {formatRupiah(entry.data.total_cash)}
                            </span>
                          )}
                        </div>
                        <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                          <Link href={`/store/orders/${entry.data.id}`}>
                            Detail <ArrowRight className="ml-1 size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              )}
            </div>
          </>
        )
      ) : (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-border bg-card/50 p-6 text-center">
          <div>
            <ShoppingBag className="mx-auto mb-3 size-8 text-muted-foreground" />
            <h2 className="text-base font-semibold text-foreground">
              {hasAnyFilter ? 'Order tidak ditemukan' : 'Belum ada riwayat order'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasAnyFilter
                ? 'Buka panel kiri bawah untuk mengubah pencarian, tipe order, atau filter status.'
                : 'Seluruh pesanan Program maupun produk Store Anda akan tampil di sini.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              {hasAnyFilter ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetAllFilters}
                  className="min-h-10"
                >
                  <RotateCcw className="mr-2 size-4" />
                  Reset semua filter
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/programs">Jelajahi Program</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link href="/store">Jelajahi Store</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pagination (matching /programs & /store) */}
      {filteredOrders.length > 0 && (
        <nav
          aria-label="Navigasi halaman riwayat order"
          className="mt-8 flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between md:pl-16"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
            <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
              Menampilkan <span className="font-medium text-foreground">{startIndex + 1}</span>–
              <span className="font-medium text-foreground">{endIndex}</span> dari{' '}
              <span className="font-medium text-foreground">{filteredOrders.length}</span> order
            </p>

            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-xs text-muted-foreground">Per halaman:</span>
              <Select
                value={String(perPage)}
                onValueChange={(value) => setPerPage(Number(value))}
              >
                <SelectTrigger
                  aria-label="Jumlah order per halaman"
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
              disabled={safePage <= 1 || isBusy}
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
                    disabled={isBusy}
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
              disabled={safePage >= totalPages || isBusy}
              onClick={() => handlePageChange(safePage + 1)}
              className="min-h-11 gap-1 px-3.5 text-xs sm:min-h-9"
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </nav>
      )}

      {/* Mobile backdrop only when a panel is open */}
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

      {/* UNIFIED Bottom-Left Floating Dock & Panels */}
      <div
        ref={floatingDockRef}
        aria-label="Panel pencarian dan filter order mengambang"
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
                    : 'w-[calc(100vw-24px)] max-w-[440px] md:w-[420px]'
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
                          ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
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
                        ? 'Cari Order'
                        : openPanel === 'B'
                          ? 'Tipe Order'
                          : 'Status Order'}
                    </h3>
                    <p className="text-[11px] leading-tight text-muted-foreground">
                      {openPanel === 'A'
                        ? 'Nomor, nama item, atau resi'
                        : openPanel === 'B'
                          ? 'Saring berdasarkan jenis transaksi'
                          : 'Pilih status Program atau Store'}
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
                {/* Panel A: Search */}
                {openPanel === 'A' && (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        ref={searchInputRef}
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') setOpenPanel(null);
                        }}
                        placeholder="No. order, program, produk, atau resi..."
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
                  </div>
                )}

                {/* Panel B: Program or Store */}
                {openPanel === 'B' && (
                  <div className="flex flex-col gap-2">
                    {[
                      {
                        id: 'all' as const,
                        label: 'Semua Order',
                        description: 'Gabungan Program & Store',
                        count: unifiedOrders.length,
                        icon: ShoppingBag,
                        iconBg: 'bg-primary/10 text-primary',
                        activeBorder: 'border-primary/60 bg-primary/5',
                      },
                      {
                        id: 'program' as const,
                        label: 'Order Program',
                        description: 'Kelas, bootcamp & tryout',
                        count: programOrders.length,
                        icon: BookOpen,
                        iconBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
                        activeBorder: 'border-indigo-500/60 bg-indigo-500/5',
                      },
                      {
                        id: 'store' as const,
                        label: 'Order Store',
                        description: 'Buku, modul & merchandise',
                        count: storeOrders.length,
                        icon: Package,
                        iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                        activeBorder: 'border-amber-500/60 bg-amber-500/5',
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const isActive = selectedKind === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            handleSelectKind(opt.id);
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
                                  : 'border-border bg-transparent text-transparent'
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

                {/* Panel C: Status Order Program & Status Order Store */}
                {openPanel === 'C' && (
                  <div className="space-y-4">
                    {selectedKind !== 'store' && (
                      <section className="rounded-xl border border-border/80 bg-muted/20 p-3">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                            <BookOpen className="size-3.5 text-indigo-500" />
                            Order Program
                          </h4>
                          {selectedProgramStatus && (
                            <button
                              type="button"
                              onClick={() => setSelectedProgramStatus(null)}
                              className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {PROGRAM_STATUS_OPTIONS.map((opt) => {
                            const isActive = selectedProgramStatus === opt.id;
                            const count = programStatusCounts[opt.id];
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setSelectedProgramStatus((prev) =>
                                    prev === opt.id ? null : opt.id
                                  )
                                }
                                className={`flex h-9 items-center justify-between gap-2 rounded-lg border px-2.5 text-left text-xs font-medium transition-colors ${
                                  isActive
                                    ? opt.activeClass
                                    : 'border-border bg-background text-foreground hover:bg-muted'
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <span
                                    className={`size-2 shrink-0 rounded-full ${
                                      isActive ? 'bg-current opacity-85' : opt.dotClass
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{opt.label}</span>
                                </span>
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                    isActive
                                      ? 'bg-black/15 text-current dark:bg-white/15'
                                      : 'bg-muted text-muted-foreground'
                                  }`}
                                >
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {selectedKind !== 'program' && (
                      <section className="rounded-xl border border-border/80 bg-muted/20 p-3">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                            <Package className="size-3.5 text-amber-500" />
                            Order Store
                          </h4>
                          {selectedStoreStatus && (
                            <button
                              type="button"
                              onClick={() => setSelectedStoreStatus(null)}
                              className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {STORE_STATUS_OPTIONS.map((opt) => {
                            const isActive = selectedStoreStatus === opt.id;
                            const count = storeStatusCounts[opt.id];
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setSelectedStoreStatus((prev) =>
                                    prev === opt.id ? null : opt.id
                                  )
                                }
                                className={`flex h-9 items-center justify-between gap-2 rounded-lg border px-2.5 text-left text-xs font-medium transition-colors ${
                                  isActive
                                    ? opt.activeClass
                                    : 'border-border bg-background text-foreground hover:bg-muted'
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <span
                                    className={`size-2 shrink-0 rounded-full ${
                                      isActive ? 'bg-current opacity-85' : opt.dotClass
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{opt.label}</span>
                                </span>
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                    isActive
                                      ? 'bg-black/15 text-current dark:bg-white/15'
                                      : 'bg-muted text-muted-foreground'
                                  }`}
                                >
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </div>
                )}
              </div>

              {/* Unified Panel Footer */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-2.5">
                <span className="text-xs text-muted-foreground tabular-nums">
                  <strong className="font-semibold text-foreground">{filteredOrders.length}</strong>{' '}
                  order cocok
                </span>
                <div className="flex items-center gap-1.5">
                  {((openPanel === 'A' && searchActive) ||
                    (openPanel === 'B' && kindActiveCount > 0) ||
                    (openPanel === 'C' && statusActiveCount > 0)) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (openPanel === 'A') setSearch('');
                        else if (openPanel === 'B') handleSelectKind('all');
                        else {
                          setSelectedProgramStatus(null);
                          setSelectedStoreStatus(null);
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
          {/* Panel A: Search */}
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'A' ? null : 'A'))}
            aria-expanded={openPanel === 'A'}
            aria-label="Cari order"
            title="Cari order"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'A' || searchActive
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {openPanel === 'A' ? (
              <X className="size-4 shrink-0" />
            ) : (
              <Search className="size-4 shrink-0" />
            )}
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
              <span
                className="absolute right-1.5 top-1.5 size-2 rounded-full bg-emerald-400 ring-2 ring-primary"
                aria-label="Pencarian aktif"
              />
            )}
          </button>

          <div className="mx-2 h-px bg-border/70" aria-hidden="true" />

          {/* Panel B: Program / Store */}
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'B' ? null : 'B'))}
            aria-expanded={openPanel === 'B'}
            aria-label="Filter tipe order: Program atau Store"
            title="Tipe Order (Program / Store)"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'B' || kindActiveCount > 0
                ? 'bg-indigo-600 text-white shadow-sm dark:bg-indigo-500'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {openPanel === 'B' ? (
              <X className="size-4 shrink-0" />
            ) : (
              <Layers className="size-4 shrink-0" />
            )}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'B'
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Tipe
            </span>
            {kindActiveCount > 0 && openPanel !== 'B' && (
              <span
                className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-indigo-700 tabular-nums shadow-sm"
                aria-label="Filter tipe order aktif"
              >
                {kindActiveCount}
              </span>
            )}
          </button>

          <div className="mx-2 h-px bg-border/70" aria-hidden="true" />

          {/* Panel C: Status Order Program & Store */}
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'C' ? null : 'C'))}
            aria-expanded={openPanel === 'C'}
            aria-label="Filter status order Program dan Store"
            title="Status Order"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'C' || statusActiveCount > 0
                ? 'bg-amber-600 text-white shadow-sm dark:bg-amber-500 dark:text-zinc-950'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {openPanel === 'C' ? (
              <X className="size-4 shrink-0" />
            ) : (
              <ListFilter className="size-4 shrink-0" />
            )}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'C'
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Status
            </span>
            {statusActiveCount > 0 && openPanel !== 'C' && (
              <span
                className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-amber-800 tabular-nums shadow-sm dark:bg-zinc-950 dark:text-amber-400"
                aria-label={`${statusActiveCount} filter status aktif`}
              >
                {statusActiveCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
