'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Ban,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { apiClient, apiService } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';

interface CertRecord {
  id: number;
  program_access_id: number;
  certificate_number: string;
  approval_status: 'pending' | 'approved' | 'revoked';
  issued_at: string;
  approved_at?: string | null;
  revoked_at?: string | null;
  revoked_reason?: string | null;
  snapshot?: {
    user_name?: string;
    program_name?: string;
    batch_name?: string;
    cbt_score?: number;
    attendance_rate?: number;
  };
  program_access?: {
    user?: { id: number; name: string; email: string } | null;
    program?: { id: number; name: string } | null;
    batch?: { id: number; name: string } | null;
  } | null;
  template?: { id: number; name: string; serial_prefix: string } | null;
}

export default function MonitorCertificateValidationView() {
  const [summary, setSummary] = useState({ total: 0, pending: 0, approved: 0, revoked: 0 });
  const [items, setItems] = useState<CertRecord[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  // Manual Issue Modal
  const [issueOpen, setIssueOpen] = useState(false);
  const [enrollments, setEnrollments] = useState<Array<{ access_id: number; user_name: string; program_title: string }>>([]);
  const [issueForm, setIssueForm] = useState({ program_access_id: '', notes: '' });

  // Revoke Modal
  const [revokeTarget, setRevokeTarget] = useState<CertRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.admin.certificates.list({
        approval_status: statusFilter !== 'all' ? statusFilter : undefined,
        search: search.trim() || undefined,
        page,
        per_page: 20,
      });
      if (res?.data) {
        setSummary(res.data.summary ?? { total: 0, pending: 0, approved: 0, revoked: 0 });
        setItems(res.data.items ?? []);
        if (res.data.meta) setMeta(res.data.meta);
      }
    } catch (err) {
      console.error('Failed to load certificate validation queue:', err);
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const openIssueModal = async () => {
    setIssueOpen(true);
    try {
      const res = await apiService.installments.getTrackers({ per_page: 50 });
      setEnrollments(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.error('Failed loading enrollments for manual issue:', err);
    }
  };

  const handleIssueManual = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.admin.certificates.issueManual({
        program_access_id: Number(issueForm.program_access_id),
        notes: issueForm.notes.trim() || undefined,
      });
      alertActions.success('Sertifikat Terbit', 'Sertifikat manual berhasil diterbitkan.');
      setIssueOpen(false);
      setIssueForm({ program_access_id: '', notes: '' });
      await loadQueue();
    } catch (err) {
      alertActions.error('Gagal Menerbitkan', getErrorMessage(err, 'Gagal menerbitkan sertifikat manual.'));
    }
  };

  const handleApprove = async (cert: CertRecord) => {
    try {
      await apiClient.admin.certificates.approve(cert.id);
      alertActions.success('Sertifikat Disetujui', `${cert.certificate_number} telah sah & siap diunduh siswa.`);
      await loadQueue();
    } catch (err) {
      alertActions.error('Gagal Menyetujui', getErrorMessage(err, 'Gagal menyetujui sertifikat.'));
    }
  };

  const handleRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget) return;
    try {
      await apiClient.admin.certificates.revoke(revokeTarget.id, revokeReason);
      alertActions.success('Sertifikat Dicabut', `${revokeTarget.certificate_number} berstatus revoked.`);
      setRevokeTarget(null);
      setRevokeReason('');
      await loadQueue();
    } catch (err) {
      alertActions.error('Gagal Mencabut', getErrorMessage(err, 'Gagal mencabut sertifikat.'));
    }
  };

  const handleRestore = async (cert: CertRecord) => {
    try {
      await apiClient.admin.certificates.restore(cert.id);
      alertActions.success('Sertifikat Dipulihkan', `${cert.certificate_number} kembali aktif.`);
      await loadQueue();
    } catch (err) {
      alertActions.error('Gagal Memulihkan', getErrorMessage(err, 'Gagal memulihkan sertifikat.'));
    }
  };

  const renderStatusBadge = (cert: CertRecord) => {
    if (cert.revoked_at) {
      return (
        <Badge className="bg-[#FDF0F0] text-[#9A3A3A] border-[#F0D3D3] dark:bg-rose-950/50 dark:text-rose-300">
          Revoked
        </Badge>
      );
    }
    if (cert.approval_status === 'pending') {
      return (
        <Badge className="bg-[#FDF4EC] text-[#8E5B32] border-[#EED9C4] dark:bg-amber-950/50 dark:text-amber-300">
          Pending Approval
        </Badge>
      );
    }
    return (
      <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300">
        Approved &amp; Valid
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Certificate Validation Queue
          </h2>
          <p className="text-sm text-muted-foreground">
            Verifikasi manual penerbitan sertifikat kelulusan siswa, penerbitan langsung, serta pencabutan (revoke) bila ditemukan pelanggaran.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void loadQueue()} disabled={isLoading} className="min-h-10">
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button onClick={() => void openIssueModal()} className="min-h-10">
            <Plus className="size-4 mr-1.5" /> Terbitkan Manual
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Sertifikat</span>
            <Award className="size-4" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{summary.total}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Menunggu Persetujuan</span>
            <Clock className="size-4 text-[#8E5B32]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{summary.pending}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Disetujui (Valid)</span>
            <CheckCircle2 className="size-4 text-[#346538]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{summary.approved}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Dicabut (Revoked)</span>
            <Ban className="size-4 text-[#9A3A3A]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{summary.revoked}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Cari no. seri, nama, atau email siswa..."
            className="pl-9 min-h-10 bg-background"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="min-h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
        >
          <option value="all">Semua Status</option>
          <option value="pending">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>

      {/* Queue Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">No. Seri &amp; Verifikasi</th>
                <th className="px-4 py-3 font-medium">Siswa</th>
                <th className="px-4 py-3 font-medium">Program</th>
                <th className="px-4 py-3 font-medium">Nilai CBT / Presensi</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    Memuat antrean validasi sertifikat...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    Belum ada antrean sertifikat yang cocok.
                  </td>
                </tr>
              ) : (
                items.map((cert) => (
                  <tr key={cert.id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-foreground">{cert.certificate_number}</div>
                      <a
                        href={`/certificates/verify/${encodeURIComponent(cert.certificate_number)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2"
                      >
                        Verifikasi Publik <ExternalLink className="size-3" />
                      </a>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        {cert.program_access?.user?.name || cert.snapshot?.user_name || '-'}
                      </div>
                      <div className="text-xs text-muted-foreground">{cert.program_access?.user?.email || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground">
                      <div>{cert.program_access?.program?.name || cert.snapshot?.program_name || '-'}</div>
                      <div className="text-muted-foreground">{cert.template?.name || 'Default Template'}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-foreground">
                      CBT: {cert.snapshot?.cbt_score ?? '-'} | Presensi: {cert.snapshot?.attendance_rate ?? '-'}%
                    </td>
                    <td className="px-4 py-3">
                      {renderStatusBadge(cert)}
                      {cert.revoked_reason && (
                        <p className="mt-1 text-[11px] text-muted-foreground line-clamp-1">{cert.revoked_reason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {!cert.revoked_at && cert.approval_status === 'pending' && (
                          <Button size="sm" onClick={() => void handleApprove(cert)} className="h-8 text-xs">
                            <CheckCircle2 className="size-3.5 mr-1" /> Setujui
                          </Button>
                        )}
                        {!cert.revoked_at ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRevokeTarget(cert);
                              setRevokeReason('');
                            }}
                            className="h-8 text-xs text-destructive"
                          >
                            <Ban className="size-3.5 mr-1" /> Revoke
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleRestore(cert)}
                            className="h-8 text-xs"
                          >
                            <RotateCcw className="size-3.5 mr-1" /> Restore
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-border p-4">
          <PaginationControls
            currentPage={meta.current_page}
            lastPage={meta.last_page}
            total={meta.total}
            from={meta.total > 0 ? (meta.current_page - 1) * meta.per_page + 1 : 0}
            to={Math.min(meta.current_page * meta.per_page, meta.total)}
            onPageChange={setPage}
            itemLabel="certificates"
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* Issue Manual Modal */}
      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleIssueManual}>
            <DialogHeader>
              <DialogTitle>Terbitkan Sertifikat Manual</DialogTitle>
              <DialogDescription>
                Pilih enrollment siswa yang ingin diterbitkan sertifikatnya langsung berstatus Approved.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Enrollment Siswa *</Label>
                <select
                  required
                  value={issueForm.program_access_id}
                  onChange={(e) => setIssueForm((p) => ({ ...p, program_access_id: e.target.value }))}
                  className="w-full min-h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">-- Pilih Siswa &amp; Program --</option>
                  {enrollments.map((en) => (
                    <option key={en.access_id} value={en.access_id}>
                      {en.user_name} &mdash; {en.program_title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Catatan Penerbitan (Opsional)</Label>
                <Input
                  value={issueForm.notes}
                  onChange={(e) => setIssueForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Contoh: Lulus ujian susulan offline"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIssueOpen(false)}>
                Batal
              </Button>
              <Button type="submit">Terbitkan Sertifikat</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Revoke Modal */}
      <Dialog open={!!revokeTarget} onOpenChange={(open) => !open && setRevokeTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleRevoke}>
            <DialogHeader>
              <DialogTitle>Cabut Sertifikat (Revoke)</DialogTitle>
              <DialogDescription>
                Nomor seri {revokeTarget?.certificate_number} akan ditandai tidak valid pada verifikasi publik.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-4">
              <Label className="text-xs font-semibold">Alasan Pencabutan *</Label>
              <Input
                required
                minLength={5}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Contoh: Ditemukan indikasi kecurangan pada sesi ujian"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRevokeTarget(null)}>
                Batal
              </Button>
              <Button type="submit" variant="destructive">
                Cabut Sertifikat
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
