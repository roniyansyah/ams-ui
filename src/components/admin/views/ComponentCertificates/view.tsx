'use client';

import { useCallback, useEffect, useState } from 'react';
import { Award, Edit2, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';

interface CertificateTemplate {
  id: number;
  program_id?: number | null;
  name: string;
  serial_prefix: string;
  signer_name: string;
  signer_title: string;
  background_image_url?: string | null;
  min_cbt_score: number;
  min_attendance_percentage: number;
  requires_manual_approval: boolean;
  allow_shared_serial?: boolean;
  is_active: boolean;
  certificates_count?: number;
  program?: { id: number; name: string } | null;
}

export default function ComponentCertificatesView() {
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [programs, setPrograms] = useState<Array<{ id: number; name: string }>>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CertificateTemplate | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    program_id: '',
    name: '',
    serial_prefix: 'ARK/PRG',
    signer_name: '',
    signer_title: 'Direktur Akademik',
    background_image_url: '',
    min_cbt_score: 60,
    min_attendance_percentage: 80,
    requires_manual_approval: true,
    allow_shared_serial: false,
    is_active: true,
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [tplRes, progRes] = await Promise.all([
        apiClient.admin.certificates.templates({ search: search.trim() || undefined, per_page: 50 }),
        apiClient.admin.programs.list({ per_page: 100 }),
      ]);
      setTemplates(Array.isArray(tplRes?.data) ? tplRes.data : []);
      const pList = Array.isArray(progRes?.data) ? progRes.data : (progRes?.data as any)?.data ?? [];
      setPrograms(Array.isArray(pList) ? pList : []);
    } catch (err) {
      console.error('Failed loading certificate templates:', err);
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      program_id: '',
      name: '',
      serial_prefix: 'ARK/PRG',
      signer_name: 'Dr. Ahmad Rasyid',
      signer_title: 'Direktur Akademik',
      background_image_url: '',
      min_cbt_score: 60,
      min_attendance_percentage: 80,
      requires_manual_approval: true,
      allow_shared_serial: false,
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (tpl: CertificateTemplate) => {
    setEditing(tpl);
    setForm({
      program_id: tpl.program_id ? String(tpl.program_id) : '',
      name: tpl.name || '',
      serial_prefix: tpl.serial_prefix || 'ARK/PRG',
      signer_name: tpl.signer_name || '',
      signer_title: tpl.signer_title || 'Direktur Akademik',
      background_image_url: tpl.background_image_url || '',
      min_cbt_score: Number(tpl.min_cbt_score ?? 60),
      min_attendance_percentage: Number(tpl.min_attendance_percentage ?? 80),
      requires_manual_approval: Boolean(tpl.requires_manual_approval ?? true),
      allow_shared_serial: Boolean(tpl.allow_shared_serial),
      is_active: Boolean(tpl.is_active ?? true),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        program_id: form.program_id ? Number(form.program_id) : null,
        name: form.name.trim(),
        serial_prefix: form.serial_prefix.trim() || 'ARK/PRG',
        signer_name: form.signer_name.trim(),
        signer_title: form.signer_title.trim() || 'Direktur Akademik',
        background_image_url: form.background_image_url.trim() || null,
        min_cbt_score: Number(form.min_cbt_score),
        min_attendance_percentage: Number(form.min_attendance_percentage),
        requires_manual_approval: form.requires_manual_approval,
        allow_shared_serial: form.allow_shared_serial,
        is_active: form.is_active,
      };
      if (editing) {
        await apiClient.admin.certificates.updateTemplate(editing.id, payload);
        alertActions.success('Template Diperbarui', `${form.name} berhasil disimpan.`);
      } else {
        await apiClient.admin.certificates.createTemplate(payload);
        alertActions.success('Template Dibuat', `${form.name} berhasil dibuat.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      alertActions.error('Gagal Menyimpan Template', getErrorMessage(err, 'Gagal menyimpan template sertifikat.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (tpl: CertificateTemplate) => {
    if (!window.confirm(`Hapus template "${tpl.name}"?`)) return;
    try {
      await apiClient.admin.certificates.deleteTemplate(tpl.id);
      alertActions.success('Template Dihapus', `${tpl.name} telah dihapus.`);
      await loadData();
    } catch (err) {
      alertActions.error('Gagal Menghapus', getErrorMessage(err, 'Gagal menghapus template sertifikat.'));
    }
  };

  const activeFilterCount = search.trim() ? 1 : 0;

  return (
    <div className="space-y-6 pb-20">
      <div className="rounded-xl border border-chart-4/30 bg-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-chart-4">
            Component Tools
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Certificate Templates
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Kelola master desain template sertifikat, format seri ({'{PREFIX}/{YYYY}/{MM}/{CODE}'}), syarat kelulusan CBT/presensi, serta mode persetujuan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-chart-4/25 bg-chart-4/10 px-3 py-1.5 text-xs font-medium text-chart-4 tabular-nums">
            {templates.length} Template
          </div>
          <Button variant="outline" onClick={() => void loadData()} disabled={isLoading} className="min-h-10">
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button onClick={openCreate} className="min-h-10 bg-chart-4 text-white hover:bg-chart-4/90">
            <Plus className="size-4 mr-1.5" /> Buat Template
          </Button>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-chart-4/25 bg-chart-4/5 px-3.5 py-2 text-xs text-muted-foreground">
          <span>
            Filter aktif: pencarian <strong className="text-foreground">&ldquo;{search.trim()}&rdquo;</strong>
          </span>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="font-medium text-chart-4 hover:underline"
          >
            Reset
          </button>
        </div>
      )}

      {/* Templates Grid */}
      {isLoading ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Memuat master template sertifikat...
        </div>
      ) : templates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-chart-4/30 bg-card p-10 text-center text-sm text-muted-foreground">
          Belum ada master template sertifikat. Klik &ldquo;Buat Template&rdquo; atau tombol + di kanan bawah untuk membuat yang pertama.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4 transition-colors hover:border-chart-4/40">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-lg border border-chart-4/25 bg-chart-4/10 flex items-center justify-center shrink-0">
                      <Award className="size-4 text-chart-4" />
                    </div>
                    <div>
                  <h3 className="font-semibold text-sm text-foreground">{tpl.name}</h3>
                  <p className="font-mono text-xs text-muted-foreground">
                    {(tpl.serial_prefix || 'ARK/PRG').replace(/[^A-Za-z0-9-]+/g, '-').toUpperCase()}-YYYYMM-...
                  </p>
                    </div>
                  </div>
                  <Badge
                    className={
                      tpl.is_active
                        ? 'bg-chart-2/15 text-chart-2 border-chart-2/30'
                        : 'bg-muted text-muted-foreground border-border'
                    }
                  >
                    {tpl.is_active ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                </div>

                <div className="text-xs space-y-1.5 text-muted-foreground border-t border-border pt-3">
                  <div className="flex justify-between">
                    <span>Program Target</span>
                    <span className="font-medium text-foreground">{tpl.program?.name || 'Semua Program (Global)'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Syarat CBT &amp; Presensi</span>
                    <span className="font-mono text-foreground">
                      &ge; {tpl.min_cbt_score ?? 60} | &ge; {tpl.min_attendance_percentage ?? 80}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Mode Validasi</span>
                    <Badge variant="outline" className="text-[11px]">
                      {tpl.requires_manual_approval ? 'Antrean Validasi Admin' : 'Auto-Approved'}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span>Penanda Tangan</span>
                    <span className="text-foreground">{tpl.signer_name || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Format Nomor Seri</span>
                    <span className="font-mono text-[10px] text-foreground">
                      {tpl.allow_shared_serial ? 'Shared Serial' : 'Unik per Siswa'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                <span className="text-muted-foreground tabular-nums">{tpl.certificates_count ?? 0} sertifikat terbit</span>
                <div className="flex items-center gap-1.5">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(tpl)} className="size-8">
                    <Edit2 className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => void handleDelete(tpl)}
                    className="size-8 text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Template Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle>{editing ? 'Edit Template Sertifikat' : 'Buat Template Sertifikat'}</DialogTitle>
              <DialogDescription>
                Tentukan prefix penomoran, ambang batas kelulusan, dan apakah penerbitan memerlukan persetujuan manual.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Nama Template *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Contoh: Sertifikat Kelulusan UTBK Intensif 2027"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Program (Opsional / Global)</Label>
                  <select
                    value={form.program_id}
                    onChange={(e) => setForm((p) => ({ ...p, program_id: e.target.value }))}
                    className="w-full min-h-10 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Global (Semua Program)</option>
                    {programs.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Prefix Nomor Seri</Label>
                  <Input
                    value={form.serial_prefix}
                    onChange={(e) => setForm((p) => ({ ...p, serial_prefix: e.target.value }))}
                    placeholder="ARK/PRG"
                  />
                  <p className="text-[10px] font-mono text-muted-foreground">
                    Pola: {form.serial_prefix || 'ARK'}/{'{YEAR}'}/{'{MONTH}'}/{'{ID}'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Nama Penanda Tangan *</Label>
                  <Input
                    required
                    value={form.signer_name}
                    onChange={(e) => setForm((p) => ({ ...p, signer_name: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Jabatan Penanda Tangan</Label>
                  <Input
                    value={form.signer_title}
                    onChange={(e) => setForm((p) => ({ ...p, signer_title: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Min. Skor CBT</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={form.min_cbt_score}
                    onChange={(e) => setForm((p) => ({ ...p, min_cbt_score: Number(e.target.value) }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Min. Presensi (%)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={form.min_attendance_percentage}
                    onChange={(e) => setForm((p) => ({ ...p, min_attendance_percentage: Number(e.target.value) }))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">URL Latar Sertifikat (Opsional)</Label>
                <Input
                  value={form.background_image_url}
                  onChange={(e) => setForm((p) => ({ ...p, background_image_url: e.target.value }))}
                  placeholder="https://cdn.arkanin.id/templates/cert-bg.png"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <div className="text-xs font-semibold text-foreground">Wajib Validasi Admin Manual</div>
                  <div className="text-[11px] text-muted-foreground">
                    Jika aktif, klaim siswa masuk ke antrean Monitor &gt; Certificate Validation sebelum dapat diunduh.
                  </div>
                </div>
                <Switch
                  checked={form.requires_manual_approval}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, requires_manual_approval: checked }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <div className="text-xs font-semibold text-foreground">Izinkan Shared Serial Number</div>
                  <div className="text-[11px] text-muted-foreground">
                    Satu nomor seri kolektif per batch/program (matikan untuk nomor unik tiap peserta).
                  </div>
                </div>
                <Switch
                  checked={form.allow_shared_serial}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, allow_shared_serial: checked }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="text-xs font-semibold text-foreground">Aktifkan Template</div>
                <Switch
                  checked={form.is_active}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, is_active: checked }))}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? 'Menyimpan...' : 'Simpan Template'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ComponentFloatingPanel
        accent="chart-4"
        title="Cari & Aksi Template"
        activeFilterCount={activeFilterCount}
        onRefresh={() => void loadData()}
        onReset={() => setSearch('')}
        onPrimaryAction={openCreate}
        primaryLabel="Buat Template Sertifikat"
      >
        <div className="space-y-1.5">
          <Label className="text-[11px] font-medium text-muted-foreground">Cari Template</Label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nama, prefix seri, penanda tangan..."
              className="pl-8 h-9 text-xs bg-background"
            />
          </div>
        </div>
      </ComponentFloatingPanel>
    </div>
  );
}
