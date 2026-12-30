'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  Check,
  ExternalLink,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
  Edit2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';

interface ExternalLinkItem {
  id: number;
  program_id?: number | null;
  program_section_id?: number | null;
  title: string;
  target_url: string;
  description?: string | null;
  is_open_new_tab: boolean;
  sort_order: number;
  is_locked_by_installment: boolean;
  mentor_id?: number | null;
  visible_to_students?: boolean;
  mentor?: { id: number; name: string } | null;
  program?: { id: number; name: string; slug: string } | null;
}

export default function ComponentLinksView() {
  const [links, setLinks] = useState<ExternalLinkItem[]>([]);
  const [programs, setPrograms] = useState<Array<{ id: number; name: string }>>([]);
  const [mentors, setMentors] = useState<Array<{ id: number; name: string }>>([]);
  const [search, setSearch] = useState('');
  const [filterProgramId, setFilterProgramId] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ExternalLinkItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    program_id: '',
    mentor_id: '',
    title: '',
    target_url: '',
    description: '',
    is_open_new_tab: true,
    visible_to_students: true,
    sort_order: 0,
    is_locked_by_installment: false,
  });

  const loadPrograms = useCallback(async () => {
    try {
      const [res, mentorRes] = await Promise.all([
        apiService.admin.programs.list({ per_page: 100 }),
        apiService.learning.mentors.list({ per_page: 100 }),
      ]);
      const data = Array.isArray(res?.data) ? res.data : (res?.data as any)?.data ?? [];
      setPrograms(data);
      const mRaw = Array.isArray(mentorRes?.data) ? mentorRes.data : (mentorRes?.data as any)?.data ?? [];
      setMentors(
        (Array.isArray(mRaw) ? mRaw : []).map((m: any) => ({
          id: Number(m.user?.id || m.user_id || m.id),
          name: m.user?.name || m.name || `Mentor #${m.id}`,
        }))
      );
    } catch (err) {
      console.error('Failed loading programs/mentors', err);
    }
  }, []);

  const fetchLinks = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: Record<string, any> = { per_page: 50 };
      if (filterProgramId !== 'all') params.program_id = Number(filterProgramId);
      if (search.trim()) params.search = search.trim();

      const res = await apiService.learning.externalLinks.list(params);
      setLinks(res?.data ?? []);
    } catch (err) {
      console.error('Failed loading external links', err);
    } finally {
      setIsLoading(false);
    }
  }, [filterProgramId, search]);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

  useEffect(() => {
    void fetchLinks();
  }, [fetchLinks]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      program_id: '',
      mentor_id: '',
      title: '',
      target_url: '',
      description: '',
      is_open_new_tab: true,
      visible_to_students: true,
      sort_order: 0,
      is_locked_by_installment: false,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: ExternalLinkItem) => {
    setEditingItem(item);
    setForm({
      program_id: item.program_id ? String(item.program_id) : '',
      mentor_id: item.mentor_id ? String(item.mentor_id) : '',
      title: item.title,
      target_url: item.target_url,
      description: item.description ?? '',
      is_open_new_tab: item.is_open_new_tab,
      visible_to_students: item.visible_to_students !== false,
      sort_order: item.sort_order,
      is_locked_by_installment: item.is_locked_by_installment,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        program_id: form.program_id ? Number(form.program_id) : null,
        mentor_id: form.mentor_id ? Number(form.mentor_id) : null,
        title: form.title,
        target_url: form.target_url,
        description: form.description || null,
        is_open_new_tab: form.is_open_new_tab,
        visible_to_students: form.visible_to_students,
        sort_order: Number(form.sort_order),
        is_locked_by_installment: form.is_locked_by_installment,
      };
      if (editingItem) {
        await apiService.learning.externalLinks.update(editingItem.id, payload);
      } else {
        await apiService.learning.externalLinks.create(payload);
      }
      setIsModalOpen(false);
      await fetchLinks();
    } catch (err: any) {
      alertActions.error('Gagal menyimpan tautan', err?.response?.data?.message || err?.message || 'Gagal menyimpan external link.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Hapus tautan eksternal ini?')) return;
    try {
      await apiService.learning.externalLinks.remove(id);
      setLinks((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      console.error('Failed deleting external link', err);
    }
  };

  const handleCopy = (id: number, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const activeFilterCount = (search.trim() ? 1 : 0) + (filterProgramId !== 'all' ? 1 : 0);

  return (
    <div className="space-y-6 p-6 pb-24">
      <div className="rounded-xl border border-chart-2/30 bg-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-chart-2">Component Tools</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            External Link Registry
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Penyematan tautan bebas HTTPS untuk Google Drive pengumpulan tugas, repository GitHub, atau link kelas cadangan dengan kontrol penguncian cicilan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-chart-2/25 bg-chart-2/10 px-3 py-1.5 text-xs font-medium text-chart-2 tabular-nums">
            {links.length} Tautan
          </div>
          <Button variant="outline" onClick={fetchLinks} className="min-h-11 sm:min-h-10 rounded-md">
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button onClick={openCreateModal} className="min-h-11 sm:min-h-10 rounded-md bg-chart-2 text-white hover:bg-chart-2/90">
            <Plus className="size-4 mr-1.5" /> Tambah Link Baru
          </Button>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-chart-2/25 bg-chart-2/5 px-3.5 py-2 text-xs text-muted-foreground">
          <span>
            Filter aktif (<strong className="text-foreground tabular-nums">{activeFilterCount}</strong>)
            {search.trim() ? ` · "${search.trim()}"` : ''}
            {filterProgramId !== 'all'
              ? ` · ${programs.find((p) => String(p.id) === filterProgramId)?.name || 'Program'}`
              : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilterProgramId('all');
            }}
            className="font-medium text-chart-2 hover:underline"
          >
            Reset
          </button>
        </div>
      )}

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {links.length === 0 ? (
          <div className="col-span-full rounded-xl border border-dashed border-chart-2/30 bg-card p-10 text-center text-sm text-muted-foreground">
            {isLoading ? 'Memuat tautan...' : 'Belum ada external link tersimpan.'}
          </div>
        ) : (
          links.map((item) => (
            <div key={item.id} className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4 transition-colors hover:border-chart-2/40">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="size-8 rounded-lg border border-chart-2/25 bg-chart-2/10 flex items-center justify-center shrink-0">
                      <Link2 className="size-4 text-chart-2" />
                    </div>
                    <h3 className="font-semibold text-foreground leading-snug">{item.title}</h3>
                  </div>
                  {item.is_locked_by_installment ? (
                    <Badge className="bg-[#FBF3DB] text-[#956400] border-[#F0E1B4] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60 shrink-0">
                      <Lock className="size-3 mr-1" /> Drip Lock
                    </Badge>
                  ) : (
                    <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60 shrink-0">
                      <Unlock className="size-3 mr-1" /> Open
                    </Badge>
                  )}
                </div>

                {item.program && (
                  <p className="text-xs font-medium text-muted-foreground">Program: {item.program.name}</p>
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="text-[10px] border-chart-2/30 bg-chart-2/10 text-chart-2">
                    Mentor → Student
                  </Badge>
                  {item.mentor_id && (
                    <span className="text-[11px] text-muted-foreground">
                      Mentor: {item.mentor?.name || mentors.find((m) => m.id === item.mentor_id)?.name || `#${item.mentor_id}`}
                    </span>
                  )}
                </div>

                <p className="font-mono text-xs text-muted-foreground break-all rounded-md border border-border bg-muted/50 px-2.5 py-1.5">
                  {item.target_url}
                </p>

                {item.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border">
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => handleCopy(item.id, item.target_url)} className="h-8 text-xs">
                    {copiedId === item.id ? <Check className="size-3.5 mr-1" /> : <Copy className="size-3.5 mr-1" />}
                    {copiedId === item.id ? 'Disalin' : 'Salin'}
                  </Button>
                  <Button size="sm" variant="outline" asChild className="h-8 text-xs">
                    <a href={item.target_url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="size-3.5 mr-1" /> Buka
                    </a>
                  </Button>
                </div>

                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openEditModal(item)} className="h-8 w-8 p-0">
                    <Edit2 className="size-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(item.id)} className="h-8 w-8 p-0 text-destructive">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create / Edit Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-lg border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingItem ? 'Edit External Link' : 'Tambah External Link'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Program Terkait (Opsional)</Label>
                <select
                  value={form.program_id}
                  onChange={(e) => setForm((p) => ({ ...p, program_id: e.target.value }))}
                  className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="">-- Global / Tanpa Program Khusus --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Mentor Pengelola (Opsional)</Label>
                <select
                  value={form.mentor_id}
                  onChange={(e) => setForm((p) => ({ ...p, mentor_id: e.target.value }))}
                  className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="">-- Admin / Semua Mentor --</option>
                  {mentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Judul Resource Link *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Contoh: Google Drive Pengumpulan Tugas Pekanan"
              />
            </div>

            <div className="space-y-1.5">
              <Label>URL Tujuan (HTTPS Free-form) *</Label>
              <Input
                type="url"
                required
                value={form.target_url}
                onChange={(e) => setForm((p) => ({ ...p, target_url: e.target.value }))}
                placeholder="https://drive.google.com/..."
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Catatan / Deskripsi</Label>
              <textarea
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                rows={3}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                placeholder="Instruksi singkat akses materi atau pengumpulan tugas..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center justify-between rounded-lg border border-border p-3 text-xs cursor-pointer">
                <span>Buka di Tab Baru</span>
                <Switch
                  checked={form.is_open_new_tab}
                  onCheckedChange={(val) => setForm((p) => ({ ...p, is_open_new_tab: val }))}
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-border p-3 text-xs cursor-pointer">
                <span>Kunci jika Cicilan Menunggak</span>
                <Switch
                  checked={form.is_locked_by_installment}
                  onCheckedChange={(val) => setForm((p) => ({ ...p, is_locked_by_installment: val }))}
                />
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Menyimpan...' : 'Simpan Link'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ComponentFloatingPanel
        accent="chart-2"
        title="Cari & Filter Tautan"
        activeFilterCount={activeFilterCount}
        onRefresh={() => void fetchLinks()}
        onReset={() => {
          setSearch('');
          setFilterProgramId('all');
        }}
        onPrimaryAction={openCreateModal}
        primaryLabel="Tambah External Link"
      >
        <div className="space-y-1.5">
          <Label className="text-[11px] font-medium text-muted-foreground">Cari Tautan</Label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Judul, deskripsi, atau URL..."
              className="pl-8 h-9 text-xs bg-background"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-[11px] font-medium text-muted-foreground">Filter Program</Label>
          <select
            value={filterProgramId}
            onChange={(e) => setFilterProgramId(e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
          >
            <option value="all">Semua Program</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </ComponentFloatingPanel>
    </div>
  );
}
