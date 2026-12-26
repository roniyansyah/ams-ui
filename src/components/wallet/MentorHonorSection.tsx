'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, FileText, Loader2, RefreshCw, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';

interface SessionLogItem {
  id: number;
  session_id?: number;
  payslip_number?: string;
  topic?: string;
  program_name?: string;
  duration_minutes?: number;
  student_count?: number;
  total_honor?: number;
  honor_amount?: number;
  locked_at?: string;
  created_at?: string;
  session?: {
    batch?: {
      program?: {
        name?: string;
      };
    };
  };
}

interface PayslipDetail {
  id: number;
  payslip_number: string;
  issued_at?: string;
  mentor?: {
    name?: string;
    specialization?: string;
  };
  session?: {
    program?: string;
    topic?: string;
    duration_minutes?: number;
    student_count?: number;
  };
  payment?: {
    total_honor?: number;
    hourly_rate?: number;
  };
}

function formatRupiah(value: number | string | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

export function MentorHonorSection() {
  const [logs, setLogs] = useState<SessionLogItem[]>([]);
  const [totalHonor, setTotalHonor] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [payslipOpen, setPayslipOpen] = useState(false);
  const [payslipLoadingId, setPayslipLoadingId] = useState<number | null>(null);
  const [payslipData, setPayslipData] = useState<PayslipDetail | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.mentor.sessionLogs();
      const payload = res.data as
        | { data?: SessionLogItem[]; summary?: { total_honor?: number } }
        | SessionLogItem[]
        | undefined;

      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];
      setLogs(list);

      const summaryHonor = !Array.isArray(payload) ? payload?.summary?.total_honor : undefined;
      if (summaryHonor !== undefined) {
        setTotalHonor(Number(summaryHonor));
      } else {
        setTotalHonor(
          list.reduce((sum, item) => sum + Number(item.total_honor ?? item.honor_amount ?? 0), 0)
        );
      }
    } catch (err) {
      alertActions.error('Gagal memuat rekap honor', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleOpenPayslip = async (logId: number) => {
    setPayslipLoadingId(logId);
    try {
      const res = await apiClient.mentor.payslip(logId);
      if (res.data) {
        setPayslipData(res.data as PayslipDetail);
        setPayslipOpen(true);
      }
    } catch (err) {
      alertActions.error('Gagal memuat slip gaji', getErrorMessage(err));
    } finally {
      setPayslipLoadingId(null);
    }
  };

  return (
    <section
      aria-labelledby="mentor-honor-heading"
      className="mt-10 pt-8 border-t border-border/70 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2
              id="mentor-honor-heading"
              className="text-xl font-bold tracking-tight text-foreground"
            >
              Rekapitulasi Honor & Slip Gaji Digital
            </h2>
            <Badge variant="outline" className="text-[10px] font-medium uppercase tracking-wider">
              Mentor
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Honor sesi mengajar yang telah dikunci presensinya otomatis masuk ke saldo wallet terpadu Anda.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="text-left sm:text-right">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Total Honor Tercatat ({logs.length} Sesi)
            </span>
            <span className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatRupiah(totalHonor)}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => void loadLogs()}
            disabled={loading}
            aria-label="Muat ulang rekap honor"
            className="size-9 shrink-0"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-border/60 bg-muted/20 py-10 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Memuat rekapitulasi honor mengajar…
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Belum ada log sesi mengajar yang selesai dan terkunci.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80 bg-card divide-y divide-border/70">
          {logs.map((log) => {
            const amount = Number(log.total_honor ?? log.honor_amount ?? 0);
            const programName =
              log.program_name || log.session?.batch?.program?.name || 'Program Arkanin';
            const isLoadingSlip = payslipLoadingId === log.id;

            return (
              <div
                key={log.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">
                      {log.topic || 'Sesi Mengajar'}
                    </span>
                    {log.payslip_number && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {log.payslip_number}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="truncate font-medium text-foreground/80">{programName}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" />
                      {log.duration_minutes ?? 0} menit
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5" />
                      {log.student_count ?? 0} siswa
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      {formatDateTime(log.locked_at || log.created_at)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
                  <span className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{formatRupiah(amount)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isLoadingSlip}
                    onClick={() => void handleOpenPayslip(log.id)}
                    className="h-8 gap-1.5 text-xs"
                  >
                    {isLoadingSlip ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <FileText className="size-3.5" />
                    )}
                    Slip Gaji
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Digital Payslip Dialog */}
      <Dialog open={payslipOpen} onOpenChange={setPayslipOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="size-5 text-primary" />
              Slip Gaji Digital
            </DialogTitle>
            <DialogDescription>
              Bukti resmi honor sesi mengajar Arkanin Education Platform.
            </DialogDescription>
          </DialogHeader>

          {payslipData && (
            <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4 text-sm">
              <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                <span className="text-xs text-muted-foreground">No. Referensi Slip</span>
                <span className="font-mono text-xs font-bold">{payslipData.payslip_number}</span>
              </div>

              <div className="space-y-0.5">
                <p className="text-xs text-muted-foreground">Nama Pengajar</p>
                <p className="font-medium">
                  {payslipData.mentor?.name || '-'}
                  {payslipData.mentor?.specialization
                    ? ` (${payslipData.mentor.specialization})`
                    : ''}
                </p>
              </div>

              <div className="space-y-0.5">
                <p className="text-xs text-muted-foreground">Program & Sesi</p>
                <p className="font-medium">{payslipData.session?.program || 'Program Arkanin'}</p>
                <p className="text-xs text-muted-foreground">
                  {payslipData.session?.topic || '-'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-border/70 pt-3 text-xs">
                <div>
                  <span className="text-muted-foreground">Durasi Kelas</span>
                  <p className="font-semibold mt-0.5">
                    {payslipData.session?.duration_minutes ?? 0} Menit
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Siswa Hadir</span>
                  <p className="font-semibold mt-0.5">
                    {payslipData.session?.student_count ?? 0} Siswa
                  </p>
                </div>
              </div>

              {Number(payslipData.payment?.hourly_rate ?? 0) > 0 && (
                <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-xs">
                  <span className="text-muted-foreground">Tarif per Jam</span>
                  <span className="font-medium tabular-nums">
                    {formatRupiah(payslipData.payment?.hourly_rate)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-border/70 pt-3">
                <span className="font-semibold">Total Honor Terkredit</span>
                <span className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatRupiah(payslipData.payment?.total_honor)}
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => setPayslipOpen(false)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
