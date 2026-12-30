'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Lock,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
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
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import type {
  AvailableMentorSlot,
  BookingRequestItem,
  BookingRequestStatus,
  MentorSummaryOption,
  ScheduleQuotaSummary,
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

function getStatusMeta(status: BookingRequestStatus): {
  label: string;
  className: string;
  stripe: string;
} {
  switch (status) {
    case 'PENDING_ADMIN_REVIEW':
      return {
        label: 'Menunggu Admin',
        className: 'border-chart-4/40 bg-chart-4/10 text-chart-4',
        stripe: 'border-l-chart-4',
      };
    case 'PENDING_MENTOR_CONFIRMATION':
      return {
        label: 'Menunggu Mentor',
        className: 'border-chart-2/40 bg-chart-2/10 text-chart-2',
        stripe: 'border-l-chart-2',
      };
    case 'BOOKED':
      return {
        label: 'Terbooking',
        className: 'border-chart-3/40 bg-chart-3/10 text-chart-3',
        stripe: 'border-l-chart-3',
      };
    case 'COMPLETED':
      return {
        label: 'Selesai',
        className: 'border-border bg-muted text-muted-foreground',
        stripe: 'border-l-muted-foreground/40',
      };
    case 'REJECTED_BY_ADMIN':
      return {
        label: 'Ditolak Admin',
        className: 'border-destructive/40 bg-destructive/10 text-destructive',
        stripe: 'border-l-destructive',
      };
    case 'REJECTED_BY_MENTOR':
      return {
        label: 'Ditolak Mentor',
        className: 'border-destructive/40 bg-destructive/10 text-destructive',
        stripe: 'border-l-destructive',
      };
    default:
      return {
        label: 'Dibatalkan',
        className: 'border-border bg-muted text-muted-foreground',
        stripe: 'border-l-border',
      };
  }
}

/* =========================================================================
 * Scenario A — Student Quota Summary & Propose Custom Schedule
 * ========================================================================= */
export function ScheduleQuotaAndRequestPanel({
  onRequestCreated,
  refreshTrigger = 0,
}: {
  onRequestCreated?: () => void;
  refreshTrigger?: number;
}) {
  const [quotas, setQuotas] = useState<ScheduleQuotaSummary[]>([]);
  const [mentors, setMentors] = useState<MentorSummaryOption[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletPending, setWalletPending] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const defaultDate = useMemo(
    () => new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    []
  );

  const [form, setForm] = useState({
    program_access_id: '',
    mentor_id: '',
    topic: '',
    requested_date: defaultDate,
    start_time: '16:00',
    end_time: '17:30',
    mode: 'ONLINE',
    location: '',
    student_offered_fee: '125000',
    student_note: '',
  });

  const loadQuotas = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.workspace.scheduleQuotas();
      const data = res.data;
      const list = Array.isArray(data?.quotas) ? data.quotas : [];
      setQuotas(list);
      setMentors(Array.isArray(data?.mentors) ? data.mentors : []);
      setWalletBalance(Number(data?.wallet_balance ?? 0));
      setWalletPending(Number(data?.wallet_pending ?? 0));
      if (!form.program_access_id && list.length > 0) {
        const firstEligible =
          list.find((q: ScheduleQuotaSummary) => q.has_schedule_component && q.remaining_unlocked > 0) ||
          list[0];
        setForm((prev) => ({ ...prev, program_access_id: String(firstEligible.program_access_id) }));
      }
    } catch (err) {
      alertActions.error('Gagal memuat kuota jadwal', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [form.program_access_id]);

  useEffect(() => {
    void loadQuotas();
  }, [loadQuotas, refreshTrigger]);

  const selectedQuota = useMemo(
    () => quotas.find((q) => String(q.program_access_id) === form.program_access_id) || null,
    [quotas, form.program_access_id]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const offeredFee = Number(form.student_offered_fee || 0);
    if (!form.program_access_id) {
      alertActions.error('Pilih program', 'Pilih enrollment program terlebih dahulu.');
      return;
    }
    if (!form.topic.trim()) {
      alertActions.error('Topik wajib diisi', 'Tuliskan topik/materi yang ingin dibahas.');
      return;
    }
    if (offeredFee <= 0 || offeredFee > walletBalance) {
      alertActions.error(
        'Saldo tidak mencukupi',
        `Pastikan nominal biaya antara Rp1 hingga ${formatRupiah(walletBalance)}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.workspace.createBookingRequest({
        source_flow: 'STUDENT_REQUEST',
        program_access_id: Number(form.program_access_id),
        mentor_id: form.mentor_id ? Number(form.mentor_id) : null,
        topic: form.topic.trim(),
        requested_date: form.requested_date,
        start_time: form.start_time,
        end_time: form.end_time,
        mode: form.mode,
        location: form.location.trim() || (form.mode === 'ONLINE' ? 'Ruang Online (Zoom/Meet)' : 'Lokasi Cabang'),
        student_offered_fee: offeredFee,
        student_note: form.student_note.trim(),
      });
      alertActions.success(
        'Pengajuan Terkirim ke Admin',
        `Saldo escrow ${formatRupiah(offeredFee)} telah ditahan sementara menunggu persetujuan Admin & Mentor.`
      );
      setForm((prev) => ({ ...prev, topic: '', student_note: '' }));
      await loadQuotas();
      onRequestCreated?.();
    } catch (err) {
      alertActions.error('Gagal mengajukan jadwal', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && quotas.length === 0) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" />
        Memuat kuota pertemuan program…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Wallet Escrow Summary Boxes */}
      <div className="flex flex-col gap-4 border-b border-primary/20 pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            <span className="size-2.5 shrink-0 rounded-sm bg-primary" aria-hidden="true" />
            Kuota Pertemuan &amp; Ajukan Jadwal
          </h2>
          <p className="mt-1 pl-4.5 text-sm text-muted-foreground">
            Ajukan hari, waktu, dan biaya pertemuan. Admin memverifikasi sebelum diteruskan ke Mentor.
          </p>
        </div>
        <div className="flex flex-wrap items-stretch gap-2.5">
          <div className="flex min-w-[148px] items-center gap-2.5 rounded-xl border border-chart-3/30 bg-chart-3/10 px-3.5 py-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-chart-3/20 text-chart-3">
              <Wallet className="size-4" />
            </span>
            <div>
              <span className="block text-[11px] font-medium text-chart-3">
                Saldo tersedia
              </span>
              <span className="text-sm font-bold tabular-nums text-foreground">
                {formatRupiah(walletBalance)}
              </span>
            </div>
          </div>
          {walletPending > 0 && (
            <div className="flex min-w-[148px] items-center gap-2.5 rounded-xl border border-chart-4/30 bg-chart-4/10 px-3.5 py-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-chart-4/20 text-chart-4">
                <ShieldCheck className="size-4" />
              </span>
              <div>
                <span className="block text-[11px] font-medium text-chart-4">
                  Escrow ditahan
                </span>
                <span className="text-sm font-bold tabular-nums text-foreground">
                  {formatRupiah(walletPending)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left: Installment-Gated Quota List */}
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground">
              Kuota program saya
            </h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              {quotas.length} program
            </span>
          </div>
          {quotas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/60 p-6 text-center text-sm text-muted-foreground">
              Belum ada enrollment program aktif.
            </div>
          ) : (
            <div className="space-y-3">
              {quotas.map((q) => {
                const pct =
                  q.total_sessions > 0
                    ? Math.min(100, Math.round((q.unlocked_sessions / q.total_sessions) * 100))
                    : 100;
                const isSelected = String(q.program_access_id) === form.program_access_id;
                return (
                  <button
                    key={q.program_access_id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        program_access_id: String(q.program_access_id),
                      }))
                    }
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-primary bg-primary/[0.06] ring-1 ring-primary/20'
                        : 'border-border bg-card hover:border-primary/35 hover:bg-muted/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold leading-snug text-foreground">
                        {q.program_name}
                      </p>
                      <Badge
                        variant="outline"
                        className={`shrink-0 text-[10px] tabular-nums ${
                          q.remaining_unlocked > 0
                            ? 'border-chart-3/35 bg-chart-3/12 text-chart-3'
                            : 'border-border bg-muted text-muted-foreground'
                        }`}
                      >
                        {q.remaining_unlocked} sisa
                      </Badge>
                    </div>
                    {q.has_schedule_component ? (
                      <>
                        <div className="mt-3 flex items-center justify-between text-[11px]">
                          <span className="text-muted-foreground">Kuota terbuka</span>
                          <span className="font-semibold tabular-nums text-primary">{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center tabular-nums">
                          <div className="rounded-lg bg-muted/50 px-1.5 py-1.5">
                            <span className="block text-[10px] text-muted-foreground">Total</span>
                            <span className="text-xs font-semibold text-foreground">{q.total_sessions}</span>
                          </div>
                          <div className="rounded-lg bg-primary/10 px-1.5 py-1.5">
                            <span className="block text-[10px] text-primary">Terbuka</span>
                            <span className="text-xs font-semibold text-foreground">{q.unlocked_sessions}</span>
                          </div>
                          <div className="rounded-lg bg-chart-3/10 px-1.5 py-1.5">
                            <span className="block text-[10px] text-chart-3">Pakai</span>
                            <span className="text-xs font-semibold text-foreground">{q.used_sessions}</span>
                          </div>
                          <div className="rounded-lg bg-chart-4/10 px-1.5 py-1.5">
                            <span className="block text-[10px] text-chart-4">Ajukan</span>
                            <span className="text-xs font-semibold text-foreground">{q.reserved_sessions}</span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Tidak terikat kuota komponen jadwal tetap.
                      </p>
                    )}

                    {q.trackers.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-border/60 pt-2.5">
                        {q.trackers.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="flex items-center gap-1.5 truncate text-muted-foreground">
                              {t.is_unlocked ? (
                                <CheckCircle2 className="size-3 shrink-0 text-chart-3" />
                              ) : (
                                <Lock className="size-3 shrink-0 text-chart-4" />
                              )}
                              {t.title}
                            </span>
                            <span className="shrink-0 font-medium tabular-nums">
                              {t.session_quota_unlock} sesi
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Custom Booking Proposal Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 overflow-hidden rounded-2xl border border-primary/20 bg-card lg:col-span-3"
        >
          <div className="flex items-center gap-2.5 border-b border-border/70 bg-primary/[0.05] px-5 py-3.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <CalendarPlus className="size-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Formulir Pengajuan Jadwal (Skenario A)
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Usulkan jadwal fleksibel sesuai kebutuhan belajar Anda
              </p>
            </div>
          </div>

          <div className="grid gap-4 px-5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="req-topic" className="text-xs font-medium">
                Topik / Materi Pertemuan
              </Label>
              <Input
                id="req-topic"
                value={form.topic}
                onChange={(e) => setForm((p) => ({ ...p, topic: e.target.value }))}
                placeholder="Misal: Pembahasan Soal Peluang & Kombinatorika"
                className="h-10 rounded-lg"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req-mentor" className="text-xs font-medium">
                Preferensi Mentor (Opsional)
              </Label>
              <select
                id="req-mentor"
                value={form.mentor_id}
                onChange={(e) => setForm((p) => ({ ...p, mentor_id: e.target.value }))}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Biarkan Admin Pilihkan</option>
                {mentors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.specialization}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req-mode" className="text-xs font-medium">
                Mode Pertemuan
              </Label>
              <select
                id="req-mode"
                value={form.mode}
                onChange={(e) => setForm((p) => ({ ...p, mode: e.target.value }))}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="ONLINE">Online (Zoom/Meet)</option>
                <option value="OFFLINE">Offline (Cabang)</option>
                <option value="HYBRID">Hybrid</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req-date" className="text-xs font-medium">
                Tanggal Usulan
              </Label>
              <Input
                id="req-date"
                type="date"
                value={form.requested_date}
                onChange={(e) => setForm((p) => ({ ...p, requested_date: e.target.value }))}
                className="h-10 rounded-lg"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="req-start" className="text-xs font-medium">
                  Jam Mulai
                </Label>
                <Input
                  id="req-start"
                  type="time"
                  value={form.start_time}
                  onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
                  className="h-10 rounded-lg"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="req-end" className="text-xs font-medium">
                  Jam Selesai
                </Label>
                <Input
                  id="req-end"
                  type="time"
                  value={form.end_time}
                  onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
                  className="h-10 rounded-lg"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req-fee" className="text-xs font-medium">
                Nilai Fee Diajukan (Rp)
              </Label>
              <Input
                id="req-fee"
                type="number"
                min={10000}
                step={5000}
                value={form.student_offered_fee}
                onChange={(e) => setForm((p) => ({ ...p, student_offered_fee: e.target.value }))}
                className="h-10 rounded-lg tabular-nums"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Ditahan sementara sebagai escrow hingga sesi selesai.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req-loc" className="text-xs font-medium">
                Lokasi / Platform (Opsional)
              </Label>
              <Input
                id="req-loc"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="Misal: Ruang A-101 / Zoom"
                className="h-10 rounded-lg"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="req-note" className="text-xs font-medium">
                Catatan untuk Admin &amp; Mentor
              </Label>
              <Textarea
                id="req-note"
                rows={2}
                value={form.student_note}
                onChange={(e) => setForm((p) => ({ ...p, student_note: e.target.value }))}
                placeholder="Fokus materi atau kebutuhan khusus..."
                className="rounded-lg"
              />
            </div>
          </div>

          <div className="mx-5 mb-5 flex flex-col gap-3 rounded-xl border border-chart-4/35 bg-chart-4/10 p-3.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-start gap-2 sm:items-center">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-chart-4 sm:mt-0" />
              <span>
                Alur: <strong className="text-foreground">Hold Escrow</strong> →{' '}
                <strong className="text-foreground">Approval Admin</strong> →{' '}
                <strong className="text-foreground">Konfirmasi Mentor</strong> → Terbooking.
              </span>
            </span>
            <Button
              type="submit"
              disabled={
                submitting ||
                Boolean(selectedQuota?.has_schedule_component && selectedQuota.remaining_unlocked <= 0)
              }
              className="w-full shrink-0 rounded-lg sm:w-auto"
            >
              {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Kirim Pengajuan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* =========================================================================
 * Scenario B — Browse Mentor Available Slots & Bid Fee
 * ========================================================================= */
export function BrowseMentorSlotsPanel({
  onRequestCreated,
}: {
  onRequestCreated?: () => void;
}) {
  const [slots, setSlots] = useState<AvailableMentorSlot[]>([]);
  const [quotas, setQuotas] = useState<ScheduleQuotaSummary[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedSlot, setSelectedSlot] = useState<AvailableMentorSlot | null>(null);
  const [offerAccessId, setOfferAccessId] = useState('');
  const [offerFee, setOfferFee] = useState('');
  const [offerNote, setOfferNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [slotsRes, quotaRes] = await Promise.all([
        apiClient.workspace.availableMentorSlots({ search: search.trim() || undefined }),
        apiClient.workspace.scheduleQuotas(),
      ]);
      setSlots(Array.isArray(slotsRes.data) ? slotsRes.data : []);
      const qList = Array.isArray(quotaRes.data?.quotas) ? quotaRes.data.quotas : [];
      setQuotas(qList);
      setWalletBalance(Number(quotaRes.data?.wallet_balance ?? 0));
      if (!offerAccessId && qList.length > 0) {
        const eligible =
          qList.find((q: ScheduleQuotaSummary) => q.has_schedule_component && q.remaining_unlocked > 0) ||
          qList[0];
        setOfferAccessId(String(eligible.program_access_id));
      }
    } catch (err) {
      alertActions.error('Gagal memuat slot mentor', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, offerAccessId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openOfferDialog = (slot: AvailableMentorSlot) => {
    setSelectedSlot(slot);
    const suggested = slot.fee_min ?? 100000;
    setOfferFee(String(suggested));
    setOfferNote('');
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
    const fee = Number(offerFee || 0);
    if (!offerAccessId) {
      alertActions.error('Pilih program', 'Pilih program yang kuotanya akan digunakan.');
      return;
    }
    if (fee <= 0 || fee > walletBalance) {
      alertActions.error('Saldo tidak mencukupi', `Saldo tersedia Anda ${formatRupiah(walletBalance)}.`);
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.workspace.createBookingRequest({
        source_flow: 'MENTOR_SLOT',
        available_time_id: selectedSlot.id,
        program_access_id: Number(offerAccessId),
        topic: selectedSlot.learning_topic || 'Sesi Mentoring',
        student_offered_fee: fee,
        student_note: offerNote.trim(),
      });
      alertActions.success(
        'Penawaran Biaya Terkirim',
        `Escrow ${formatRupiah(fee)} ditahan sementara menunggu persetujuan Admin & konfirmasi Mentor.`
      );
      setSelectedSlot(null);
      await loadData();
      onRequestCreated?.();
    } catch (err) {
      alertActions.error('Gagal mengajukan biaya', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-chart-3/25 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            <span className="size-2.5 shrink-0 rounded-sm bg-chart-3" aria-hidden="true" />
            Cari Slot Tersedia Mentor
          </h2>
          <p className="mt-1 pl-4.5 text-sm text-muted-foreground">
            Pilih slot mentor sesuai topik &amp; rentang fee, lalu ajukan biaya dari saldo Anda.
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-chart-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari mapel, mentor, lokasi..."
              className="h-9 w-full rounded-lg border-chart-3/30 pl-9 text-sm sm:w-64"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9 shrink-0 rounded-lg border-chart-3/30 text-chart-3 hover:bg-chart-3 hover:text-primary-foreground"
            onClick={() => void loadData()}
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-chart-3" />
          Memuat slot tersedia mentor…
        </div>
      ) : slots.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 p-10 text-center text-sm text-muted-foreground">
          Belum ada slot tersedia yang cocok dengan pencarian Anda.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {slots.map((slot) => {
            const unitLabel = slot.fee_unit === 'PER_HOUR' ? '/jam' : '/sesi';
            const modeAccent =
              slot.teaching_mode === 'OFFLINE'
                ? {
                    bar: 'bg-chart-4',
                    badge: 'border-chart-4/35 bg-chart-4/12 text-chart-4',
                  }
                : slot.teaching_mode === 'HYBRID'
                  ? {
                      bar: 'bg-chart-3',
                      badge: 'border-chart-3/35 bg-chart-3/12 text-chart-3',
                    }
                  : {
                      bar: 'bg-chart-2',
                      badge: 'border-chart-2/35 bg-chart-2/12 text-chart-2',
                    };
            return (
              <div
                key={slot.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-chart-3/45"
              >
                <div className={`h-1 w-full ${modeAccent.bar}`} aria-hidden="true" />
                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {slot.learning_topic || 'Konsultasi Umum'}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {slot.mentor?.name} · {slot.mentor?.specialization}
                      </p>
                    </div>
                    <Badge variant="outline" className={`shrink-0 text-[10px] font-medium ${modeAccent.badge}`}>
                      {slot.teaching_mode || 'ONLINE'}
                    </Badge>
                  </div>

                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    <p className="flex items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-chart-2/12 text-chart-2">
                        <Calendar className="size-3.5" />
                      </span>
                      <span>{formatDateId(slot.date)}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/12 text-primary">
                        <Clock className="size-3.5" />
                      </span>
                      <span className="tabular-nums">
                        {slot.start_time} – {slot.end_time}
                      </span>
                    </p>
                    <p className="flex items-center gap-2 truncate">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-chart-4/12 text-chart-4">
                        <MapPin className="size-3.5" />
                      </span>
                      <span className="truncate">{slot.location || 'Ruang Online'}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-2 border-t border-border/60 bg-muted/25 px-4 py-3">
                  <div>
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      Rentang fee
                    </span>
                    <span className="text-sm font-bold tabular-nums text-chart-3">
                      {slot.fee_min ? formatRupiah(slot.fee_min) : 'Negosiasi'}
                      {slot.fee_max && slot.fee_max !== slot.fee_min
                        ? ` – ${formatRupiah(slot.fee_max)}`
                        : ''}
                      {slot.fee_min && (
                        <span className="ml-0.5 text-[11px] font-normal text-muted-foreground">
                          {unitLabel}
                        </span>
                      )}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => openOfferDialog(slot)}
                    className="h-8 rounded-lg bg-chart-3 px-3 text-xs text-primary-foreground hover:bg-chart-3/90"
                  >
                    Ajukan Biaya
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bid / Offer Fee Dialog */}
      <Dialog open={Boolean(selectedSlot)} onOpenChange={(o) => !o && setSelectedSlot(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ajukan Biaya untuk Slot Mentor</DialogTitle>
            <DialogDescription>
              {selectedSlot?.learning_topic} bersama {selectedSlot?.mentor?.name} ·{' '}
              {formatDateId(selectedSlot?.date)} ({selectedSlot?.start_time}–{selectedSlot?.end_time})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitOffer} className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Wallet className="size-3.5" /> Saldo Tersedia
              </span>
              <span className="font-bold tabular-nums text-chart-3">
                {formatRupiah(walletBalance)}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="offer-program">Gunakan Kuota Program</Label>
              <select
                id="offer-program"
                value={offerAccessId}
                onChange={(e) => setOfferAccessId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                required
              >
                {quotas.map((q) => (
                  <option key={q.program_access_id} value={q.program_access_id}>
                    {q.program_name} ({q.remaining_unlocked} sisa terbuka)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="offer-fee">Biaya yang Anda Ajukan (Rp)</Label>
              <Input
                id="offer-fee"
                type="number"
                min={10000}
                step={5000}
                value={offerFee}
                onChange={(e) => setOfferFee(e.target.value)}
                required
              />
              {selectedSlot?.fee_min && (
                <p className="text-[11px] text-muted-foreground">
                  Rentang harapan mentor: {formatRupiah(selectedSlot.fee_min)} –{' '}
                  {formatRupiah(selectedSlot.fee_max ?? selectedSlot.fee_min)}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="offer-note">Catatan Singkat (Opsional)</Label>
              <Textarea
                id="offer-note"
                rows={2}
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
                placeholder="Sampaikan materi spesifik yang ingin difokuskan..."
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSelectedSlot(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                Tahan Escrow &amp; Kirim ke Admin
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* =========================================================================
 * Student Booking Requests History & Escrow Status
 * ========================================================================= */
export function StudentBookingRequestsPanel({
  onCountChange,
  refreshTrigger = 0,
}: {
  onCountChange?: (pendingCount: number) => void;
  refreshTrigger?: number;
}) {
  const [items, setItems] = useState<BookingRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.workspace.bookingRequests();
      const list: BookingRequestItem[] = Array.isArray(res.data) ? res.data : [];
      setItems(list);
      onCountChange?.(
        list.filter((r) =>
          ['PENDING_ADMIN_REVIEW', 'PENDING_MENTOR_CONFIRMATION'].includes(r.status)
        ).length
      );
    } catch (err) {
      alertActions.error('Gagal memuat pengajuan jadwal', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    void loadItems();
  }, [loadItems, refreshTrigger]);

  const handleCancel = async (id: number) => {
    setCancellingId(id);
    try {
      await apiClient.workspace.cancelBookingRequest(id);
      alertActions.success('Pengajuan Dibatalkan', 'Saldo escrow Anda telah dikembalikan.');
      await loadItems();
    } catch (err) {
      alertActions.error('Gagal membatalkan', getErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2 border-b border-chart-4/25 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            <span className="size-2.5 shrink-0 rounded-sm bg-chart-4" aria-hidden="true" />
            Pengajuan Jadwal &amp; Status Escrow
          </h2>
          <p className="mt-1 pl-4.5 text-sm text-muted-foreground">
            Pantau verifikasi Admin, konfirmasi Mentor, dan status penahanan saldo escrow Anda.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-9 shrink-0 rounded-lg border-chart-4/30 text-chart-4 hover:bg-chart-4 hover:text-primary-foreground"
          onClick={() => void loadItems()}
        >
          <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-chart-4" />
          Memuat riwayat pengajuan…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 p-10 text-center text-sm text-muted-foreground">
          Belum ada pengajuan jadwal yang dibuat.
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const st = getStatusMeta(item.status);
            const canCancel = ['PENDING_ADMIN_REVIEW', 'PENDING_MENTOR_CONFIRMATION'].includes(
              item.status
            );
            return (
              <div
                key={item.id}
                className={`flex flex-col gap-3 rounded-2xl border border-l-4 border-border bg-card p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${st.stripe}`}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{item.topic}</span>
                    <Badge variant="outline" className={`text-[10px] font-medium ${st.className}`}>
                      {st.label}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] font-normal">
                      {item.source_flow === 'MENTOR_SLOT' ? 'Slot Mentor' : 'Usulan Student'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{item.program?.name}</span>
                    <span className="tabular-nums">
                      {formatDateId(item.requested_date)} · {item.start_time}–{item.end_time}
                    </span>
                    <span>{item.mentor ? item.mentor.name : 'Menunggu penetapan mentor'}</span>
                  </div>
                  {item.admin_note && (
                    <p className="rounded-lg bg-chart-2/10 px-2.5 py-1.5 text-xs text-chart-2">
                      Catatan Admin: {item.admin_note}
                    </p>
                  )}
                  {item.mentor_note && (
                    <p className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">
                      Catatan Mentor: {item.mentor_note}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3 sm:shrink-0 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <span className="block text-[11px] text-muted-foreground">
                      {item.wallet_hold?.status === 'held' ? 'Escrow ditahan' : 'Nilai biaya'}
                    </span>
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {formatRupiah(item.admin_approved_student_fee ?? item.student_offered_fee)}
                    </span>
                  </div>
                  {canCancel && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={cancellingId === item.id}
                      onClick={() => void handleCancel(item.id)}
                      className="h-8 rounded-lg border-destructive/35 text-xs text-destructive hover:bg-destructive hover:text-destructive-foreground"
                    >
                      {cancellingId === item.id ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <XCircle className="mr-1.5 size-3.5" />
                      )}
                      Batalkan
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
 * Mentor Booking Inbox (Admin-Approved Requests Waiting Mentor Decision)
 * ========================================================================= */
export function MentorBookingInboxPanel({
  onCountChange,
  onBookingChanged,
}: {
  onCountChange?: (pendingCount: number) => void;
  onBookingChanged?: () => void;
}) {
  const [items, setItems] = useState<BookingRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState<number | null>(null);
  const [noteById, setNoteById] = useState<Record<number, string>>({});

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.mentor.bookingRequests();
      const list: BookingRequestItem[] = Array.isArray(res.data) ? res.data : [];
      setItems(list);
      onCountChange?.(list.filter((r) => r.status === 'PENDING_MENTOR_CONFIRMATION').length);
    } catch (err) {
      alertActions.error('Gagal memuat pengajuan masuk', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const handleRespond = async (id: number, decision: 'approve' | 'reject') => {
    setRespondingId(id);
    try {
      await apiClient.mentor.respondBookingRequest(id, {
        decision,
        mentor_note: noteById[id] || '',
      });
      alertActions.success(
        decision === 'approve' ? 'Booking Dikonfirmasi' : 'Pengajuan Ditolak',
        decision === 'approve'
          ? 'Jadwal telah otomatis ditambahkan ke kalender Anda dan siswa.'
          : 'Saldo escrow telah dikembalikan ke siswa.'
      );
      await loadInbox();
      onBookingChanged?.();
    } catch (err) {
      alertActions.error('Gagal memproses pengajuan', getErrorMessage(err));
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2 border-b border-chart-4/25 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            <span className="size-2.5 shrink-0 rounded-sm bg-chart-4" aria-hidden="true" />
            Pengajuan Booking Masuk
          </h2>
          <p className="mt-1 pl-4.5 text-sm text-muted-foreground">
            Pengajuan yang sudah diverifikasi Admin lengkap dengan nilai honor mengajar Anda.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-9 shrink-0 rounded-lg border-chart-4/30 text-chart-4 hover:bg-chart-4 hover:text-primary-foreground"
          onClick={() => void loadInbox()}
        >
          <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-chart-4" />
          Memuat antrean konfirmasi…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 p-10 text-center text-sm text-muted-foreground">
          Belum ada pengajuan booking yang diteruskan Admin ke Anda.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const st = getStatusMeta(item.status);
            const isPending = item.status === 'PENDING_MENTOR_CONFIRMATION';
            return (
              <div
                key={item.id}
                className={`space-y-3 rounded-2xl border border-l-4 border-border bg-card p-4 ${st.stripe}`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{item.topic}</span>
                      <Badge variant="outline" className={`text-[10px] font-medium ${st.className}`}>
                        {st.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Siswa: <strong className="text-foreground">{item.student?.name}</strong> ·{' '}
                      {item.program?.name}
                    </p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {formatDateId(item.requested_date)} · {item.start_time}–{item.end_time} ·{' '}
                      {item.mode} ({item.location})
                    </p>
                    {item.admin_note && (
                      <p className="rounded-lg bg-chart-2/10 px-2.5 py-1.5 text-xs text-chart-2">
                        Catatan Admin: {item.admin_note}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 rounded-xl border border-chart-3/25 bg-chart-3/10 px-3 py-2 text-left sm:text-right">
                    <span className="block text-[11px] font-medium text-chart-3">
                      Honor Anda
                    </span>
                    <span className="text-base font-bold tabular-nums text-foreground">
                      {formatRupiah(item.mentor_fee ?? item.student_offered_fee)}
                    </span>
                  </div>
                </div>

                {isPending && (
                  <div className="flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row sm:items-center">
                    <Input
                      value={noteById[item.id] || ''}
                      onChange={(e) => setNoteById((p) => ({ ...p, [item.id]: e.target.value }))}
                      placeholder="Catatan singkat / link meeting (opsional)..."
                      className="h-9 rounded-lg text-xs"
                    />
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={respondingId === item.id}
                        onClick={() => void handleRespond(item.id, 'reject')}
                        className="h-9 flex-1 rounded-lg border-destructive/35 text-xs text-destructive hover:bg-destructive hover:text-destructive-foreground sm:flex-none"
                      >
                        Tolak
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={respondingId === item.id}
                        onClick={() => void handleRespond(item.id, 'approve')}
                        className="h-9 flex-1 gap-1.5 rounded-lg bg-chart-3 text-xs text-primary-foreground hover:bg-chart-3/90 sm:flex-none"
                      >
                        {respondingId === item.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <UserCheck className="size-3.5" />
                        )}
                        Setujui Booking
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
