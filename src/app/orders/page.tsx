'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useSalesStore } from '@/store/useSalesStore';
import type { Order } from '@/types/sales';

type OrderTab = 'all' | 'program' | 'store';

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
  status: 'pending' | 'confirmed' | 'shipped' | 'completed' | 'cancelled';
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
        <Badge className="border-emerald-500/30 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300">
          <CheckCircle2 className="mr-1 size-3" /> Berhasil
        </Badge>
      );
    case 'pending':
      return (
        <Badge className="border-amber-500/30 bg-amber-500/12 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300">
          <Clock className="mr-1 size-3" /> Menunggu Pembayaran
        </Badge>
      );
    case 'failed':
    case 'expired':
      return (
        <Badge variant="destructive">
          <XCircle className="mr-1 size-3" /> Gagal / Kedaluwarsa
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
          className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
        >
          <Clock className="mr-1 size-3" /> Menunggu Konfirmasi
        </Badge>
      );
    case 'confirmed':
      return (
        <Badge
          variant="outline"
          className="border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300"
        >
          <CheckCircle2 className="mr-1 size-3" /> Dikonfirmasi
        </Badge>
      );
    case 'shipped':
      return (
        <Badge
          variant="outline"
          className="border-indigo-500/30 bg-indigo-500/10 font-semibold text-indigo-700 dark:text-indigo-300"
        >
          <Truck className="mr-1 size-3" /> Dalam Pengiriman
        </Badge>
      );
    case 'completed':
      return (
        <Badge
          variant="outline"
          className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="mr-1 size-3" /> Selesai
        </Badge>
      );
    case 'cancelled':
      return (
        <Badge variant="destructive">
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
  const [activeTab, setActiveTab] = useState<OrderTab>('all');
  const [page, setPage] = useState(1);
  const perPage = 6;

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

  useEffect(() => {
    setPage(1);
  }, [activeTab]);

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

  const filteredOrders = useMemo(() => {
    if (activeTab === 'program') return unifiedOrders.filter((o) => o.kind === 'program');
    if (activeTab === 'store') return unifiedOrders.filter((o) => o.kind === 'store');
    return unifiedOrders;
  }, [unifiedOrders, activeTab]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = filteredOrders.slice((safePage - 1) * perPage, safePage * perPage);
  const isBusy = programLoading || storeLoading;

  if (authLoading) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat riwayat order..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center space-y-4">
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
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Riwayat Order
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pantau seluruh pesanan Program Digital maupun Produk Store Fisik dalam satu tempat.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isBusy}
          onClick={refreshAll}
          className="w-fit rounded-xl"
        >
          <RefreshCw className={`mr-1.5 size-3.5 ${isBusy ? 'animate-spin' : ''}`} />
          Segarkan
        </Button>
      </div>

      {/* Segment Filter Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/60 p-1">
        {[
          { id: 'all' as const, label: 'Semua', count: unifiedOrders.length },
          { id: 'program' as const, label: 'Program', count: programOrders.length },
          { id: 'store' as const, label: 'Store', count: storeOrders.length },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-card hover:text-foreground'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                  active ? 'bg-primary-foreground/15 text-primary-foreground' : 'bg-background text-foreground'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      {isBusy && unifiedOrders.length === 0 ? (
        <PageLoader text="Memuat riwayat order Program & Store..." />
      ) : paginatedOrders.length > 0 ? (
        <div className="space-y-4">
          {paginatedOrders.map((entry, index) => (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.12) }}
            >
              {entry.kind === 'program' ? (
                <Card className="overflow-hidden border-border bg-card shadow-none transition-colors hover:border-foreground/25">
                  <CardContent className="p-5 sm:p-6">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className="border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                          >
                            <BookOpen className="mr-1 size-3" /> Program
                          </Badge>
                          <span className="font-mono text-xs text-muted-foreground">
                            #{entry.data.id}
                          </span>
                          {renderProgramStatus(entry.data.status)}
                        </div>
                        <h2 className="text-base font-semibold text-foreground sm:text-lg">
                          {entry.data.items.map((item) => item.program_name).join(', ')}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(entry.data.created_at)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-4 border-t border-border pt-3 md:w-auto md:justify-end md:border-t-0 md:pt-0">
                        <div className="md:text-right">
                          <p className="text-[11px] text-muted-foreground">Total Pembayaran</p>
                          <p className="text-base font-bold tabular-nums text-foreground sm:text-lg">
                            {formatRupiah(entry.data.total)}
                          </p>
                        </div>
                        <Button asChild variant="outline" size="sm" className="shrink-0">
                          <Link href={`/orders/${entry.data.id}`}>
                            Detail <ArrowRight className="ml-1 size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="overflow-hidden border-border bg-card shadow-none transition-colors hover:border-foreground/25">
                  <CardContent className="space-y-4 p-5 sm:p-6">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          >
                            <Package className="mr-1 size-3" /> Store
                          </Badge>
                          <span className="font-mono text-xs font-semibold text-muted-foreground">
                            #{entry.data.order_number}
                          </span>
                          {renderStoreStatus(entry.data.status)}
                        </div>

                        <div className="space-y-1 pt-0.5">
                          {entry.data.items?.map((item) => (
                            <p
                              key={item.id}
                              className="text-sm font-semibold text-foreground sm:text-base"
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
                      </div>

                      <div className="flex items-center justify-between gap-4 border-t border-border pt-3 md:w-auto md:justify-end md:border-t-0 md:pt-0">
                        <div className="md:text-right">
                          <p className="text-[11px] text-muted-foreground">Total Pembayaran</p>
                          <div className="flex flex-wrap items-center gap-2 md:justify-end">
                            {entry.data.total_points > 0 && (
                              <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400 sm:text-base">
                                <Coins className="size-4" />
                                {entry.data.total_points.toLocaleString('id-ID')} Poin
                              </span>
                            )}
                            {entry.data.total_cash && Number(entry.data.total_cash) > 0 && (
                              <span className="text-base font-bold tabular-nums text-foreground sm:text-lg">
                                {formatRupiah(entry.data.total_cash)}
                              </span>
                            )}
                          </div>
                        </div>
                        <Button asChild variant="outline" size="sm" className="shrink-0">
                          <Link href="/store/orders">
                            Lacak <ArrowRight className="ml-1 size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-foreground">Pengiriman: </span>
                        {entry.data.shipping_name} ({entry.data.shipping_phone}) —{' '}
                        {entry.data.shipping_address}
                        {entry.data.shipping_city ? `, ${entry.data.shipping_city}` : ''}
                      </p>
                      {entry.data.tracking_number && (
                        <span className="inline-flex w-fit shrink-0 items-center gap-1 rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 font-semibold text-indigo-700 dark:text-indigo-300">
                          <Truck className="size-3.5" /> Resi: {entry.data.tracking_number}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </motion.div>
          ))}

          {filteredOrders.length > perPage && (
            <div className="pt-4">
              <PaginationControls
                currentPage={safePage}
                lastPage={totalPages}
                total={filteredOrders.length}
                from={(safePage - 1) * perPage + 1}
                to={Math.min(safePage * perPage, filteredOrders.length)}
                onPageChange={setPage}
                itemLabel="order"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-6 py-20 text-center">
          <ShoppingBag className="mb-4 size-12 text-muted-foreground/60" />
          <h2 className="text-lg font-semibold text-foreground">
            {activeTab === 'program'
              ? 'Belum ada order Program'
              : activeTab === 'store'
                ? 'Belum ada order Store'
                : 'Belum ada riwayat order'}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            {activeTab === 'program'
              ? 'Anda belum pernah membeli program belajar.'
              : activeTab === 'store'
                ? 'Anda belum pernah menukar poin atau memesan produk fisik di Store.'
                : 'Seluruh pesanan Program maupun produk Store Anda akan tampil di sini.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {activeTab !== 'store' && (
              <Button asChild variant="outline">
                <Link href="/programs">Jelajahi Program</Link>
              </Button>
            )}
            {activeTab !== 'program' && (
              <Button asChild>
                <Link href="/store">Jelajahi Store</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
