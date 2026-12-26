'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Unlock,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { apiClient, apiService } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';

interface TrackerItem {
  id: number;
  term_number: number;
  title: string;
  amount: number;
  amount_paid: number;
  due_date: string;
  paid_at?: string | null;
  status: 'pending' | 'paid' | 'overdue' | 'bypassed';
  session_quota_unlock?: number;
  bypassed_by?: string | null;
  bypass_reason?: string | null;
}

interface EnrollmentItem {
  access_id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  program_id: number;
  program_title: string;
  program_price: number;
  overall_payment_status: 'FULL_PAID' | 'PARTIAL_ACTIVE' | 'OVERDUE_LOCKED' | 'REGULAR_ACCESS';
  access_status: string;
  starts_at?: string | null;
  ends_at?: string | null;
  total_sessions?: number;
  unlocked_sessions?: number;
  trackers: TrackerItem[];
}

export default function EnrollmentsView() {
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Metadata for Grant modal
  const [students, setStudents] = useState<Array<{ id: number; name: string; email: string }>>([]);
  const [programs, setPrograms] = useState<Array<{ id: number; name: string }>>([]);

  // Grant Access Modal
  const [grantOpen, setGrantOpen] = useState(false);
  const [grantForm, setGrantForm] = useState({
    user_id: '',
    program_id: '',
    ends_at: '',
    reason: 'Pemberian akses langsung melalui Enrollment Manager Admin',
  });
  const [isGranting, setIsGranting] = useState(false);

  // Lifecycle Transition Modal (Suspend / Restore / Revoke / Extend / Activate)
  const [actionModal, setActionModal] = useState<{
    item: EnrollmentItem;
    mode: 'activate' | 'suspend' | 'restore' | 'revoke' | 'extend';
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionEndsAt, setActionEndsAt] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Bypass Modal
  const [isBypassModalOpen, setIsBypassModalOpen] = useState(false);
  const [selectedTracker, setSelectedTracker] = useState<TrackerItem | null>(null);
  const [bypassReason, setBypassReason] = useState('');
  const [isSubmittingBypass, setIsSubmittingBypass] = useState(false);

  // Pay Modal
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  // Installment Session Quota Override Modal
  const [quotaModalItem, setQuotaModalItem] = useState<EnrollmentItem | null>(null);
  const [quotaDraft, setQuotaDraft] = useState<Record<number, number>>({});
  const [isSavingQuotas, setIsSavingQuotas] = useState(false);

  const openQuotaModal = (en: EnrollmentItem) => {
    const initial: Record<number, number> = {};
    en.trackers.forEach((tr) => {
      initial[tr.id] = Number(tr.session_quota_unlock ?? 0);
    });
    setQuotaDraft(initial);
    setQuotaModalItem(en);
  };

  const handleSaveQuotas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotaModalItem) return;
    setIsSavingQuotas(true);
    try {
      const payload = quotaModalItem.trackers.map((tr) => ({
        tracker_id: tr.id,
        session_quota_unlock: Math.max(0, Number(quotaDraft[tr.id] ?? 0)),
      }));
      await apiService.installments.updateQuotas(quotaModalItem.access_id, payload);
      alertActions.success('Kuota sesi diperbarui', 'Alokasi kuota pertemuan per termin telah disimpan.');
      setQuotaModalItem(null);
      await fetchEnrollments();
    } catch (err) {
      alertActions.error('Gagal menyimpan kuota', getErrorMessage(err));
    } finally {
      setIsSavingQuotas(false);
    }
  };

  const fetchEnrollments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiService.installments.getTrackers({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: search.trim() || undefined,
        per_page: 30,
      });
      if (res?.data) {
        setEnrollments(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch enrollments and installment trackers', err);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void fetchEnrollments();
  }, [fetchEnrollments]);

  const openGrantModal = async () => {
    setGrantOpen(true);
    if (students.length === 0 || programs.length === 0) {
      try {
        const [uRes, pRes] = await Promise.all([
          apiClient.admin.users.list({ per_page: 100 }),
          apiClient.admin.programs.list({ per_page: 100 }),
        ]);
        const uList = Array.isArray(uRes?.data) ? uRes.data : (uRes?.data as any)?.data ?? [];
        const pList = Array.isArray(pRes?.data) ? pRes.data : (pRes?.data as any)?.data ?? [];
        setStudents(Array.isArray(uList) ? uList : []);
        setPrograms(Array.isArray(pList) ? pList : []);
      } catch (err) {
        console.error('Failed loading grant options', err);
      }
    }
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGranting(true);
    try {
      const idempotencyKey = `adm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await apiClient.admin.programAccesses.grant({
        user_id: Number(grantForm.user_id),
        program_id: Number(grantForm.program_id),
        ends_at: grantForm.ends_at ? new Date(grantForm.ends_at).toISOString() : undefined,
        reason: grantForm.reason.trim(),
        idempotency_key: idempotencyKey,
        allow_repeat: true,
      });
      alertActions.success('Akses Diberikan', 'Enrollment program siswa berhasil ditambahkan.');
      setGrantOpen(false);
      await fetchEnrollments();
    } catch (err) {
      alertActions.error('Gagal Memberikan Akses', getErrorMessage(err, 'Gagal memberikan akses program.'));
    } finally {
      setIsGranting(false);
    }
  };

  const handleLifecycleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    setIsSubmittingAction(true);
    const { item, mode } = actionModal;
    try {
      if (mode === 'extend') {
        await apiClient.admin.programAccesses.extend(item.access_id, new Date(actionEndsAt).toISOString(), actionReason);
      } else {
        await apiClient.admin.programAccesses[mode](item.access_id, actionReason);
      }
      alertActions.success('Status Akses Diperbarui', `Aksi ${mode} pada enrollment #${item.access_id} berhasil.`);
      setActionModal(null);
      await fetchEnrollments();
    } catch (err) {
      alertActions.error('Gagal Memperbarui Akses', getErrorMessage(err, 'Gagal menjalankan aksi enrollment.'));
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleBypassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTracker) return;
    setIsSubmittingBypass(true);
    try {
      await apiService.installments.bypass(selectedTracker.id, {
        reason: bypassReason,
      });
      setIsBypassModalOpen(false);
      setBypassReason('');
      await fetchEnrollments();
      alertActions.success('Bypass Berhasil', 'Dispensasi manual berhasil diberikan. Modul kurikulum siswa telah dibuka.');
    } catch (err: any) {
      alertActions.error('Gagal Bypass', getErrorMessage(err, 'Gagal memberikan dispensasi manual'));
    } finally {
      setIsSubmittingBypass(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTracker) return;
    setIsSubmittingPay(true);
    try {
      await apiService.installments.markPaid(selectedTracker.id, {
        amount_paid: payAmount,
      });
      setIsPayModalOpen(false);
      await fetchEnrollments();
      alertActions.success('Pembayaran Dicatat', 'Pembayaran cicilan berhasil dicatat.');
    } catch (err: any) {
      alertActions.error('Gagal Mencatat', getErrorMessage(err, 'Gagal mencatat pembayaran'));
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const getAccessStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 text-[10px]">
            ACTIVE
          </Badge>
        );
      case 'SUSPENDED':
        return (
          <Badge className="bg-[#FDF4EC] text-[#8E5B32] border-[#EED9C4] dark:bg-amber-950/50 dark:text-amber-300 text-[10px]">
            SUSPENDED
          </Badge>
        );
      case 'REVOKED':
        return (
          <Badge className="bg-[#FDF0F0] text-[#9A3A3A] border-[#F0D3D3] dark:bg-rose-950/50 dark:text-rose-300 text-[10px]">
            REVOKED
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[10px]">
            {status}
          </Badge>
        );
    }
  };

  const getOverallStatusBadge = (status: string) => {
    switch (status) {
      case 'FULL_PAID':
        return (
          <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 text-[10px]">
            <CheckCircle2 className="size-3 mr-1" /> LUNAS PENUH
          </Badge>
        );
      case 'PARTIAL_ACTIVE':
        return (
          <Badge className="bg-[#EDF2FA] text-[#2F4F7A] border-[#D0DEF2] dark:bg-sky-950/50 dark:text-sky-300 text-[10px]">
            <Clock className="size-3 mr-1" /> CICILAN AKTIF
          </Badge>
        );
      case 'OVERDUE_LOCKED':
        return (
          <Badge className="bg-[#FDF0F0] text-[#9A3A3A] border-[#F0D3D3] dark:bg-rose-950/50 dark:text-rose-300 text-[10px]">
            <Lock className="size-3 mr-1" /> JATUH TEMPO
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[10px]">
            REGULER
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl border border-border bg-muted text-foreground">
            <CreditCard className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
              Enrollment &amp; Access Manager
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Pemberian akses manual, siklus aktif/suspend/revoke/extend, serta pelacak cicilan &amp; dispensasi drip lock.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void fetchEnrollments()} disabled={isLoading} className="min-h-10 text-xs">
            <RefreshCw className={`size-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button onClick={() => void openGrantModal()} className="min-h-10 text-xs">
            <Plus className="size-3.5 mr-1.5" /> Berikan Akses (Grant)
          </Button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari berdasarkan nama siswa atau email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 min-h-10 text-sm bg-background border-input"
          />
        </div>

        <select
          value={statusFilter}
          aria-label="Filter status cicilan"
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-10 px-3 rounded-lg text-sm bg-background border border-input text-foreground w-full sm:w-auto min-w-[180px]"
        >
          <option value="all">Semua Status Cicilan</option>
          <option value="paid">Lunas (Paid)</option>
          <option value="pending">Tertunda (Pending)</option>
          <option value="overdue">Jatuh Tempo (Overdue)</option>
          <option value="bypassed">Dispensasi (Bypassed)</option>
        </select>
      </div>

      {/* Enrollments Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted text-muted-foreground uppercase text-[10px] tracking-wider border-b border-border font-semibold">
              <tr>
                <th className="px-4 py-3.5">Siswa Peserta</th>
                <th className="px-4 py-3.5">Program Belajar</th>
                <th className="px-4 py-3.5">Status Akses</th>
                <th className="px-4 py-3.5">Pembayaran</th>
                <th className="px-4 py-3.5">Termin Cicilan</th>
                <th className="px-4 py-3.5 text-right">Kontrol Akses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    Memuat data enrollment siswa...
                  </td>
                </tr>
              ) : enrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    Tidak ada data pendaftaran siswa yang sesuai kriteria.
                  </td>
                </tr>
              ) : (
                enrollments.map((en) => (
                  <tr key={en.access_id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-foreground">{en.user_name}</div>
                      <div className="text-[11px] text-muted-foreground">{en.user_email}</div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-foreground">{en.program_title}</div>
                      <div className="text-[11px] text-muted-foreground font-mono">
                        Rp {en.program_price.toLocaleString('id-ID')}
                      </div>
                      {en.ends_at && (
                        <div className="text-[10px] text-muted-foreground">
                          s.d. {new Date(en.ends_at).toLocaleDateString('id-ID')}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {getAccessStatusBadge(en.access_status)}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {getOverallStatusBadge(en.overall_payment_status)}
                    </td>

                    <td className="px-4 py-3.5 min-w-[240px]">
                      {en.trackers.length === 0 ? (
                        <span className="text-[11px] text-muted-foreground italic">Akses Penuh / Langsung</span>
                      ) : (
                        <div className="space-y-1.5">
                          {en.trackers.map((tr) => (
                            <div
                              key={tr.id}
                              className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-muted border border-border text-[11px]"
                            >
                              <div className="flex items-center gap-1.5">
                                {tr.status === 'paid' ? (
                                  <CheckCircle2 className="size-3.5 text-[#346538] shrink-0" />
                                ) : tr.status === 'bypassed' ? (
                                  <Unlock className="size-3.5 text-[#2F4F7A] shrink-0" />
                                ) : tr.status === 'overdue' ? (
                                  <Lock className="size-3.5 text-[#9A3A3A] shrink-0" />
                                ) : (
                                  <Clock className="size-3.5 text-[#8E5B32] shrink-0" />
                                )}
                                <span className="font-medium text-foreground">{tr.title}</span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  Rp {tr.amount.toLocaleString('id-ID')}
                                </span>
                                {tr.status !== 'paid' && tr.status !== 'bypassed' && (
                                  <div className="flex items-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedTracker(tr);
                                        setPayAmount(tr.amount);
                                        setIsPayModalOpen(true);
                                      }}
                                      className="h-6 px-2 text-[10px] font-medium"
                                    >
                                      Bayar
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedTracker(tr);
                                        setBypassReason('Dispensasi khusus dari Administrator Cabang');
                                        setIsBypassModalOpen(true);
                                      }}
                                      className="h-6 px-2 text-[10px] font-medium"
                                    >
                                      Bypass
                                    </Button>
                                  </div>
                                )}
                                {typeof tr.session_quota_unlock === 'number' && (
                                  <Badge variant="outline" className="text-[10px] font-normal tabular-nums ml-1">
                                    {tr.session_quota_unlock} sesi
                                  </Badge>
                                )}
                              </div>
                            </div>
                          ))}
                          {en.trackers.length > 0 && (en.total_sessions ?? 0) > 0 && (
                            <div className="flex items-center justify-between pt-1 text-[10px] text-muted-foreground">
                              <span className="tabular-nums">
                                Terbuka: <strong className="text-foreground">{en.unlocked_sessions ?? 0}</strong> / {en.total_sessions} sesi
                              </span>
                              <button
                                type="button"
                                onClick={() => openQuotaModal(en)}
                                className="font-medium text-primary hover:underline"
                              >
                                Atur Kuota
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {en.access_status === 'WAITING' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setActionReason('Aktivasi manual dari Enrollment Manager');
                              setActionModal({ item: en, mode: 'activate' });
                            }}
                            className="h-7 px-2 text-[11px]"
                          >
                            <PlayCircle className="size-3 mr-1" /> Activate
                          </Button>
                        )}
                        {en.access_status === 'ACTIVE' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setActionReason('Penangguhan akses sementara oleh Admin');
                              setActionModal({ item: en, mode: 'suspend' });
                            }}
                            className="h-7 px-2 text-[11px]"
                          >
                            <PauseCircle className="size-3 mr-1" /> Suspend
                          </Button>
                        )}
                        {en.access_status === 'SUSPENDED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setActionReason('Pemulihan akses oleh Admin');
                              setActionModal({ item: en, mode: 'restore' });
                            }}
                            className="h-7 px-2 text-[11px]"
                          >
                            <PlayCircle className="size-3 mr-1" /> Restore
                          </Button>
                        )}
                        {en.access_status !== 'REVOKED' && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setActionEndsAt(en.ends_at ? en.ends_at.slice(0, 10) : '');
                                setActionReason('Perpanjangan masa aktif program');
                                setActionModal({ item: en, mode: 'extend' });
                              }}
                              className="h-7 px-2 text-[11px]"
                            >
                              <CalendarPlus className="size-3 mr-1" /> Extend
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setActionReason('Pencabutan akses permanen oleh Admin');
                                setActionModal({ item: en, mode: 'revoke' });
                              }}
                              className="h-7 px-2 text-[11px] text-destructive"
                            >
                              <XCircle className="size-3 mr-1" /> Revoke
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Grant Program Access */}
      <Dialog open={grantOpen} onOpenChange={setGrantOpen}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Berikan Akses Program (Manual Grant)</DialogTitle>
            <DialogDescription>
              Tetapkan akses program langsung kepada siswa tanpa checkout (idempotent &amp; tercatat di audit event).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleGrantSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Siswa *</Label>
              <select
                required
                value={grantForm.user_id}
                onChange={(e) => setGrantForm((p) => ({ ...p, user_id: e.target.value }))}
                className="w-full min-h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">-- Pilih Siswa --</option>
                {students.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Program *</Label>
              <select
                required
                value={grantForm.program_id}
                onChange={(e) => setGrantForm((p) => ({ ...p, program_id: e.target.value }))}
                className="w-full min-h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">-- Pilih Program --</option>
                {programs.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Batas Berakhir (Opsional)</Label>
              <Input
                type="date"
                value={grantForm.ends_at}
                onChange={(e) => setGrantForm((p) => ({ ...p, ends_at: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Alasan Pemberian Akses *</Label>
              <Input
                required
                minLength={5}
                value={grantForm.reason}
                onChange={(e) => setGrantForm((p) => ({ ...p, reason: e.target.value }))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGrantOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isGranting}>
                {isGranting ? 'Memproses...' : 'Berikan Akses'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Access Lifecycle Transition */}
      <Dialog open={!!actionModal} onOpenChange={(open) => !open && setActionModal(null)}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold capitalize">
              {actionModal?.mode} Program Access &mdash; {actionModal?.item.user_name}
            </DialogTitle>
            <DialogDescription>
              Program: {actionModal?.item.program_title}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleLifecycleSubmit} className="space-y-4 pt-2">
            {actionModal?.mode === 'extend' && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Tanggal Berakhir Baru *</Label>
                <Input
                  type="date"
                  required
                  value={actionEndsAt}
                  onChange={(e) => setActionEndsAt(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Alasan Perubahan Status *</Label>
              <Input
                required
                minLength={5}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setActionModal(null)}>
                Batal
              </Button>
              <Button
                type="submit"
                variant={actionModal?.mode === 'revoke' ? 'destructive' : 'default'}
                disabled={isSubmittingAction}
              >
                {isSubmittingAction ? 'Memproses...' : 'Konfirmasi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Manual Bypass */}
      <Dialog open={isBypassModalOpen} onOpenChange={setIsBypassModalOpen}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <Unlock className="size-4" /> Dispensasi Manual (Manual Bypass)
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleBypassSubmit} className="space-y-4 pt-2">
            <div className="p-3 rounded-xl bg-muted border border-border text-xs space-y-1">
              <div className="font-semibold text-foreground">Konsekuensi Tindakan Bypass:</div>
              <p className="text-muted-foreground text-[11px]">
                Modul silabus yang terkunci akan otomatis dibuka untuk siswa tanpa menunggu konfirmasi transfer bank. Tindakan ini dicatat ke dalam audit trail.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-foreground">Alasan Pemberian Dispensasi</Label>
              <Input
                value={bypassReason}
                onChange={(e) => setBypassReason(e.target.value)}
                placeholder="Tuliskan catatan persetujuan kepala cabang..."
                className="min-h-10 text-sm bg-background border-input"
                required
              />
            </div>

            <DialogFooter className="pt-2 flex-col-reverse sm:flex-row gap-2">
              <Button type="button" variant="outline" onClick={() => setIsBypassModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmittingBypass}>
                {isSubmittingBypass ? 'Memproses...' : 'Buka Akses Siswa'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Mark Paid */}
      <Dialog open={isPayModalOpen} onOpenChange={setIsPayModalOpen}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <CheckCircle2 className="size-4 text-[#346538]" /> Catat Pelunasan Termin
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handlePaySubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-foreground">Nominal yang Dibayarkan (Rp)</Label>
              <Input
                type="number"
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                className="min-h-10 text-sm font-mono bg-background border-input"
                required
              />
            </div>

            <DialogFooter className="pt-2 flex-col-reverse sm:flex-row gap-2">
              <Button type="button" variant="outline" onClick={() => setIsPayModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmittingPay}>
                {isSubmittingPay ? 'Menyimpan...' : 'Simpan Pembayaran'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Installment Session Quota Override Dialog */}
      <Dialog open={Boolean(quotaModalItem)} onOpenChange={(o) => !o && setQuotaModalItem(null)}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              Atur Kuota Pertemuan per Termin
            </DialogTitle>
            <DialogDescription className="text-xs">
              {quotaModalItem?.user_name} — {quotaModalItem?.program_title} (Total{' '}
              {quotaModalItem?.total_sessions ?? 0} sesi). Contoh: Termin 1 = 5 sesi, Termin 2 = 7 sesi.
            </DialogDescription>
          </DialogHeader>

          {quotaModalItem && (
            <form onSubmit={handleSaveQuotas} className="space-y-3 pt-1">
              {quotaModalItem.trackers.map((tr) => (
                <div
                  key={tr.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{tr.title}</p>
                    <p className="text-[10px] text-muted-foreground uppercase">{tr.status}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Input
                      type="number"
                      min={0}
                      max={quotaModalItem.total_sessions || 200}
                      value={quotaDraft[tr.id] ?? 0}
                      onChange={(e) =>
                        setQuotaDraft((prev) => ({
                          ...prev,
                          [tr.id]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="h-8 w-20 text-right font-mono text-xs"
                    />
                    <span className="text-xs text-muted-foreground">sesi</span>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs">
                <span className="text-muted-foreground">Total Alokasi Termin</span>
                <span className="font-bold tabular-nums">
                  {quotaModalItem.trackers.reduce(
                    (sum, tr) => sum + Number(quotaDraft[tr.id] ?? 0),
                    0
                  )}{' '}
                  / {quotaModalItem.total_sessions ?? 0} sesi
                </span>
              </div>

              <DialogFooter className="pt-2 flex-col-reverse sm:flex-row gap-2">
                <Button type="button" variant="outline" onClick={() => setQuotaModalItem(null)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isSavingQuotas}>
                  {isSavingQuotas ? 'Menyimpan...' : 'Simpan Kuota'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
