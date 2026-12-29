'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
  Users,
  Edit2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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

interface ParticipantRecord {
  id: number;
  enrollment_id?: number | null;
  transaction_id?: number | null;
  program_id: number;
  batch_name: string;
  max_enrolled_limit: number;
  student_id: number;
  enrollment_type: 'single' | 'double';
  group_role: 'leader' | 'member';
  paired_with_participant_id?: number | null;
  invitation_code?: string | null;
  invite_redeemed_at?: string | null;
  match_method: string;
  access_lifetime_type: '30d' | '90d' | 'lifetime';
  access_expires_at?: string | null;
  materials_unlocked: boolean;
  notes?: string;
  student?: { id: number; name: string; email: string; phone?: string | null } | null;
  program?: { id: number; name: string } | null;
  partner?: { participant_id: number; name: string; group_role: string } | null;
}

export default function ComponentParticipantsView() {
  const [items, setItems] = useState<ParticipantRecord[]>([]);
  const [summary, setSummary] = useState({ total: 0, single_count: 0, double_count: 0, leaders_count: 0, members_locked: 0 });
  const [programs, setPrograms] = useState<Array<{ id: number; name: string }>>([]);
  const [students, setStudents] = useState<Array<{ id: number; name: string; email: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [programFilter, setProgramFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ParticipantRecord | null>(null);
  const [form, setForm] = useState({
    student_id: '',
    program_id: '',
    batch_name: 'Batch 1',
    max_enrolled_limit: 30,
    enrollment_type: 'single' as 'single' | 'double',
    group_role: 'leader' as 'leader' | 'member',
    paired_with_participant_id: '',
    invitation_code: '',
    match_method: 'invitation_code',
    access_lifetime_type: '90d' as '30d' | '90d' | 'lifetime',
    materials_unlocked: true,
    notes: '',
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [pRes, progRes, userRes] = await Promise.all([
        apiService.assessment.getParticipants({
          search: search.trim() || undefined,
          enrollment_type: typeFilter,
          group_role: roleFilter,
          program_id: programFilter,
        }),
        apiService.admin.programs.list({ per_page: 100 }),
        apiService.admin.users.list({ per_page: 100 }),
      ]);
      setItems(Array.isArray(pRes?.data) ? pRes.data : []);
      if (pRes?.meta?.summary) setSummary(pRes.meta.summary);
      const prList = Array.isArray(progRes?.data) ? progRes.data : (progRes?.data as any)?.data ?? [];
      setPrograms(Array.isArray(prList) ? prList : []);
      const uList = Array.isArray(userRes?.data) ? userRes.data : (userRes?.data as any)?.data ?? [];
      setStudents(Array.isArray(uList) ? uList : []);
    } catch (err) {
      alertActions.error('Gagal memuat peserta', getErrorMessage(err, 'Tidak dapat memuat daftar participant.'));
    } finally {
      setIsLoading(false);
    }
  }, [search, typeFilter, roleFilter, programFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      student_id: String(students[0]?.id || 8),
      program_id: String(programs[0]?.id || 1),
      batch_name: 'Batch 1',
      max_enrolled_limit: 30,
      enrollment_type: 'single',
      group_role: 'leader',
      paired_with_participant_id: '',
      invitation_code: '',
      match_method: 'invitation_code',
      access_lifetime_type: '90d',
      materials_unlocked: true,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: ParticipantRecord) => {
    setEditing(p);
    setForm({
      student_id: String(p.student_id),
      program_id: String(p.program_id),
      batch_name: p.batch_name,
      max_enrolled_limit: p.max_enrolled_limit,
      enrollment_type: p.enrollment_type,
      group_role: p.group_role,
      paired_with_participant_id: p.paired_with_participant_id ? String(p.paired_with_participant_id) : '',
      invitation_code: p.invitation_code || '',
      match_method: p.match_method || 'whatsapp_manual',
      access_lifetime_type: p.access_lifetime_type || '90d',
      materials_unlocked: Boolean(p.materials_unlocked),
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        student_id: Number(form.student_id),
        program_id: Number(form.program_id),
        max_enrolled_limit: Number(form.max_enrolled_limit),
        paired_with_participant_id: form.paired_with_participant_id ? Number(form.paired_with_participant_id) : null,
      };
      if (editing) {
        await apiService.assessment.updateParticipant(editing.id, payload);
        alertActions.success('Participant Diperbarui', 'Data cohort, pasangan, & kode invitasi tersimpan.');
      } else {
        await apiService.assessment.createParticipant(payload);
        alertActions.success('Participant Ditambahkan', 'Peserta baru berhasil dicatat.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      alertActions.error('Gagal menyimpan', getErrorMessage(err, 'Tidak dapat menyimpan participant.'));
    }
  };

  const handleRegenCode = async (p: ParticipantRecord) => {
    try {
      await apiService.assessment.regenerateParticipantCode(p.id);
      alertActions.success('Kode Baru Dibuat', 'Kode invitasi Double Enrollment diperbarui.');
      await loadData();
    } catch (err) {
      alertActions.error('Gagal', getErrorMessage(err, 'Tidak dapat membuat kode baru.'));
    }
  };

  const handleCopyCode = (id: number, code: string) => {
    void navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDelete = async (p: ParticipantRecord) => {
    try {
      await apiService.assessment.deleteParticipant(p.id);
      await loadData();
    } catch (err) {
      alertActions.error('Gagal menghapus', getErrorMessage(err, 'Tidak dapat menghapus participant.'));
    }
  };

  const activeFilterCount =
    (search.trim() ? 1 : 0) + (typeFilter !== 'all' ? 1 : 0) + (roleFilter !== 'all' ? 1 : 0) + (programFilter !== 'all' ? 1 : 0);

  return (
    <div className="space-y-5 p-6 pb-24">
      <div className="rounded-xl border border-chart-3/30 bg-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-chart-3">
            Component Tools · Finance &amp; Enrollment
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Participant (Single / Double &amp; Cohort)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Atur pembagian cohort/batch, kuota maksimum, masa aktif akses, serta pasangan paket Double (Student Leader &amp; Student Member) melalui pencocokan WhatsApp atau kode invitasi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => void loadData()} disabled={isLoading}>
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button onClick={openCreate} className="bg-chart-3 text-white hover:bg-chart-3/90">
            <Plus className="size-4 mr-1.5" /> Tambah Participant
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Total Peserta</span>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.total}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Single</span>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.single_count}</p>
        </div>
        <div className="rounded-xl border border-chart-3/30 bg-card p-4">
          <span className="text-[11px] uppercase tracking-wide text-chart-3">Double</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{summary.double_count}</p>
        </div>
        <div className="rounded-xl border border-chart-2/30 bg-card p-4">
          <span className="text-[11px] uppercase tracking-wide text-chart-2">Leader</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-2">{summary.leaders_count}</p>
        </div>
        <div className="rounded-xl border border-chart-4/30 bg-card p-4">
          <span className="text-[11px] uppercase tracking-wide text-chart-4">Menunggu Kode</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">{summary.members_locked}</p>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Program &amp; Cohort</th>
                <th className="px-4 py-3">Tipe / Peran</th>
                <th className="px-4 py-3">Kode Invitasi / Pasangan</th>
                <th className="px-4 py-3">Masa Akses</th>
                <th className="px-4 py-3">Status Materi</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Memuat participant...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Belum ada data participant.</td></tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{p.student?.name || `User #${p.student_id}`}</div>
                      <div className="text-[11px] text-muted-foreground">{p.student?.email || '-'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{p.program?.name || `Program #${p.program_id}`}</div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {p.batch_name} · Kuota {p.max_enrolled_limit}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="outline" className="text-[10px] uppercase">{p.enrollment_type}</Badge>
                        {p.enrollment_type === 'double' && (
                          <Badge className={p.group_role === 'leader' ? 'bg-chart-2/15 text-chart-2 border-chart-2/30 text-[10px]' : 'bg-chart-4/15 text-chart-4 border-chart-4/30 text-[10px]'}>
                            {p.group_role === 'leader' ? 'Leader' : 'Member'}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {p.invitation_code ? (
                        <div className="flex items-center gap-1.5">
                          <code className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                            {p.invitation_code}
                          </code>
                          <button type="button" onClick={() => handleCopyCode(p.id, p.invitation_code!)} className="text-muted-foreground hover:text-foreground">
                            {copiedId === p.id ? <Check className="size-3.5 text-chart-3" /> : <Copy className="size-3.5" />}
                          </button>
                          <button type="button" onClick={() => void handleRegenCode(p)} className="text-muted-foreground hover:text-chart-3" title="Buat kode baru">
                            <KeyRound className="size-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                      {p.partner && (
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          Pasangan: <strong className="text-foreground">{p.partner.name}</strong> ({p.partner.group_role})
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <Badge variant="secondary" className="text-[10px] uppercase">
                        {p.access_lifetime_type === 'lifetime' ? 'Lifetime' : p.access_lifetime_type === '30d' ? '30 Hari' : '90 Hari'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {p.materials_unlocked ? (
                        <Badge className="bg-chart-3/15 text-chart-3 border-chart-3/30 text-[10px]">
                          <Unlock className="size-3 mr-1" /> Aktif
                        </Badge>
                      ) : (
                        <Badge className="bg-chart-5/15 text-chart-5 border-chart-5/30 text-[10px]">
                          <Lock className="size-3 mr-1" /> Menunggu Kode
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(p)} className="size-8"><Edit2 className="size-3.5" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => void handleDelete(p)} className="size-8 text-destructive hover:bg-destructive/10"><Trash2 className="size-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg border-border bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Users className="size-4 text-chart-3" />
              {editing ? 'Edit Data Participant' : 'Tambah Participant Baru'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Student</Label>
                <select
                  value={form.student_id}
                  onChange={(e) => setForm((p) => ({ ...p, student_id: e.target.value }))}
                  disabled={Boolean(editing)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Program</Label>
                <select
                  value={form.program_id}
                  onChange={(e) => setForm((p) => ({ ...p, program_id: e.target.value }))}
                  disabled={Boolean(editing)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  {programs.map((pr) => (
                    <option key={pr.id} value={pr.id}>{pr.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">Cohort / Nama Batch</Label>
                <Input value={form.batch_name} onChange={(e) => setForm((p) => ({ ...p, batch_name: e.target.value }))} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Kuota Maks.</Label>
                <Input type="number" min={1} value={form.max_enrolled_limit} onChange={(e) => setForm((p) => ({ ...p, max_enrolled_limit: Number(e.target.value) }))} className="h-9 text-xs tabular-nums" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Tipe Enroll</Label>
                <select value={form.enrollment_type} onChange={(e) => setForm((p) => ({ ...p, enrollment_type: e.target.value as any }))} className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs">
                  <option value="single">Single</option>
                  <option value="double">Double</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Peran Grup</Label>
                <select value={form.group_role} disabled={form.enrollment_type === 'single'} onChange={(e) => setForm((p) => ({ ...p, group_role: e.target.value as any }))} className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs disabled:opacity-50">
                  <option value="leader">Student Leader</option>
                  <option value="member">Student Member</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Masa Aktif</Label>
                <select value={form.access_lifetime_type} onChange={(e) => setForm((p) => ({ ...p, access_lifetime_type: e.target.value as any }))} className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs">
                  <option value="30d">30 Hari</option>
                  <option value="90d">90 Hari</option>
                  <option value="lifetime">Lifetime</option>
                </select>
              </div>
            </div>

            {form.enrollment_type === 'double' && (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-chart-3/25 bg-chart-3/5 p-3">
                <div className="space-y-1">
                  <Label className="text-xs">Kode Invitasi</Label>
                  <Input
                    value={form.invitation_code}
                    onChange={(e) => setForm((p) => ({ ...p, invitation_code: e.target.value }))}
                    placeholder="Otomatis jika kosong"
                    className="h-9 font-mono text-xs bg-background"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Pasangkan Dengan (WA Match)</Label>
                  <select
                    value={form.paired_with_participant_id}
                    onChange={(e) => setForm((p) => ({ ...p, paired_with_participant_id: e.target.value }))}
                    className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="">-- Belum Dipasangkan --</option>
                    {items.filter((x) => x.id !== editing?.id).map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.student?.name || `#${x.id}`} ({x.group_role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <div className="text-xs font-semibold">Buka Akses Materi Program</div>
                <div className="text-[11px] text-muted-foreground">Aktifkan manual atau otomatis setelah Student Member memasukkan kode invitasi.</div>
              </div>
              <Switch checked={form.materials_unlocked} onCheckedChange={(v) => setForm((p) => ({ ...p, materials_unlocked: v }))} />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Catatan Admin / Konfirmasi WhatsApp</Label>
              <Input value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} className="h-9 text-xs" />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
              <Button type="submit" className="bg-chart-3 text-white hover:bg-chart-3/90">Simpan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ComponentFloatingPanel
        accent="chart-3"
        title="Filter Participant"
        activeFilterCount={activeFilterCount}
        onRefresh={() => void loadData()}
        onReset={() => { setSearch(''); setTypeFilter('all'); setRoleFilter('all'); setProgramFilter('all'); }}
        onPrimaryAction={openCreate}
        primaryLabel="Tambah Participant"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, batch, kode..." className="h-8 pl-8 text-xs" />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs">
          <option value="all">Semua Tipe (Single/Double)</option>
          <option value="single">Single</option>
          <option value="double">Double</option>
        </select>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs">
          <option value="all">Semua Peran</option>
          <option value="leader">Student Leader</option>
          <option value="member">Student Member</option>
        </select>
        <select value={programFilter} onChange={(e) => setProgramFilter(e.target.value)} className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs">
          <option value="all">Semua Program</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </ComponentFloatingPanel>
    </div>
  );
}
