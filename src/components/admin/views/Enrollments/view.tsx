'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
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
import { PaginationControls } from '@/components/ui/pagination-controls';
import { apiClient, apiService } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';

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
  const [accessFilter, setAccessFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const perPage = 10;

  // Metadata for Grant modal
  const [students, setStudents] = useState<Array<{ id: number; name: string; email: string }>>([]);
  const [programs, setPrograms] = useState<Array<{ id: number; name: string }>>([]);

  // Grant Access Modal
  const [grantOpen, setGrantOpen] = useState(false);
  const [grantForm, setGrantForm] = useState({
    user_id: '',
    program_id: '',
    ends_at: '',
    reason: 'Pemberian akses manual oleh Administrator',
  });
  const [isGranting, setIsGranting] = useState(false);

  // Lifecycle Transition Modal
  const [actionModal, setActionModal] = useState<{
    item: EnrollmentItem;
    mode: 'activate' | 'suspend' | 'restore' | 'extend' | 'revoke';
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionEndsAt, setActionEndsAt] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Bypass Modal
  const [selectedTracker, setSelectedTracker] = useState<TrackerItem | null>(null);
  const [isBypassModalOpen, setIsBypassModalOpen] = useState(false);
  const [bypassReason, setBypassReason] = useState('');
  const [isSubmittingBypass, setIsSubmittingBypass] = useState(false);

  // Mark Paid Modal
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  // Quota Override Modal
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
        per_page: 50,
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

  const summary = useMemo(() => {
    return {
      total: enrollments.length,
      active: enrollments.filter((e) => e.access_status === 'ACTIVE').length,
      waiting: enrollments.filter((e) => e.access_status === 'WAITING').length,
      suspended: enrollments.filter((e) => e.access_status === 'SUSPENDED').length,
      overdue: enrollments.filter((e) => e.overall_payment_status === 'OVERDUE_LOCKED').length,
    };
  }, [enrollments]);

  const displayed = useMemo(() => {
    if (accessFilter === 'ALL') return enrollments;
    if (accessFilter === 'OVERDUE') {
      return enrollments.filter((e) => e.overall_payment_status === 'OVERDUE_LOCKED');
    }
    return enrollments.filter((e) => e.access_status === accessFilter);
  }, [enrollments, accessFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, accessFilter]);

  const paginated = useMemo(
    () => displayed.slice((page - 1) * perPage, page * perPage),
    [displayed, page]
  );

  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (accessFilter !== 'ALL' ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setAccessFilter('ALL');
    setPage(1);
  };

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
          <Badge className="bg-chart-3/15 text-chart-3 border-chart-3/30 text-[10px]">
            ACTIVE
          </Badge>
        );
      case 'WAITING':
        return (
          <Badge className="bg-chart-2/15 text-chart-2 border-chart-2/30 text-[10px]">
            WAITING
          </Badge>
        );
      case 'SUSPENDED':
        return (
          <Badge className="bg-chart-4/15 text-chart-4 border-chart-4/30 text-[10px]">
            SUSPENDED
          </Badge>
        );
      case 'REVOKED':
        return (
          <Badge className="bg-chart-5/15 text-chart-5 border-chart-5/30 text-[10px]">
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
          <Badge className="bg-chart-3/15 text-chart-3 border-chart-3/30 text-[10px]">
            <CheckCircle2 className="size-3 mr-1" /> LUNAS PENUH
          </Badge>
        );
      case 'PARTIAL_ACTIVE':
        return (
          <Badge className="bg-chart-2/15 text-chart-2 border-chart-2/30 text-[10px]">
            <Clock className="size-3 mr-1" /> CICILAN AKTIF
          </Badge>
        );
      case 'OVERDUE_LOCKED':
        return (
          <Badge className="bg-chart-5/15 text-chart-5 border-chart-5/30 text-[10px]">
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

  const renderLifecycleActions = (en: EnrollmentItem) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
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
  );

  const renderTrackers = (en: EnrollmentItem) => {
    if (en.trackers.length === 0) {
      return <span className="text-[11px] text-muted-foreground italic">Akses Penuh / Langsung</span>;
    }
    return (
      <div className="space-y-1.5">
        {en.trackers.map((tr) => (
          <div
            key={tr.id}
            className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-muted/50 border border-border text-[11px]"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {tr.status === 'paid' ? (
                <CheckCircle2 className="size-3.5 text-chart-3 shrink-0" />
              ) : tr.status === 'bypassed' ? (
                <Unlock className="size-3.5 text-chart-2 shrink-0" />
              ) : tr.status === 'overdue' ? (
                <Lock className="size-3.5 text-chart-5 shrink-0" />
              ) : (
                <Clock className="size-3.5 text-chart-4 shrink-0" />
              )}
              <span className="font-medium text-foreground truncate">{tr.title}</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                Rp {tr.amount.toLocaleString('id-ID')}
              </span>
              {tr.status !== 'paid' && tr.status !== 'bypassed' && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedTracker(tr);
                      setPayAmount(tr.amount);
                      setIsPayModalOpen(true);
                    }}
                    className="h-6 px-1.5 text-[10px] font-medium"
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
                    className="h-6 px-1.5 text-[10px] font-medium"
                  >
                    Bypass
                  </Button>
                </>
              )}
              {typeof tr.session_quota_unlock === 'number' && (
                <Badge variant="outline" className="text-[10px] font-normal tabular-nums py-0 px-1.5">
                  {tr.session_quota_unlock} sesi
                </Badge>
              )}
            </div>
          </div>
        ))}
        {(en.total_sessions ?? 0) > 0 && (
          <div className="flex items-center justify-between pt-1 text-[10px] text-muted-foreground">
            <span className="tabular-nums">
              Terbuka: <strong className="text-foreground">{en.unlocked_sessions ?? 0}</strong> / {en.total_sessions} sesi
            </span>
            <button
              type="button"
              onClick={() => openQuotaModal(en)}
              className="font-medium text-chart-4 hover:underline"
            >
              Atur Kuota
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-chart-4">
            Workspace · ProgramAccess &amp; Installment
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Enrollment &amp; Access Manager
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pemberian akses manual (idempotent), siklus hidup entitlement, serta pelacak cicilan &amp; dispensasi drip lock.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => void fetchEnrollments()} disabled={isLoading}>
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button onClick={() => void openGrantModal()} className="bg-chart-4 text-white hover:bg-chart-4/90">
            <Plus className="size-4 mr-1.5" /> Berikan Akses
          </Button>
        </div>
      </div>

      {/* Clickable Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setAccessFilter('ALL')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            accessFilter === 'ALL' ? 'border-chart-4/60 bg-chart-4/5' : 'border-border hover:border-chart-4/40'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Total Akses</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{summary.total}</p>
        </button>
        <button
          type="button"
          onClick={() => setAccessFilter('ACTIVE')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            accessFilter === 'ACTIVE' ? 'border-chart-3/60 bg-chart-3/5' : 'border-chart-3/30 hover:border-chart-3/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-3">Active</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{summary.active}</p>
        </button>
        <button
          type="button"
          onClick={() => setAccessFilter('WAITING')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            accessFilter === 'WAITING' ? 'border-chart-2/60 bg-chart-2/5' : 'border-chart-2/30 hover:border-chart-2/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-2">Waiting</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-2">{summary.waiting}</p>
        </button>
        <button
          type="button"
          onClick={() => setAccessFilter('SUSPENDED')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            accessFilter === 'SUSPENDED' ? 'border-chart-4/60 bg-chart-4/5' : 'border-chart-4/30 hover:border-chart-4/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-4">Suspended</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">{summary.suspended}</p>
        </button>
        <button
          type="button"
          onClick={() => setAccessFilter('OVERDUE')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            accessFilter === 'OVERDUE' ? 'border-chart-5/60 bg-chart-5/5' : 'border-chart-5/30 hover:border-chart-5/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-5">Jatuh Tempo</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-5">{summary.overdue}</p>
        </button>
      </div>

      {/* Content */}
      {viewMode === 'list' ? (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/50 text-muted-foreground uppercase text-[11px] tracking-wider border-b border-border">
                <tr>
                  <th className="px-4 py-3">Siswa Peserta</th>
                  <th className="px-4 py-3">Program Belajar</th>
                  <th className="px-4 py-3">Status Akses</th>
                  <th className="px-4 py-3">Pembayaran</th>
                  <th className="px-4 py-3">Termin Cicilan</th>
                  <th className="px-4 py-3 text-right">Kontrol Akses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-muted-foreground">
                      Memuat data enrollment siswa...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-muted-foreground">
                      Tidak ada data pendaftaran siswa yang sesuai kriteria.
                    </td>
                  </tr>
                ) : (
                  paginated.map((en) => (
                    <tr key={en.access_id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-foreground">{en.user_name}</div>
                        <div className="text-[11px] text-muted-foreground">{en.user_email}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-foreground">{en.program_title}</div>
                        <div className="text-[11px] text-muted-foreground font-mono tabular-nums">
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
                      <td className="px-4 py-3.5 min-w-[260px]">{renderTrackers(en)}</td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {renderLifecycleActions(en)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border p-4">
            <PaginationControls
              currentPage={page}
              lastPage={Math.max(1, Math.ceil(displayed.length / perPage))}
              total={displayed.length}
              from={displayed.length ? (page - 1) * perPage + 1 : 0}
              to={Math.min(page * perPage, displayed.length)}
              onPageChange={setPage}
              itemLabel="enrollment"
              isLoading={isLoading}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {isLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="h-44 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
              Tidak ada data pendaftaran siswa yang sesuai kriteria.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {paginated.map((en) => (
                <div
                  key={en.access_id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-foreground">{en.user_name}</div>
                      <div className="text-[11px] text-muted-foreground">{en.user_email}</div>
                      <div className="mt-1.5 text-xs font-medium text-foreground">{en.program_title}</div>
                      <div className="text-[11px] text-muted-foreground font-mono tabular-nums">
                        Rp {en.program_price.toLocaleString('id-ID')}
                        {en.ends_at ? ` · s.d. ${new Date(en.ends_at).toLocaleDateString('id-ID')}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {getAccessStatusBadge(en.access_status)}
                      {getOverallStatusBadge(en.overall_payment_status)}
                    </div>
                  </div>
                  <div className="border-t border-border pt-3">{renderTrackers(en)}</div>
                  <div className="border-t border-border pt-3">{renderLifecycleActions(en)}</div>
                </div>
              ))}
            </div>
          )}
          <div className="rounded-xl border border-border bg-card p-4">
            <PaginationControls
              currentPage={page}
              lastPage={Math.max(1, Math.ceil(displayed.length / perPage))}
              total={displayed.length}
              from={displayed.length ? (page - 1) * perPage + 1 : 0}
              to={Math.min(page * perPage, displayed.length)}
              onPageChange={setPage}
              itemLabel="enrollment"
              isLoading={isLoading}
            />
          </div>
        </div>
      )}

      {/* Floating Control Panel */}
      <ComponentFloatingPanel
        accent="chart-4"
        title="Cari & Filter Enrollment"
        activeFilterCount={activeFilterCount}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => void fetchEnrollments()}
        onReset={resetFilters}
        onPrimaryAction={() => void openGrantModal()}
        primaryLabel="Berikan Akses"
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Cari Siswa</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama siswa atau email..."
                className="h-9 pl-8 text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Status Akses</Label>
            <select
              value={accessFilter}
              onChange={(e) => setAccessFilter(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="ALL">Semua Status Akses</option>
              <option value="ACTIVE">Active</option>
              <option value="WAITING">Waiting</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REVOKED">Revoked</option>
              <option value="OVERDUE">Jatuh Tempo (Overdue)</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Status Cicilan</Label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">Semua Status Cicilan</option>
              <option value="paid">Lunas (Paid)</option>
              <option value="pending">Tertunda (Pending)</option>
              <option value="overdue">Jatuh Tempo (Overdue)</option>
              <option value="bypassed">Dispensasi (Bypassed)</option>
            </select>
          </div>
        </div>
      </ComponentFloatingPanel>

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
              <Button type="submit" disabled={isGranting} className="bg-chart-4 text-white hover:bg-chart-4/90">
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
            <DialogDescription>Program: {actionModal?.item.program_title}</DialogDescription>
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
              <Unlock className="size-4 text-chart-2" /> Dispensasi Manual (Manual Bypass)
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
              <CheckCircle2 className="size-4 text-chart-3" /> Catat Pelunasan Termin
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
              <Button type="submit" disabled={isSubmittingPay} className="bg-chart-3 text-white hover:bg-chart-3/90">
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
