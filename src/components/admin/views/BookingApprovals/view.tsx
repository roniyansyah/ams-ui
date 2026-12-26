'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiService } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import type {
  BookingRequestItem,
  BookingRequestStatus,
  MentorSummaryOption,
} from '@/types/workspace';

function formatRupiah(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function formatDateId(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

const STATUS_BADGE: Record<BookingRequestStatus, { label: string; className: string }> = {
  PENDING_ADMIN_REVIEW: {
    label: 'Perlu Approval Admin',
    className: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  PENDING_MENTOR_CONFIRMATION: {
    label: 'Menunggu Mentor',
    className: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  BOOKED: {
    label: 'Terbooking',
    className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  COMPLETED: {
    label: 'Selesai',
    className: 'border-zinc-400/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
  },
  REJECTED_BY_ADMIN: {
    label: 'Ditolak Admin',
    className: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  REJECTED_BY_MENTOR: {
    label: 'Ditolak Mentor',
    className: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    className: 'border-zinc-400/40 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400',
  },
};

export default function BookingApprovalsView() {
  const [items, setItems] = useState<BookingRequestItem[]>([]);
  const [mentors, setMentors] = useState<MentorSummaryOption[]>([]);
  const [summary, setSummary] = useState({
    pending_admin: 0,
    pending_mentor: 0,
    booked: 0,
    total_escrow_held: 0,
  });
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Review Dialog
  const [selected, setSelected] = useState<BookingRequestItem | null>(null);
  const [reviewMentorId, setReviewMentorId] = useState('');
  const [reviewStudentFee, setReviewStudentFee] = useState('');
  const [reviewMentorFee, setReviewMentorFee] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiService.bookingApprovals.list({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: search.trim() || undefined,
      });
      const payload = res.data;
      setItems(Array.isArray(payload?.data) ? payload.data : []);
      setMentors(Array.isArray(payload?.mentors) ? payload.mentors : []);
      if (payload?.summary) setSummary(payload.summary);
    } catch (err) {
      alertActions.error('Gagal memuat antrean booking', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openReview = (item: BookingRequestItem) => {
    setSelected(item);
    setReviewMentorId(String(item.mentor_id || mentors[0]?.id || ''));
    const studentFee = Number(item.student_offered_fee || 0);
    setReviewStudentFee(String(studentFee));
    setReviewMentorFee(String(Math.round(studentFee * 0.85)));
    setReviewNote(item.admin_note || '');
  };

  const handleDecision = async (decision: 'approve' | 'reject') => {
    if (!selected) return;
    if (decision === 'approve' && !reviewMentorId) {
      alertActions.error('Mentor wajib dipilih', 'Tentukan mentor sebelum menyetujui pengajuan.');
      return;
    }
    setSubmitting(true);
    try {
      await apiService.bookingApprovals.review(selected.id, {
        decision,
        mentor_id: reviewMentorId ? Number(reviewMentorId) : undefined,
        student_fee: Number(reviewStudentFee || selected.student_offered_fee),
        mentor_fee: Number(reviewMentorFee || 0),
        admin_note: reviewNote.trim(),
      });
      alertActions.success(
        decision === 'approve' ? 'Disetujui & Diteruskan ke Mentor' : 'Pengajuan Ditolak',
        decision === 'approve'
          ? 'Mentor kini menerima pengajuan lengkap dengan honor final.'
          : 'Hold saldo escrow telah dilepas kembali ke siswa.'
      );
      setSelected(null);
      await loadData();
    } catch (err) {
      alertActions.error('Gagal memproses review', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const previewMargin =
    Number(reviewStudentFee || 0) - Number(reviewMentorFee || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <CalendarCheck2 className="size-6 text-primary" />
            Persetujuan Booking &amp; Mediasi Fee
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gerbang persetujuan wajib Admin untuk Skenario A (Usulan Siswa) dan Skenario B (Slot Mentor) beserta kontrol escrow &amp; margin platform.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void loadData()} disabled={loading} className="gap-1.5 self-start sm:self-auto">
          <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 border-y border-border/70 py-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-amber-500" />
            Perlu Approval Admin
          </span>
          <p className="text-2xl font-bold tabular-nums mt-1">{summary.pending_admin}</p>
        </div>
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Clock className="size-3.5 text-sky-500" />
            Menunggu Mentor
          </span>
          <p className="text-2xl font-bold tabular-nums mt-1">{summary.pending_mentor}</p>
        </div>
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-emerald-500" />
            Terbooking Aktif
          </span>
          <p className="text-2xl font-bold tabular-nums mt-1">{summary.booked}</p>
        </div>
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Wallet className="size-3.5 text-primary" />
            Total Escrow Aktif
          </span>
          <p className="text-xl font-bold tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {formatRupiah(summary.total_escrow_held)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'PENDING_ADMIN_REVIEW', label: 'Perlu Approval' },
            { id: 'PENDING_MENTOR_CONFIRMATION', label: 'Menunggu Mentor' },
            { id: 'BOOKED', label: 'Terbooking' },
            { id: 'COMPLETED', label: 'Selesai' },
          ].map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={statusFilter === tab.id ? 'default' : 'outline'}
              onClick={() => setStatusFilter(tab.id)}
              className="h-8 text-xs"
            >
              {tab.label}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari siswa, mentor, topik..."
            className="h-9 pl-9 text-sm"
          />
        </div>
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Memuat antrean persetujuan…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          Tidak ada pengajuan booking pada filter ini.
        </div>
      ) : (
        <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card">
          {items.map((item) => {
            const st = STATUS_BADGE[item.status] || STATUS_BADGE.CANCELLED;
            const isActionable = item.status === 'PENDING_ADMIN_REVIEW';
            return (
              <div
                key={item.id}
                className="flex flex-col gap-4 p-4 transition-colors hover:bg-muted/20 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">{item.topic}</span>
                    <Badge variant="outline" className={`text-[10px] ${st.className}`}>
                      {st.label}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] font-normal">
                      {item.source_flow === 'MENTOR_SLOT' ? 'Skenario B: Slot Mentor' : 'Skenario A: Usulan Student'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Siswa: <strong className="text-foreground">{item.student?.name}</strong>
                    </span>
                    <span>
                      Program: <strong className="text-foreground">{item.program?.name}</strong>
                    </span>
                    <span>
                      Mentor:{' '}
                      <strong className="text-foreground">
                        {item.mentor ? item.mentor.name : 'Belum ditetapkan'}
                      </strong>
                    </span>
                    <span>
                      {formatDateId(item.requested_date)} · {item.start_time}–{item.end_time} ({item.mode})
                    </span>
                  </div>
                  {item.student_note && (
                    <p className="text-xs italic text-muted-foreground">
                      “{item.student_note}”
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end shrink-0">
                  <div className="flex items-center gap-4 text-xs tabular-nums">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                        Biaya Student
                      </span>
                      <span className="font-bold">
                        {formatRupiah(item.admin_approved_student_fee ?? item.student_offered_fee)}
                      </span>
                    </div>
                    {item.mentor_fee != null && (
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                          Honor Mentor
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(item.mentor_fee)}
                        </span>
                      </div>
                    )}
                    {item.platform_margin != null && (
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                          Margin
                        </span>
                        <span className="font-semibold text-sky-600 dark:text-sky-400">
                          {formatRupiah(item.platform_margin)}
                        </span>
                      </div>
                    )}
                  </div>

                  {isActionable ? (
                    <Button size="sm" onClick={() => openReview(item)} className="h-8 gap-1.5 text-xs">
                      <ShieldCheck className="size-3.5" />
                      Tinjau &amp; Approve
                    </Button>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">
                      Sudah Ditinjau
                    </Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Admin Review & Fee Mediation Modal */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tinjau Pengajuan Booking #{selected?.id}</DialogTitle>
            <DialogDescription>
              {selected?.topic} — {selected?.student?.name} ({selected?.program?.name})
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs space-y-1">
                <p>
                  <strong>Alur:</strong>{' '}
                  {selected.source_flow === 'MENTOR_SLOT'
                    ? 'Skenario B (Student memilih Slot Mentor)'
                    : 'Skenario A (Student mengusulkan jadwal)'}
                </p>
                <p>
                  <strong>Jadwal:</strong> {formatDateId(selected.requested_date)} ·{' '}
                  {selected.start_time}–{selected.end_time} ({selected.mode})
                </p>
                {selected.available_slot?.fee_min != null && (
                  <p>
                    <strong>Rentang Harapan Mentor:</strong>{' '}
                    {formatRupiah(selected.available_slot.fee_min)} –{' '}
                    {formatRupiah(selected.available_slot.fee_max ?? selected.available_slot.fee_min)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="admin-mentor-select">Tetapkan Mentor</Label>
                <select
                  id="admin-mentor-select"
                  value={reviewMentorId}
                  onChange={(e) => setReviewMentorId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">-- Pilih Mentor --</option>
                  {mentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.specialization})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="admin-student-fee">Biaya Student (Rp)</Label>
                  <Input
                    id="admin-student-fee"
                    type="number"
                    min={0}
                    step={5000}
                    value={reviewStudentFee}
                    onChange={(e) => setReviewStudentFee(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-mentor-fee">Honor Mentor Final (Rp)</Label>
                  <Input
                    id="admin-mentor-fee"
                    type="number"
                    min={0}
                    step={5000}
                    value={reviewMentorFee}
                    onChange={(e) => setReviewMentorFee(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs">
                <span className="text-muted-foreground">Estimasi Margin Platform</span>
                <span
                  className={`font-bold tabular-nums ${
                    previewMargin >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatRupiah(previewMargin)}
                </span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="admin-review-note">Catatan Admin (Dilihat Student &amp; Mentor)</Label>
                <Textarea
                  id="admin-review-note"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Misal: Kuota & saldo valid, honor disetujui sesuai kesepakatan."
                />
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => void handleDecision('reject')}
              className="gap-1.5 text-rose-600 hover:text-rose-700"
            >
              <XCircle className="size-4" />
              Tolak &amp; Lepas Escrow
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void handleDecision('approve')}
              className="gap-1.5"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              Approve &amp; Kirim ke Mentor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
