'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Printer,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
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
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { Separator } from '@/components/ui/separator';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import {
  formatRupiah,
  formatWalletDate,
  getWalletCategoryMeta,
  getWalletStatusMeta,
  normalizeWalletCategory,
  normalizeWalletStatus,
  type WalletTransactionDetail,
  type WalletTxCategory,
  type WalletTxStatus,
} from '@/lib/walletStatus';
import { useAuthStore } from '@/store/useAuthStore';

function getHeroSubtitle(category: WalletTxCategory, status: WalletTxStatus): string {
  if (category === 'withdrawal') {
    if (status === 'pending') {
      return 'Pengajuan penarikan honor sedang diverifikasi dan segera ditransfer ke rekening tujuan Anda.';
    }
    if (status === 'rejected') {
      return 'Penarikan honor ditolak dan seluruh dana telah dikembalikan ke Saldo Wallet Anda.';
    }
    return 'Penarikan honor berhasil ditransfer ke rekening bank tujuan. Simpan bukti transaksi di bawah ini.';
  }
  if (category === 'refund') {
    return 'Pengembalian dana (refund) program telah masuk ke Saldo Wallet Anda beserta bukti transaksi digital.';
  }
  if (category === 'honor') {
    return 'Honor sesi mengajar telah masuk ke Saldo Wallet dan siap digunakan atau ditarik ke rekening.';
  }
  if (category === 'payment') {
    return 'Pembayaran pesanan program menggunakan Saldo Wallet telah berhasil diverifikasi.';
  }
  return 'Rincian mutasi saldo dan bukti transaksi digital pada Saldo Wallet Anda.';
}

function renderStatusIcon(status: WalletTxStatus, sizeClass = 'size-8') {
  if (status === 'pending') return <Clock className={sizeClass} />;
  if (status === 'rejected') return <XCircle className={sizeClass} />;
  return <CheckCircle2 className={sizeClass} />;
}

