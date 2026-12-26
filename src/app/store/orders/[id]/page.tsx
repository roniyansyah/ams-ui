'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  MapPin,
  Package,
  PackageCheck,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { PageLoader, Spinner } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import {
  getStoreStatusMeta,
  normalizeStoreStatus,
  type StoreStatusKey,
} from '@/lib/orderStatus';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

interface StoreOrderItem {
  id: number;
  product_name: string;
  quantity: number;
  points_each: number;
  cash_each: string | number;
}

interface StoreOrderDetail {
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
  cancel_reason?: string | null;
  refund_reason?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  refunded_at?: string | null;
  created_at: string;
  updated_at?: string;
  items: StoreOrderItem[];
}

const LINEAR_STEPS: { key: StoreStatusKey; label: string }[] = [
  { key: 'pending', label: 'Belum Bayar' },
  { key: 'packed', label: 'Dikemas' },
  { key: 'shipped', label: 'Dikirim' },
  { key: 'completed', label: 'Selesai' },
];

function formatRupiah(value?: string | number | null): string {
  const amount = Number(value ?? 0);
  if (amount <= 0) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(iso?: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getHeaderCopy(status: StoreStatusKey): { title: string; subtitle: string } {
  switch (status) {
    case 'pending':
      return {
        title: 'Belum Bayar',
        subtitle: 'Pesanan Store Anda menunggu pembayaran atau konfirmasi awal sebelum dikemas.',
      };
    case 'packed':
      return {
        title: 'Sedang Dikemas',
        subtitle: 'Pesanan telah dikonfirmasi dan sedang disiapkan oleh tim gudang Arkanin.',
      };
    case 'shipped':
      return {
        title: 'Sedang Dikirim',
        subtitle: 'Paket Anda telah diserahkan kepada kurir dan sedang menuju alamat tujuan.',
      };
    case 'completed':
      return {
        title: 'Pesanan Selesai',
        subtitle: 'Terima kasih! Pesanan Store Anda telah diterima dan transaksi selesai.',
      };
    case 'refunded':
      return {
        title: 'Pengembalian Pesanan',
        subtitle: 'Pengajuan pengembalian barang atau dana sedang diproses oleh tim Arkanin.',
      };
    case 'cancelled':
      return {
        title: 'Pesanan Dibatalkan',
        subtitle: 'Pesanan Store ini telah dibatalkan dan tidak dilanjutkan ke proses pengiriman.',
      };
  }
}

function renderStatusIcon(status: StoreStatusKey) {
  switch (status) {
    case 'pending':
      return (
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
          <Clock className="size-8" />
        </div>
      );
    case 'packed':
      return (
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
          <PackageCheck className="size-8" />
        </div>
      );
    case 'shipped':
      return (
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
          <Truck className="size-8" />
        </div>
      );
    case 'completed':
      return (
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-8" />
        </div>
      );
    case 'refunded':
      return (
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
          <RotateCcw className="size-8" />
        </div>
      );
    case 'cancelled':
      return (
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-destructive/12 text-destructive">
          <XCircle className="size-8" />
        </div>
      );
  }
}

function renderStatusBadgeIcon(status: StoreStatusKey) {
  switch (status) {
    case 'pending':
      return <Clock className="mr-1.5 size-3.5" />;
    case 'packed':
      return <PackageCheck className="mr-1.5 size-3.5" />;
    case 'shipped':
      return <Truck className="mr-1.5 size-3.5" />;
    case 'completed':
      return <CheckCircle2 className="mr-1.5 size-3.5" />;
    case 'refunded':
      return <RotateCcw className="mr-1.5 size-3.5" />;
    case 'cancelled':
      return <XCircle className="mr-1.5 size-3.5" />;
  }
}

export default function StoreOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [order, setOrder] = useState<StoreOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeAction, setActiveAction] = useState<'cancel' | 'refund' | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedResi, setCopiedResi] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.store.orderDetail(id);
      const data = res.data?.data || res.data || null;
      setOrder(data);
    } catch (err) {
      console.error('Failed to load store order detail:', err);
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (isAuthenticated && id) {
      void loadOrder();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAuthenticated, authLoading, id, loadOrder]);

  const handleCopyResi = async () => {
    if (!order?.tracking_number) return;
    try {
      await navigator.clipboard.writeText(order.tracking_number);
      setCopiedResi(true);
      window.setTimeout(() => setCopiedResi(false), 1800);
      alertActions.success('Nomor resi disalin', order.tracking_number);
    } catch {
      alertActions.error('Gagal menyalin resi', 'Salin nomor resi secara manual.');
    }
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    setSubmitting(true);
    try {
      const res = await apiClient.store.cancelOrder(order.id, reason.trim() || undefined);
      setOrder(res.data?.data || res.data || { ...order, status: 'cancelled' });
      setActiveAction(null);
      setReason('');
      alertActions.success(
        'Pesanan dibatalkan',
        `Pesanan Store #${order.order_number} berhasil dibatalkan.`
      );
    } catch (err: any) {
      alertActions.error(
        'Gagal membatalkan pesanan',
        err?.response?.data?.message || 'Terjadi kesalahan saat membatalkan pesanan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReceived = async () => {
    if (!order) return;
    setSubmitting(true);
    try {
      const res = await apiClient.store.confirmReceived(order.id);
      setOrder(res.data?.data || res.data || { ...order, status: 'completed' });
      alertActions.success(
        'Pesanan selesai',
        `Terima kasih telah mengonfirmasi penerimaan #${order.order_number}.`
      );
    } catch (err: any) {
      alertActions.error(
        'Gagal memperbarui status',
        err?.response?.data?.message || 'Terjadi kesalahan saat mengonfirmasi pesanan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestRefund = async () => {
    if (!order) return;
    setSubmitting(true);
    try {
      const res = await apiClient.store.requestRefund(order.id, reason.trim() || undefined);
      setOrder(res.data?.data || res.data || { ...order, status: 'refunded' });
      setActiveAction(null);
      setReason('');
      alertActions.success(
        'Pengajuan pengembalian terkirim',
        `Pengembalian untuk pesanan Store #${order.order_number} sedang diproses.`
      );
    } catch (err: any) {
      alertActions.error(
        'Gagal mengajukan pengembalian',
        err?.response?.data?.message || 'Terjadi kesalahan saat mengirim pengajuan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat detail pesanan Store..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-20 text-center">
        <Package className="mx-auto size-12 text-muted-foreground" />
        <h2 className="text-2xl font-bold text-foreground">Detail Pesanan Store</h2>
        <p className="text-sm text-muted-foreground">
          Silakan masuk terlebih dahulu untuk melihat dan mengelola status pesanan Store Anda.
        </p>
        <Button asChild>
          <Link href={`/auth/login?redirect=/store/orders/${id}`}>Masuk ke Akun</Link>
        </Button>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-20 text-center">
        <Package className="mx-auto size-12 text-muted-foreground" />
        <h2 className="text-2xl font-bold text-foreground">Pesanan Store tidak ditemukan</h2>
        <p className="text-sm text-muted-foreground">
          Pastikan nomor pesanan benar atau kembali ke daftar riwayat order Anda.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline">
            <Link href="/store/orders">Daftar Pesanan Store</Link>
          </Button>
          <Button asChild>
            <Link href="/orders">Riwayat Order</Link>
          </Button>
        </div>
      </div>
    );
  }

  const normalizedStatus = normalizeStoreStatus(order.status);
  const statusMeta = getStoreStatusMeta(order.status);
  const headerCopy = getHeaderCopy(normalizedStatus);
  const currentStepIdx = LINEAR_STEPS.findIndex((s) => s.key === normalizedStatus);
  const isLinearFlow = currentStepIdx >= 0;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-20 pt-8 sm:px-6 md:pt-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground hover:text-foreground"
        >
          <Link href="/orders">
            <ArrowLeft className="mr-2 size-4" />
            Kembali ke Riwayat Order
          </Link>
        </Button>
        <Badge
          variant="outline"
          className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
        >
          <Package className="mr-1 size-3" /> Order Store
        </Badge>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Card className="overflow-hidden border-border bg-card shadow-sm">
          {/* Status Hero Header */}
          <CardHeader className="border-b border-border bg-muted/25 px-6 pb-7 pt-9 text-center md:px-10">
            {renderStatusIcon(normalizedStatus)}
            <CardTitle className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
              {headerCopy.title}
            </CardTitle>
            <CardDescription className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
              {headerCopy.subtitle}
            </CardDescription>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <Badge
                variant="outline"
                className={`px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
              >
                {renderStatusBadgeIcon(normalizedStatus)}
                {statusMeta.label}
              </Badge>
              <span className="rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                #{order.order_number}
              </span>
            </div>

            {/* 4-Step Progress Timeline for Linear Flow */}
            {isLinearFlow && (
              <div className="mx-auto mt-7 grid max-w-lg grid-cols-4 gap-2">
                {LINEAR_STEPS.map((step, idx) => {
                  const isDone = idx <= currentStepIdx;
                  const isCurrent = idx === currentStepIdx;
                  return (
                    <div key={step.key} className="relative flex flex-col items-center gap-1.5">
                      {idx < LINEAR_STEPS.length - 1 && (
                        <div
                          className={`absolute left-[58%] right-[-42%] top-3.5 h-0.5 ${
                            idx < currentStepIdx ? 'bg-primary' : 'bg-border'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`relative z-10 flex size-7 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                          isDone
                            ? isCurrent
                              ? 'border-primary bg-primary text-primary-foreground ring-4 ring-primary/15'
                              : 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-muted-foreground'
                        }`}
                      >
                        {idx < currentStepIdx ? <Check className="size-3.5" /> : idx + 1}
                      </span>
                      <span
                        className={`text-[11px] leading-tight ${
                          isDone ? 'font-semibold text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-6 px-6 py-7 md:px-10">
            {/* Dedicated Callouts per Special Status */}
            {normalizedStatus === 'refunded' && (
              <div className="rounded-xl border border-violet-500/30 bg-violet-500/8 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <RotateCcw className="mt-0.5 size-5 shrink-0 text-violet-600 dark:text-violet-400" />
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Status Pengembalian Pesanan</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Tim Store Arkanin sedang memverifikasi pengajuan pengembalian barang atau poin/dana Anda.
                    </p>
                    {order.refund_reason && (
                      <p className="pt-1 text-xs text-foreground">
                        <span className="text-muted-foreground">Alasan: </span>
                        {order.refund_reason}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {normalizedStatus === 'cancelled' && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/8 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Pesanan Telah Dibatalkan</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Pesanan ini tidak lagi aktif. Silakan buat pesanan baru bila Anda masih membutuhkan produk tersebut.
                    </p>
                    {order.cancel_reason && (
                      <p className="pt-1 text-xs text-foreground">
                        <span className="text-muted-foreground">Alasan: </span>
                        {order.cancel_reason}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tracking Number Banner */}
            {order.tracking_number && (
              <div className="flex flex-col gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/8 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                    <Truck className="size-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                      Nomor Resi Pengiriman
                    </p>
                    <p className="font-mono text-sm font-bold text-foreground">
                      {order.tracking_number}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyResi}
                  className="shrink-0"
                >
                  {copiedResi ? (
                    <Check className="mr-1.5 size-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="mr-1.5 size-3.5" />
                  )}
                  {copiedResi ? 'Disalin' : 'Salin Resi'}
                </Button>
              </div>
            )}

            {/* Order Info Grid */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/20 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-muted-foreground">Tanggal Pemesanan</p>
                <p className="mt-0.5 font-medium text-foreground">{formatDate(order.created_at)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Metode Pembayaran</p>
                <p className="mt-0.5 font-semibold uppercase text-foreground">
                  {order.payment_method === 'points' ? 'Poin Reward' : order.payment_method}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="size-3.5" /> Alamat Pengiriman
                </p>
                <p className="mt-1 font-medium leading-relaxed text-foreground">
                  {order.shipping_name} ({order.shipping_phone}) — {order.shipping_address}
                  {order.shipping_city ? `, ${order.shipping_city}` : ''}
                  {order.shipping_postal_code ? ` ${order.shipping_postal_code}` : ''}
                </p>
                {order.notes && (
                  <p className="mt-1.5 italic text-muted-foreground">Catatan: {order.notes}</p>
                )}
              </div>
            </div>

            {/* Items List */}
            <div>
              <h3 className="mb-3 text-sm font-semibold text-foreground">Item Pesanan Store</h3>
              <div className="divide-y divide-border rounded-xl border border-border">
                {order.items?.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Package className="size-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{item.product_name}</p>
                        <p className="text-xs text-muted-foreground">
                          Qty: {item.quantity} ×{' '}
                          {item.points_each > 0
                            ? `${item.points_each.toLocaleString('id-ID')} Poin`
                            : formatRupiah(item.cash_each)}
                        </p>
                      </div>
                    </div>
                    <p className="font-semibold tabular-nums text-foreground">
                      {item.points_each > 0
                        ? `${(item.points_each * item.quantity).toLocaleString('id-ID')} Poin`
                        : formatRupiah(Number(item.cash_each) * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Total */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">Total Pembayaran</span>
              <div className="flex flex-wrap items-center gap-3">
                {order.total_points > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    <Coins className="size-5" />
                    {order.total_points.toLocaleString('id-ID')} Poin
                  </span>
                )}
                {Number(order.total_cash) > 0 && (
                  <span className="text-2xl font-bold tabular-nums text-foreground">
                    {formatRupiah(order.total_cash)}
                  </span>
                )}
              </div>
            </div>

            {/* Inline Cancel / Refund Form */}
            {activeAction && (
              <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-sm font-semibold text-foreground">
                  {activeAction === 'cancel'
                    ? 'Batalkan Pesanan Store'
                    : 'Ajukan Pengembalian Pesanan'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeAction === 'cancel'
                    ? 'Tulis alasan pembatalan (opsional). Setelah dibatalkan, pesanan tidak akan diproses.'
                    : 'Jelaskan kendala barang atau alasan pengembalian Anda agar tim Store dapat segera membantu.'}
                </p>
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={
                    activeAction === 'cancel'
                      ? 'Contoh: Salah pilih alamat pengiriman...'
                      : 'Contoh: Produk rusak saat diterima / tidak sesuai pesanan...'
                  }
                  rows={3}
                  className="bg-background text-sm"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={submitting}
                    onClick={() => {
                      setActiveAction(null);
                      setReason('');
                    }}
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={activeAction === 'cancel' ? 'destructive' : 'default'}
                    disabled={submitting}
                    onClick={activeAction === 'cancel' ? handleCancelOrder : handleRequestRefund}
                  >
                    {submitting && <Spinner size="sm" variant="white" className="mr-2" />}
                    {activeAction === 'cancel' ? 'Konfirmasi Pembatalan' : 'Kirim Pengajuan'}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex flex-col gap-2.5 border-t border-border bg-muted/20 px-6 py-6 md:px-10">
            {normalizedStatus === 'pending' && (
              <div className="grid w-full gap-2.5 sm:grid-cols-2">
                <Button variant="outline" className="h-11 rounded-xl" asChild>
                  <Link href="/store/orders">Daftar Pesanan Store</Link>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="h-11 rounded-xl"
                  onClick={() => setActiveAction('cancel')}
                >
                  <XCircle className="mr-2 size-4" />
                  Batalkan Pesanan
                </Button>
              </div>
            )}

            {normalizedStatus === 'packed' && (
              <div className="grid w-full gap-2.5 sm:grid-cols-2">
                <Button variant="outline" className="h-11 rounded-xl" asChild>
                  <Link href="/store/orders">Daftar Pesanan Store</Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-xl border-violet-500/40 text-violet-700 hover:bg-violet-500/10 dark:text-violet-300"
                  onClick={() => setActiveAction('refund')}
                >
                  <RotateCcw className="mr-2 size-4" />
                  Ajukan Pengembalian
                </Button>
              </div>
            )}

            {normalizedStatus === 'shipped' && (
              <>
                <Button
                  type="button"
                  className="h-12 w-full rounded-xl font-semibold"
                  disabled={submitting}
                  onClick={handleConfirmReceived}
                >
                  {submitting ? (
                    <Spinner size="sm" variant="white" className="mr-2" />
                  ) : (
                    <CheckCircle2 className="mr-2 size-4" />
                  )}
                  Pesanan Diterima (Selesaikan)
                </Button>
                {activeAction !== 'refund' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-violet-700 hover:bg-violet-500/10 hover:text-violet-700 dark:text-violet-300"
                    onClick={() => setActiveAction('refund')}
                  >
                    <RotateCcw className="mr-1.5 size-4" />
                    Ajukan Pengembalian Barang/Dana
                  </Button>
                )}
              </>
            )}

            {normalizedStatus === 'completed' && (
              <div className="grid w-full gap-2.5 sm:grid-cols-2">
                <Button variant="outline" className="h-11 rounded-xl" asChild>
                  <Link href="/orders">Kembali ke Riwayat Order</Link>
                </Button>
                <Button className="h-11 rounded-xl" asChild>
                  <Link href="/store">
                    <ShoppingBag className="mr-2 size-4" />
                    Belanja Lagi
                  </Link>
                </Button>
                {activeAction !== 'refund' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-violet-700 hover:bg-violet-500/10 hover:text-violet-700 dark:text-violet-300 sm:col-span-2"
                    onClick={() => setActiveAction('refund')}
                  >
                    <RotateCcw className="mr-1.5 size-4" />
                    Ajukan Pengembalian
                  </Button>
                )}
              </div>
            )}

            {normalizedStatus === 'refunded' && (
              <div className="grid w-full gap-2.5 sm:grid-cols-2">
                <Button variant="outline" className="h-11 rounded-xl" asChild>
                  <Link href="/saldo-dan-points">
                    <Coins className="mr-2 size-4" />
                    Cek Saldo &amp; Poin
                  </Link>
                </Button>
                <Button className="h-11 rounded-xl" asChild>
                  <Link href="/orders">Kembali ke Riwayat Order</Link>
                </Button>
              </div>
            )}

            {normalizedStatus === 'cancelled' && (
              <div className="grid w-full gap-2.5 sm:grid-cols-2">
                <Button variant="outline" className="h-11 rounded-xl" asChild>
                  <Link href="/orders">Kembali ke Riwayat Order</Link>
                </Button>
                <Button className="h-11 rounded-xl" asChild>
                  <Link href="/store">
                    <ShoppingBag className="mr-2 size-4" />
                    Belanja Lagi
                  </Link>
                </Button>
              </div>
            )}
          </CardFooter>
        </Card>
      </motion.div>
    </main>
  );
}
