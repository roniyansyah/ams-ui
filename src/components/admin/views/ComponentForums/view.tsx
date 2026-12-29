'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiService } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';

interface ForumItem {
  id: number;
  enrollment_id?: number | null;
  program_id: number;
  student_id: number;
  title: string;
  whatsapp_group_link: string;
  status: 'pending_link' | 'active';
  notified_at?: string | null;
  student?: { id: number; name: string; email: string; phone?: string | null } | null;
  program?: { id: number; name: string } | null;
}

export default function ComponentForumsView() {
  const [items, setItems] = useState<ForumItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, pending_link: 0, active: 0 });
  const [programs, setPrograms] = useState<Array<{ id: number; name: string }>>([]);
  const [students, setStudents] = useState<Array<{ id: number; name: string; email: string }>>([]);
  const [draftLinks, setDraftLinks] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [programFilter, setProgramFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState({ student_id: '', program_id: '', title: '', whatsapp_group_link: '' });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [forumRes, progRes, userRes] = await Promise.all([
        apiService.assessment.getForums({
          search: search.trim() || undefined,
          status: statusFilter,
          program_id: programFilter,
        }),
        apiService.admin.programs.list({ per_page: 100 }),
        apiService.admin.users.list({ per_page: 100 }),
      ]);
      const list: ForumItem[] = Array.isArray(forumRes?.data) ? forumRes.data : [];
      setItems(list);
      const nextDrafts: Record<number, string> = {};
      list.forEach((it) => { nextDrafts[it.id] = it.whatsapp_group_link || ''; });
      setDraftLinks(nextDrafts);
      if (forumRes?.meta?.summary) setSummary(forumRes.meta.summary);
      const pList = Array.isArray(progRes?.data) ? progRes.data : (progRes?.data as any)?.data ?? [];
      setPrograms(Array.isArray(pList) ? pList : []);
      const uList = Array.isArray(userRes?.data) ? userRes.data : (userRes?.data as any)?.data ?? [];
      setStudents(Array.isArray(uList) ? uList : []);
    } catch (err) {
      alertActions.error('Gagal memuat antrean forum', getErrorMessage(err, 'Data forum gagal dimuat.'));
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, programFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveLink = async (item: ForumItem) => {
    const link = (draftLinks[item.id] ?? '').trim();
    if (!link) {
      alertActions.error('Tautan wajib diisi', 'Masukkan link grup WhatsApp terlebih dahulu.');
      return;
    }
    setSavingId(item.id);
    try {
      await apiService.assessment.updateForum(item.id, {
        whatsapp_group_link: link,
        notify_student: true,
      });
      alertActions.success('Tersimpan & Terkirim', `Link grup WA untuk ${item.student?.name || 'Siswa'} aktif & notifikasi dikirim.`);
      await loadData();
    } catch (err) {
      alertActions.error('Gagal menyimpan', getErrorMessage(err, 'Tidak dapat menyimpan link grup WA.'));
    } finally {
      setSavingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiService.assessment.createForum({
        student_id: Number(newForm.student_id || students[0]?.id || 8),
        program_id: Number(newForm.program_id || programs[0]?.id || 1),
        title: newForm.title.trim() || 'Grup WhatsApp Kelas',
        whatsapp_group_link: newForm.whatsapp_group_link.trim(),
      });
      setCreateOpen(false);
      setNewForm({ student_id: '', program_id: '', title: '', whatsapp_group_link: '' });
      alertActions.success('Entri Forum Dibuat', 'Data forum berhasil ditambahkan.');
      await loadData();
    } catch (err) {
      alertActions.error('Gagal membuat entri', getErrorMessage(err, 'Tidak dapat membuat entri forum.'));
    }
  };

  const handleDelete = async (item: ForumItem) => {
    try {
      await apiService.assessment.deleteForum(item.id);
      alertActions.success('Dihapus', `Entri forum ${item.title} dihapus.`);
      await loadData();
    } catch (err) {
      alertActions.error('Gagal menghapus', getErrorMessage(err, 'Tidak dapat menghapus entri forum.'));
    }
  };

  const activeFilterCount =
    (search.trim() ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0) + (programFilter !== 'all' ? 1 : 0);

  return (
    <div className="space-y-5 p-6 pb-24">
      <div className="rounded-xl border border-chart-2/30 bg-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-chart-2">
            Component Tools · Post-Enrollment
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Forum (Antrean Grup WhatsApp)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saat member resmi menjadi student dan enroll, baris baru muncul otomatis di sini. Isi & simpan tautan grup WA untuk mengirim notifikasi ke My Program Workspace siswa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => void loadData()} disabled={isLoading}>
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button onClick={() => setCreateOpen(true)} className="bg-chart-2 text-white hover:bg-chart-2/90">
            <Plus className="size-4 mr-1.5" /> Tambah Antrean
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total Antrean</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{summary.total}</p>
        </div>
        <div className="rounded-xl border border-chart-4/30 bg-card p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-chart-4">Menunggu Link WA</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">{summary.pending_link}</p>
        </div>
        <div className="rounded-xl border border-chart-3/30 bg-card p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-chart-3">Aktif & Ternotifikasi</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{summary.active}</p>
        </div>
      </div>

      {/* Table: Student | Program | Title | Forum Link (Edit, Save) */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Program</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3 min-w-[290px]">Forum Link (Grup WhatsApp)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Memuat antrean forum...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    Belum ada antrean forum siswa.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{item.student?.name || `Student #${item.student_id}`}</div>
                      <div className="text-[11px] text-muted-foreground">{item.student?.email || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-foreground font-medium">
                      {item.program?.name || `Program #${item.program_id}`}
                    </td>
                    <td className="px-4 py-3 text-foreground">{item.title}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Input
                          value={draftLinks[item.id] ?? ''}
                          onChange={(e) => setDraftLinks((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          placeholder="https://chat.whatsapp.com/..."
                          className="h-8 font-mono text-[11px] bg-background"
                        />
                        <Button
                          size="sm"
                          disabled={savingId === item.id}
                          onClick={() => void handleSaveLink(item)}
                          className="h-8 shrink-0 bg-chart-2 text-white hover:bg-chart-2/90"
                        >
                          <Save className="size-3.5 mr-1" /> Save
                        </Button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {item.status === 'active' && item.whatsapp_group_link ? (
                        <Badge className="bg-chart-3/15 text-chart-3 border-chart-3/30">
                          <Check className="size-3 mr-1" /> Aktif
                        </Badge>
                      ) : (
                        <Badge className="bg-chart-4/15 text-chart-4 border-chart-4/30">
                          Menunggu Link
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {item.whatsapp_group_link && (
                          <Button variant="ghost" size="icon" asChild className="size-8">
                            <a href={item.whatsapp_group_link} target="_blank" rel="noopener noreferrer" title="Buka grup">
                              <ExternalLink className="size-3.5" />
                            </a>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => void handleDelete(item)}
                          className="size-8 text-destructive hover:bg-destructive/10"
                          title="Hapus antrean"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="size-4 text-chart-2" /> Tambah Antrean Forum
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Student</Label>
              <select
                value={newForm.student_id}
                onChange={(e) => setNewForm((p) => ({ ...p, student_id: e.target.value }))}
                className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.email})</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Program</Label>
              <select
                value={newForm.program_id}
                onChange={(e) => setNewForm((p) => ({ ...p, program_id: e.target.value }))}
                className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                {programs.map((pr) => (
                  <option key={pr.id} value={pr.id}>{pr.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Judul Forum / Grup</Label>
              <Input
                required
                value={newForm.title}
                onChange={(e) => setNewForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Grup WhatsApp SNBT Batch 1"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Link WhatsApp (Opsional — bisa diisi belakangan)</Label>
              <Input
                value={newForm.whatsapp_group_link}
                onChange={(e) => setNewForm((p) => ({ ...p, whatsapp_group_link: e.target.value }))}
                placeholder="https://chat.whatsapp.com/..."
                className="h-9 font-mono text-xs"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button>
              <Button type="submit" className="bg-chart-2 text-white hover:bg-chart-2/90">Simpan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ComponentFloatingPanel
        accent="chart-2"
        title="Filter Antrean Forum"
        activeFilterCount={activeFilterCount}
        onRefresh={() => void loadData()}
        onReset={() => { setSearch(''); setStatusFilter('all'); setProgramFilter('all'); }}
        onPrimaryAction={() => setCreateOpen(true)}
        primaryLabel="Tambah Antrean Forum"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari siswa, program, judul..."
            className="h-8 pl-8 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="all">Semua Status</option>
          <option value="pending_link">Menunggu Link WA</option>
          <option value="active">Aktif &amp; Ternotifikasi</option>
        </select>
        <select
          value={programFilter}
          onChange={(e) => setProgramFilter(e.target.value)}
          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="all">Semua Program</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </ComponentFloatingPanel>
    </div>
  );
}
