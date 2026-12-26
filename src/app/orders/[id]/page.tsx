'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  PlayCircle,
  RotateCcw,
  ShieldAlert,
  Wallet,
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
import { Spinner } from '@/components/ui/loaders';
import { PayWithWalletModal } from '@/components/wallet/PayWithWalletModal';
import { apiClient } from '@/lib/api';
import {
  getProgramStatusMeta,
  normalizeProgramStatus,
  type ProgramStatusKey,
} from '@/lib/orderStatus';
import { alertActions } from '@/store/useAlertStore';
import { useSalesStore } from '@/store/useSalesStore';

declare global {
  interface Window {
    snap: any;
  }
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

function getHeaderCopy(status: ProgramStatusKey, rawStatus: string): {
  title: string;
  subtitle: string;
} {
  switch (status) {
    case 'pending':
      return {
        title: 'Menunggu Pembayaran',
        subtitle: 'Segera selesaikan pembayaran agar akses program Anda aktif otomatis.',
      };
    case 'paid':
      return {
        title: 'Pembayaran Lunas',
        subtitle: 'Terima kasih! Akses program belajar Anda sudah aktif dan siap digunakan.',
      };
    case 'refunded':
      return {
        title: 'Pengembalian Dana',
        subtitle: 'Pengajuan pengembalian dana untuk pesanan ini sedang diproses atau telah selesai.',
      };
    case 'cancelled':
      if (rawStatus === 'expired') {
        return {
          title: 'Pesanan Dibatalkan',
          subtitle: 'Batas waktu pembayaran telah berakhir sehingga pesanan ini dibatalkan otomatis.',
        };
      }
      if (rawStatus === 'failed') {
        return {
          title: 'Pesanan Dibatalkan',
          subtitle: 'Pembayaran tidak berhasil diproses sehingga pesanan dibatalkan.',
        };
      }
      return {
        title: 'Pesanan Dibatalkan',
        subtitle: 'Pesanan program ini telah dibatalkan dan tidak lagi menunggu pembayaran.',
      };
  }
}

function renderStatusIcon(status: ProgramStatusKey) {
  switch (status) {
    case 'paid':
      return (
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-8" />
        </div>
      );
    case 'pending':
      return (
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
          <Clock className="size-8" />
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

function renderStatusBadgeIcon(status: ProgramStatusKey) {
  switch (status) {
    case 'paid':
      return <CheckCircle2 className="mr-1.5 size-3.5" />;
    case 'pending':
      return <Clock className="mr-1.5 size-3.5" />;
    case 'refunded':
      return <RotateCcw className="mr-1.5 size-3.5" />;
    case 'cancelled':
      return <XCircle className="mr-1.5 size-3.5" />;
  }
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { currentOrder, fetchOrder, isLoading } = useSalesStore();
  const { id } = React.use(params);
  const [snapLoaded, setSnapLoaded] = useState(false);
  const [activeAction, setActiveAction] = useState<'cancel' | 'refund' | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const reconciliationGeneration = React.useRef(0);

  useEffect(() => {
    const generation = ++reconciliationGeneration.current;
    if (id) {
      void fetchOrder(id, { force: true });
    }
    return () => {
      if (reconciliationGeneration.current === generation) {
        reconciliationGeneration.current += 1;
      }
    };
  }, [id, fetchOrder]);

  // Load Snap JS
  useEffect(() => {
    const snapScriptUrl =
      process.env.NEXT_PUBLIC_MIDTRANS_SNAP_URL || 'https://app.sandbox.midtrans.com/snap/snap.js';
    const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || '';

    if (!document.querySelector(`script[src="${snapScriptUrl}"]`)) {
      const script = document.createElement('script');
      script.src = snapScriptUrl;
      script.setAttribute('data-client-key', clientKey);
      script.onload = () => setSnapLoaded(true);
      document.body.appendChild(script);
    } else {
      setSnapLoaded(true);
    }
  }, []);

  const reconcilePaymentStatus = async (
    expectedStatus: 'paid' | 'pending',
    generation: number
  ) => {
    if (generation !== reconciliationGeneration.current) return;

    useSalesStore.setState((state) => ({
      currentOrder:
        state.currentOrder && String(state.currentOrder.id) === String(id)
          ? { ...state.currentOrder, status: expectedStatus }
          : state.currentOrder,
    }));

    for (const delayMs of [0, 750, 1500]) {
      if (generation !== reconciliationGeneration.current) return;
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      if (generation !== reconciliationGeneration.current) return;

      const isSynced = await fetchOrder(id, {
        force: true,
        expectedStatus,
      });
      if (generation !== reconciliationGeneration.current) return;
      if (isSynced) return;
    }

    if (generation !== reconciliationGeneration.current) return;
    alertActions.error(
      'Status pembayaran belum tersinkronisasi',
      `Pembayaran pesanan #${id} diterima, tetapi status terbaru belum tersedia. Silakan muat ulang beberapa saat lagi.`
    );
  };

  const handlePayment = () => {
    if (isLoading || !currentOrder || String(currentOrder.id) !== String(id)) {
      alertActions.error(
        'Data pesanan belum siap',
        'Tunggu hingga detail pesanan terbaru selesai dimuat.'
      );
      return;
    }

    const paymentGeneration = reconciliationGeneration.current;
    if (currentOrder?.snap_token && window.snap) {
      window.snap.pay(currentOrder.snap_token, {
        onSuccess: async () => {
          if (paymentGeneration !== reconciliationGeneration.current) return;
          alertActions.success(
            'Pembayaran berhasil',
            `Pembayaran pesanan #${id} telah diterima.`
          );
          await reconcilePaymentStatus('paid', paymentGeneration);
        },
        onPending: async () => {
          if (paymentGeneration !== reconciliationGeneration.current) return;
          alertActions.success(
            'Pembayaran sedang diproses',
            `Pembayaran pesanan #${id} menunggu konfirmasi.`
          );
          await reconcilePaymentStatus('pending', paymentGeneration);
        },
        onError: async (result: any) => {
          if (paymentGeneration !== reconciliationGeneration.current) return;
          alertActions.error(
            'Pembayaran gagal',
            result?.status_message || `Pembayaran pesanan #${id} tidak dapat diproses.`
          );
          await fetchOrder(id, { force: true });
        },
        onClose: () => {
          if (paymentGeneration !== reconciliationGeneration.current) return;
          alertActions.error(
            'Pembayaran belum selesai',
            `Jendela pembayaran pesanan #${id} ditutup sebelum transaksi selesai.`
          );
        },
      });
    } else {
      alertActions.error(
        'Pembayaran online belum tersedia',
        'Gunakan Dompet Siswa atau hubungi admin untuk menyelesaikan pembayaran.'
      );
    }
  };

  const handleCancelOrder = async () => {
    if (!currentOrder) return;
    setSubmitting(true);
    try {
      await apiClient.sales.cancelOrder(currentOrder.id, reason.trim() || undefined);
      await fetchOrder(id, { force: true });
      setActiveAction(null);
      setReason('');
      alertActions.success('Pesanan dibatalkan', `Order Program #${currentOrder.id} telah dibatalkan.`);
    } catch (err: any) {
      alertActions.error(
        'Gagal membatalkan pesanan',
        err?.response?.data?.message || 'Terjadi kesalahan saat membatalkan pesanan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestRefund = async () => {
    if (!currentOrder) return;
    setSubmitting(true);
    try {
      await apiClient.sales.requestOrderRefund(currentOrder.id, reason.trim() || undefined);
      await fetchOrder(id, { force: true });
      setActiveAction(null);
      setReason('');
      alertActions.success(
        'Pengajuan pengembalian terkirim',
        `Pengembalian dana untuk Order Program #${currentOrder.id} sedang diproses.`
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

  const hasCurrentOrder = currentOrder && String(currentOrder.id) === String(id);

  if (isLoading && !hasCurrentOrder) {
    return (
      <div className="mx-auto flex h-[70vh] max-w-3xl items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!hasCurrentOrder) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-20 text-center">
        <BookOpen className="mx-auto size-12 text-muted-foreground" />
        <h2 className="text-2xl font-bold text-foreground">Order Program tidak ditemukan</h2>
        <p className="text-sm text-muted-foreground">
          Pastikan nomor pesanan benar atau kembali ke daftar riwayat order Anda.
        </p>
        <Button asChild>
          <Link href="/orders">Kembali ke Riwayat Order</Link>
        </Button>
      </div>
    );
  }

  const normalizedStatus = normalizeProgramStatus(currentOrder.status);
  const statusMeta = getProgramStatusMeta(currentOrder.status);
  const headerCopy = getHeaderCopy(normalizedStatus, currentOrder.status);

  const metaObj = (currentOrder.meta ?? {}) as Record<string, any>;
  const refundReason =
    typeof metaObj.refund_reason === 'string' && metaObj.refund_reason
      ? metaObj.refund_reason
      : null;
  const cancelReason =
    typeof metaObj.cancel_reason === 'string' && metaObj.cancel_reason
      ? metaObj.cancel_reason
      : null;

  const isLinearFlow = normalizedStatus === 'pending' || normalizedStatus === 'paid';
  const progressSteps = [
    { label: 'Menunggu Pembayaran', done: true, active: normalizedStatus === 'pending' },
    { label: 'Lunas', done: normalizedStatus === 'paid', active: normalizedStatus === 'paid' },
  ];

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
          className="border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
        >
          <BookOpen className="mr-1 size-3" /> Order Program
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
              <Badge variant="outline" className={`px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}>
                {renderStatusBadgeIcon(normalizedStatus)}
                {statusMeta.label}
              </Badge>
              <span className="rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs font-medium text-foreground">
                Order #{currentOrder.id}
              </span>
            </div>

            {isLinearFlow && (
              <div className="mx-auto mt-6 flex max-w-xs items-center gap-2">
                {progressSteps.map((step, idx) => (
                  <React.Fragment key={step.label}>
                    <div className="flex flex-1 flex-col items-center gap-1.5">
                      <span
                        className={`flex size-7 items-center justify-center rounded-full border text-xs font-bold ${
                          step.done
                            ? step.active && normalizedStatus === 'pending'
                              ? 'border-amber-500 bg-amber-500 text-white dark:text-zinc-950'
                              : 'border-emerald-500 bg-emerald-500 text-white dark:text-zinc-950'
                            : 'border-border bg-background text-muted-foreground'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {step.label}
                      </span>
                    </div>
                    {idx === 0 && (
                      <div
                        className={`mb-5 h-0.5 flex-1 rounded-full ${
                          normalizedStatus === 'paid' ? 'bg-emerald-500' : 'bg-border'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-6 px-6 py-7 md:px-10">
            {/* Dedicated Callout for Refunded / Cancelled */}
            {normalizedStatus === 'refunded' && (
              <div className="rounded-xl border border-violet-500/30 bg-violet-500/8 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <RotateCcw className="mt-0.5 size-5 shrink-0 text-violet-600 dark:text-violet-400" />
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Status Pengembalian Dana</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {typeof metaObj.refund_status === 'string'
                        ? metaObj.refund_status
                        : 'Pengajuan pengembalian dana Anda telah tercatat dan sedang ditinjau tim keuangan Arkanin.'}
                    </p>
                    {refundReason && (
                      <p className="pt-1 text-xs text-foreground">
                        <span className="text-muted-foreground">Alasan: </span>
                        {refundReason}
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
                    <p className="font-semibold text-foreground">Pesanan Tidak Aktif</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {currentOrder.status === 'expired'
                        ? 'Transaksi ini melewati batas waktu pembayaran.'
                        : currentOrder.status === 'failed'
                          ? 'Pembayaran untuk pesanan ini gagal diproses.'
                          : 'Pesanan telah dibatalkan sehingga tidak ada tagihan aktif.'}
                    </p>
                    {cancelReason && (
                      <p className="pt-1 text-xs text-foreground">
                        <span className="text-muted-foreground">Alasan: </span>
                        {cancelReason}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/20 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-muted-foreground">No. Referensi</p>
                <p className="mt-0.5 font-mono font-semibold text-foreground">
                  {currentOrder.payment_reference || '-'}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Metode Pembayaran</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {currentOrder.payment_channel_name ||
                    currentOrder.payment_provider ||
                    'Transfer / Online'}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Tanggal Pemesanan</p>
                <p className="mt-0.5 font-medium text-foreground">
                  {formatDate(currentOrder.created_at)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {normalizedStatus === 'paid'
                    ? 'Tanggal Lunas'
                    : normalizedStatus === 'refunded'
                      ? 'Terakhir Diperbarui'
                      : 'Status Pembayaran'}
                </p>
                <p className="mt-0.5 font-medium text-foreground">
                  {normalizedStatus === 'paid'
                    ? formatDate(currentOrder.paid_at || currentOrder.updated_at)
                    : statusMeta.label}
                </p>
              </div>
            </div>

            {/* Purchased Programs */}
            <div>
              <h3 className="mb-3 text-sm font-semibold text-foreground">Item Program</h3>
              <div className="divide-y divide-border rounded-xl border border-border">
                {currentOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        <BookOpen className="size-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{item.program_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.batch_name ? `${item.batch_name} · ` : ''}Qty: {item.quantity}
                        </p>
                      </div>
                    </div>
                    <p className="font-semibold tabular-nums text-foreground">
                      {formatRupiah(item.unit_price)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total Pembayaran</span>
              <span className="text-2xl font-bold tabular-nums text-foreground">
                {formatRupiah(currentOrder.total)}
              </span>
            </div>

            {/* Inline Cancel / Refund Form */}
            {activeAction && (
              <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-sm font-semibold text-foreground">
                  {activeAction === 'cancel'
                    ? 'Batalkan Pesanan Program'
                    : 'Ajukan Pengembalian Dana'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeAction === 'cancel'
                    ? 'Tulis alasan pembatalan (opsional). Setelah dibatalkan, Anda perlu membuat pesanan baru bila ingin mendaftar kembali.'
                    : 'Jelaskan alasan pengajuan pengembalian dana Anda agar tim kami dapat segera memverifikasi.'}
                </p>
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={
                    activeAction === 'cancel'
                      ? 'Contoh: Ingin mengganti batch atau metode pembayaran...'
                      : 'Contoh: Berhalangan hadir pada jadwal batch ini...'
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

          <CardFooter className="flex flex-col gap-3 border-t border-border bg-muted/20 px-6 py-6 md:px-10">
            {normalizedStatus === 'pending' && (
              <>
                <Button
                  className="h-12 w-full rounded-xl text-sm font-semibold"
                  onClick={handlePayment}
                  disabled={!snapLoaded || isLoading}
                >
                  {!snapLoaded || isLoading ? (
                    <>
                      <Spinner size="sm" variant="white" className="mr-2" />
                      Memuat Pembayaran...
                    </>
                  ) : (
                    <>
                      <CreditCard className="mr-2 size-4" />
                      Bayar Sekarang
                    </>
                  )}
                </Button>

                <div className="relative my-1 w-full text-center">
                  <span className="relative z-10 bg-muted/20 px-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                    atau
                  </span>
                  <Separator className="-mt-2" />
                </div>

                <PayWithWalletModal
                  orderId={currentOrder.id}
                  orderTotal={currentOrder.total}
                  onSuccess={() => fetchOrder(id, { force: true })}
                />

                {activeAction !== 'cancel' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setActiveAction('cancel')}
                  >
                    <XCircle className="mr-1.5 size-4" />
                    Batalkan Pesanan
                  </Button>
                )}
              </>
            )}

            {normalizedStatus === 'paid' && (
              <div className="grid w-full gap-2.5 sm:grid-cols-2">
                <Button className="h-11 rounded-xl" asChild>
                  <Link href="/dashboard">
                    <PlayCircle className="mr-2 size-4" />
                    Mulai Belajar
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  className="h-11 rounded-xl"
                  type="button"
                  onClick={() => window.print()}
                >
                  <Download className="mr-2 size-4" />
                  Unduh Invoice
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
                    Ajukan Pengembalian Dana
                  </Button>
                )}
              </div>
            )}

            {normalizedStatus === 'refunded' && (
              <div className="grid w-full gap-2.5 sm:grid-cols-2">
                <Button variant="outline" className="h-11 rounded-xl" asChild>
                  <Link href="/wallet">
                    <Wallet className="mr-2 size-4" />
                    Lihat Saldo Wallet
                  </Link>
                </Button>
                <Button className="h-11 rounded-xl" asChild>
                  <Link href="/programs">Cari Program Lain</Link>
                </Button>
              </div>
            )}

            {normalizedStatus === 'cancelled' && (
              <div className="grid w-full gap-2.5 sm:grid-cols-2">
                <Button variant="outline" className="h-11 rounded-xl" asChild>
                  <Link href="/orders">Kembali ke Riwayat Order</Link>
                </Button>
                <Button className="h-11 rounded-xl" asChild>
                  <Link href="/programs">Cari Program Lain</Link>
                </Button>
              </div>
            )}
          </CardFooter>
        </Card>
      </motion.div>
    </main>
  );
}