export default function WalletTransactionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [detail, setDetail] = useState<WalletTransactionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.wallet.transactionDetail(id);
      if (res.data) setDetail(res.data);
      else setError('Detail mutasi tidak ditemukan.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (authLoading || (loading && !detail && !error)) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat detail mutasi saldo..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
        <Wallet className="mx-auto size-10 text-muted-foreground" />
        <h1 className="text-2xl font-bold">Detail Mutasi Wallet</h1>
        <p className="text-sm text-muted-foreground">
          Silakan masuk terlebih dahulu untuk melihat rincian mutasi dan bukti transaksi Anda.
        </p>
        <Button asChild>
          <Link href={`/auth/login?redirect=/wallet/${id}`}>Masuk ke Akun</Link>
        </Button>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
        <XCircle className="mx-auto size-10 text-rose-500" />
        <h1 className="text-xl font-bold">Mutasi Tidak Ditemukan</h1>
        <p className="text-sm text-muted-foreground">
          {error || 'Data mutasi saldo yang Anda cari tidak tersedia atau bukan milik akun ini.'}
        </p>
        <Button asChild variant="outline">
          <Link href="/wallet">
            <ArrowLeft className="mr-1.5 size-4" /> Kembali ke Dompet Saya
          </Link>
        </Button>
      </div>
    );
  }

  const tx = detail.transaction;
  const category = normalizeWalletCategory(tx.category, tx.reference_type);
  const status = normalizeWalletStatus(tx.status);
  const catMeta = getWalletCategoryMeta(category);
  const statusMeta = getWalletStatusMeta(status);
  const isIn = tx.type === 'credit';

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-8 sm:px-6 md:pt-10">
      {/* Top navigation (hidden when printing receipt) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground hover:text-foreground">
          <Link href="/wallet">
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Dompet Saya
          </Link>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="h-9 rounded-lg text-xs"
        >
          <Printer className="mr-1.5 size-3.5" />
          Cetak / Simpan Bukti
        </Button>
      </div>

      {/* Hero Status Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
      >
        <Card className="mb-6 overflow-hidden border-border bg-card shadow-sm">
          <CardContent className="p-6 text-center sm:p-8">
            <div
              className={`mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl ${
                status === 'pending'
                  ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                  : status === 'rejected'
                    ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                    : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {renderStatusIcon(status, 'size-8')}
            </div>

            <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
              <Badge variant="outline" className={catMeta.badgeClass}>
                {catMeta.label}
              </Badge>
              <Badge variant="outline" className={statusMeta.badgeClass}>
                {statusMeta.label}
              </Badge>
            </div>

            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {tx.description}
            </h1>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {getHeroSubtitle(category, status)}
            </p>

            <div className="mt-5 inline-flex flex-col items-center rounded-2xl border border-border bg-muted/40 px-6 py-3">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Nominal Transaksi
              </span>
              <span
                className={`mt-1 inline-flex items-center gap-1 text-2xl font-bold tabular-nums sm:text-3xl ${
                  isIn
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {isIn ? <ArrowDownLeft className="size-6" /> : <ArrowUpRight className="size-6" />}
                {isIn ? '+' : '-'}
                {formatRupiah(tx.amount)}
              </span>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Simple Status Timeline */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="size-4 text-primary" />
              Alur Status Transaksi
            </CardTitle>
            <CardDescription className="text-xs">
              Tahapan sederhana pemrosesan mutasi saldo wallet Anda.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {detail.timeline.map((step, idx) => {
              const isLast = idx === detail.timeline.length - 1;
              return (
                <div key={step.step} className="relative flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                        step.state === 'done'
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : step.state === 'rejected'
                            ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            : 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {step.state === 'done' ? (
                        <CheckCircle2 className="size-4" />
                      ) : step.state === 'rejected' ? (
                        <XCircle className="size-4" />
                      ) : (
                        <Clock className="size-4" />
                      )}
                    </span>
                    {!isLast && <span className="mt-1 h-full w-px bg-border" aria-hidden="true" />}
                  </div>
                  <div className={isLast ? 'pb-0' : 'pb-4'}>
                    <p className="text-sm font-semibold text-foreground">{step.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                    {step.timestamp && (
                      <p className="mt-1 text-[11px] text-muted-foreground/80 tabular-nums">
                        {formatWalletDate(step.timestamp, true)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Contextual Information (Withdrawal / Refund / Honor / Payment) */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              {category === 'withdrawal' && <Building2 className="size-4 text-sky-600 dark:text-sky-400" />}
              {category === 'refund' && <RotateCcw className="size-4 text-violet-600 dark:text-violet-400" />}
              {category === 'honor' && <GraduationCap className="size-4 text-emerald-600 dark:text-emerald-400" />}
              {(category === 'payment' || category === 'other') && (
                <ShoppingBag className="size-4 text-amber-600 dark:text-amber-400" />
              )}
              {category === 'withdrawal'
                ? 'Rincian Rekening Penarikan'
                : category === 'refund'
                  ? 'Rincian Pengembalian Dana (Refund)'
                  : category === 'honor'
                    ? 'Rincian Sesi Mengajar'
                    : 'Rincian Pesanan Program'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs sm:text-sm">
            {detail.withdrawal && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Bank Tujuan</span>
                  <span className="font-semibold text-foreground">{detail.withdrawal.bank_name}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Nomor Rekening</span>
                  <span className="font-mono font-semibold text-foreground">
                    {detail.withdrawal.bank_account_number}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Nama Pemilik</span>
                  <span className="font-semibold text-foreground">
                    {detail.withdrawal.bank_account_name}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">No. Transfer</span>
                  <span className="font-mono font-medium text-foreground">
                    {detail.withdrawal.transfer_reference || 'Menunggu transfer'}
                  </span>
                </div>
                {detail.withdrawal.approved_by_name && (
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Diverifikasi oleh</span>
                    <span className="font-medium text-foreground">
                      {detail.withdrawal.approved_by_name}
                    </span>
                  </div>
                )}
                {detail.withdrawal.notes && (
                  <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">Catatan:</span>{' '}
                    {detail.withdrawal.notes}
                  </div>
                )}
              </>
            )}

            {detail.refund && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Referensi Refund</span>
                  <span className="font-mono font-semibold text-foreground">
                    {detail.refund.payment_reference}
                  </span>
                </div>
                {detail.refund.program_names.length > 0 && (
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Program</span>
                    <span className="text-right font-semibold text-foreground">
                      {detail.refund.program_names.join(', ')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Tujuan Dana</span>
                  <span className="font-semibold text-foreground">{detail.refund.destination}</span>
                </div>
                <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Alasan Refund:</span>{' '}
                  {detail.refund.refund_reason}
                </div>
                {detail.refund.order_id && (
                  <Button asChild variant="outline" size="sm" className="mt-1 w-full rounded-lg text-xs print:hidden">
                    <Link href={`/orders/${detail.refund.order_id}`}>
                      Lihat Detail Order Program
                      <ExternalLink className="ml-1.5 size-3.5" />
                    </Link>
                  </Button>
                )}
              </>
            )}

            {detail.honor && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Topik Sesi</span>
                  <span className="text-right font-semibold text-foreground">{detail.honor.topic}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Durasi</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {detail.honor.duration_minutes} menit
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Tarif per Jam</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatRupiah(detail.honor.hourly_rate)}
                  </span>
                </div>
                {detail.honor.notes && (
                  <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">Catatan Sesi:</span>{' '}
                    {detail.honor.notes}
                  </div>
                )}
              </>
            )}

            {detail.order && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Kode Order</span>
                  <span className="font-mono font-semibold text-foreground">
                    {detail.order.payment_reference}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-muted-foreground">Program:</span>
                  <ul className="list-disc space-y-1 pl-4 text-foreground">
                    {detail.order.items.map((item, i) => (
                      <li key={i} className="font-medium">
                        {item.program_name || 'Program Belajar'}
                      </li>
                    ))}
                  </ul>
                </div>
                <Button asChild variant="outline" size="sm" className="mt-1 w-full rounded-lg text-xs print:hidden">
                  <Link href={`/orders/${detail.order.id}`}>
                    Lihat Detail Order
                    <ExternalLink className="ml-1.5 size-3.5" />
                  </Link>
                </Button>
              </>
            )}

            {!detail.withdrawal && !detail.refund && !detail.honor && !detail.order && (
              <p className="text-muted-foreground">{tx.description}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Digital Transaction Proof / Bukti Transaksi */}
      <Card className="mt-6 border-2 border-dashed border-border bg-card shadow-sm print:border-solid">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ReceiptText className="size-4 text-emerald-600 dark:text-emerald-400" />
                Bukti Transaksi Digital
              </CardTitle>
              <CardDescription className="text-xs">
                Tanda bukti resmi mutasi saldo wallet yang dapat disimpan atau dicetak.
              </CardDescription>
            </div>
            <span className="rounded-lg bg-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
              {detail.proof.receipt_number}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs sm:text-sm">
          <Separator />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Waktu Terbit</p>
              <p className="mt-0.5 font-medium text-foreground tabular-nums">
                {formatWalletDate(detail.proof.issued_at, true)}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status Bukti</p>
              <p className="mt-0.5 font-semibold text-foreground">{detail.proof.status_label}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Sumber / Pengirim</p>
              <p className="mt-0.5 font-medium text-foreground">{detail.proof.sender}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Tujuan / Penerima</p>
              <p className="mt-0.5 font-medium text-foreground">{detail.proof.recipient}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Metode</p>
              <p className="mt-0.5 font-medium text-foreground">{detail.proof.method}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Saldo Setelah Transaksi</p>
              <p className="mt-0.5 font-semibold text-foreground tabular-nums">
                {formatRupiah(detail.proof.balance_after)}
              </p>
            </div>
          </div>

          <Separator />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total Nominal</p>
              <p className="text-lg font-bold text-foreground tabular-nums sm:text-xl">
                {formatRupiah(detail.proof.amount)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 print:hidden">
              {detail.proof.proof_url && (
                <Button asChild variant="outline" size="sm" className="h-9 rounded-lg text-xs">
                  <a href={detail.proof.proof_url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1.5 size-3.5" />
                    Lampiran Transfer
                  </a>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => window.print()}
                className="h-9 rounded-lg text-xs"
              >
                <Printer className="mr-1.5 size-3.5" />
                Cetak Bukti
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
