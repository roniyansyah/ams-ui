'use client';

import { useEffect, useState } from 'react';
import {
  Boxes,
  Clock,
  Edit2,
  Layers,
  Plus,
  Search,
  Tag,
  Trash2,
  CheckCircle2,
  FileText,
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
} from '@/components/ui/dialog';
import { apiService } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';
import {
  AssessmentTagItem,
  AssessmentTagManagerDialog,
  tagBadgeClass,
} from './AssessmentTagManagerDialog';
import {
  BlueprintFullRecord,
  BlueprintWizardDialog,
} from './BlueprintWizardDialog';

export default function ComponentAssessmentsView() {
  const [blueprints, setBlueprints] = useState<BlueprintFullRecord[]>([]);
  const [tags, setTags] = useState<AssessmentTagItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [visualFilter, setVisualFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingBlueprint, setEditingBlueprint] = useState<BlueprintFullRecord | null>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [deletingBlueprint, setDeletingBlueprint] = useState<BlueprintFullRecord | null>(null);

  const fetchBlueprints = async () => {
    setIsLoading(true);
    try {
      const res = await apiService.assessment.getBlueprints({
        search: search.trim() || undefined,
        visual_mode: visualFilter !== 'all' ? visualFilter : undefined,
      });
      setBlueprints(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setBlueprints([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTags = async () => {
    try {
      const res = await apiService.assessment.getTags();
      setTags(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setTags([]);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchBlueprints();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, visualFilter]);

  useEffect(() => {
    void fetchTags();
  }, []);

  const handleOpenCreate = () => {
    setEditingBlueprint(null);
    setWizardOpen(true);
  };

  const handleOpenEdit = async (bp: BlueprintFullRecord) => {
    setIsLoadingEdit(true);
    try {
      const res = await apiService.assessment.getBlueprint(bp.id);
      setEditingBlueprint((res?.data as BlueprintFullRecord) || bp);
      setWizardOpen(true);
    } catch (err) {
      alertActions.error('Gagal memuat detail', getErrorMessage(err));
    } finally {
      setIsLoadingEdit(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingBlueprint) return;
    try {
      await apiService.assessment.deleteBlueprint(deletingBlueprint.id);
      alertActions.success('Blueprint Dihapus', `${deletingBlueprint.name} dihapus.`);
      setDeletingBlueprint(null);
      void fetchBlueprints();
      void fetchTags();
    } catch (err) {
      alertActions.error('Gagal Menghapus', getErrorMessage(err));
    }
  };

  const scoringLabel = (mode?: string) => {
    if (mode === 'irt_classical' || mode?.startsWith('irt_')) return 'IRT / Classical';
    if (mode === 'scale_score' || mode === 'scale_tkp') return 'Scale 1–5';
    if (mode === 'custom_weight') return 'Custom Weight';
    return 'Same Weight';
  };

  const activeFilterCount = (search.trim() ? 1 : 0) + (visualFilter !== 'all' ? 1 : 0);
  const publishedCount = blueprints.filter((b) => b.status === 'published').length;
  const irtCount = blueprints.filter((b) => String(b.scoring_mode).includes('irt')).length;

  return (
    <div className="space-y-4 pb-24">
      {/* Header Card */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
            <Boxes className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground">
                Assessment Blueprint Builder
              </h1>
              <Badge variant="outline" className="text-[10px] border-chart-3/30 bg-chart-3/10 text-chart-3">
                System → Student
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Rakit paket ujian master 5 langkah (Info, Sub-Assessment, Soal, Pembobotan/IRT, Timer &amp; Tampilan).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setTagManagerOpen(true)} className="gap-1.5 text-xs">
            <Tag className="size-3.5 text-chart-3" /> Kelola Tag ({tags.length})
          </Button>
          <Button type="button" size="sm" onClick={handleOpenCreate} className="gap-1.5 bg-chart-3 text-white hover:bg-chart-3/90">
            <Plus className="size-4" /> Blueprint Baru
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total Paket</span>
            <Boxes className="size-4 text-chart-3" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{blueprints.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Published</span>
            <CheckCircle2 className="size-4 text-chart-2" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{publishedCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Model IRT/CTT</span>
            <Layers className="size-4 text-chart-4" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{irtCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Assessment Tags</span>
            <Tag className="size-4 text-chart-5" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{tags.length}</p>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-chart-3/30 bg-chart-3/5 px-3 py-2 text-xs text-muted-foreground">
          <span>
            Filter aktif (<strong className="tabular-nums text-chart-3">{activeFilterCount}</strong>) ·{' '}
            <strong className="tabular-nums text-foreground">{blueprints.length}</strong> paket tampil.
          </span>
          <button type="button" onClick={() => { setSearch(''); setVisualFilter('all'); }} className="text-xs font-medium text-chart-3 hover:underline">
            Reset Filter
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-48 animate-pulse rounded-xl border border-border bg-card p-5" />
          ))}
        </div>
      ) : blueprints.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <FileText className="mx-auto size-8 text-muted-foreground mb-2" />
          <h3 className="text-sm font-semibold text-foreground">Belum Ada Blueprint Assessment</h3>
          <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
            Gunakan wizard 5 langkah untuk merakit paket soal pertama Anda lengkap dengan mode visual dan aturan pembobotan.
          </p>
          <Button type="button" size="sm" onClick={handleOpenCreate} className="mt-4 gap-1.5 bg-chart-3 text-white hover:bg-chart-3/90">
            <Plus className="size-4" /> Rancang Blueprint
          </Button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {blueprints.map((bp) => {
            const totalQ = (bp.sections ?? []).reduce((s, x) => s + (x.questions_count ?? x.questions?.length ?? 0), 0);
            return (
              <div key={bp.id} className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-chart-3/50">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="uppercase text-[10px] font-mono border-chart-3/30 bg-chart-3/10 text-chart-3">
                        {bp.visual_mode}
                      </Badge>
                      <Badge variant={bp.status === 'published' ? 'default' : 'secondary'} className="text-[10px] capitalize">
                        {bp.status || 'draft'}
                      </Badge>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                      <Clock className="size-3" /> {bp.timer_mode === 'no_limit' ? 'Bebas' : `${bp.duration_minutes}m`}
                    </span>
                  </div>

                  <p className="text-[10px] font-mono text-muted-foreground">{bp.code || `PKG-${bp.id}`}</p>
                  <h3 className="text-sm font-bold text-foreground line-clamp-1">{bp.name}</h3>
                  {bp.learning_topic?.name && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">Topik: {bp.learning_topic.name}</p>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-1">
                    <Badge variant="outline" className="text-[10px]">{scoringLabel(bp.scoring_mode)}</Badge>
                    <Badge variant="secondary" className="text-[10px] tabular-nums">{totalQ} soal</Badge>
                    <Badge variant="secondary" className="text-[10px] tabular-nums">{bp.sections?.length ?? 0} seksi</Badge>
                    {(bp.assessment_tags ?? []).slice(0, 2).map((t) => (
                      <Badge key={t.id} variant="outline" className={`text-[10px] ${tagBadgeClass(t.color_token)}`}>
                        {t.name}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-[10px] text-muted-foreground tabular-nums">
                    {bp.results_published_at ? 'Hasil Rilis' : `ID #${bp.id}`}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(bp)} disabled={isLoadingEdit} className="h-8 w-8 p-0">
                      <Edit2 className="size-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeletingBlueprint(bp)} className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Kode / Paket</th>
                  <th className="px-4 py-3">Mode Visual</th>
                  <th className="px-4 py-3">Scoring</th>
                  <th className="px-4 py-3">Seksi / Soal</th>
                  <th className="px-4 py-3">Durasi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {blueprints.map((bp) => {
                  const totalQ = (bp.sections ?? []).reduce((s, x) => s + (x.questions_count ?? x.questions?.length ?? 0), 0);
                  return (
                    <tr key={bp.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">{bp.name}</p>
                        <p className="text-[10px] font-mono text-muted-foreground">{bp.code || `PKG-${bp.id}`}</p>
                      </td>
                      <td className="px-4 py-3 uppercase font-mono text-[11px]">{bp.visual_mode}</td>
                      <td className="px-4 py-3">{scoringLabel(bp.scoring_mode)}</td>
                      <td className="px-4 py-3 tabular-nums">{bp.sections?.length ?? 0} seksi · {totalQ} soal</td>
                      <td className="px-4 py-3 tabular-nums">{bp.timer_mode === 'no_limit' ? 'Bebas' : `${bp.duration_minutes} mnt`}</td>
                      <td className="px-4 py-3">
                        <Badge variant={bp.status === 'published' ? 'default' : 'secondary'} className="text-[10px] capitalize">
                          {bp.status || 'draft'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(bp)} className="h-8 w-8 p-0"><Edit2 className="size-3.5" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeletingBlueprint(bp)} className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /></Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <BlueprintWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        editingBlueprint={editingBlueprint}
        tags={tags}
        onOpenTagManager={() => setTagManagerOpen(true)}
        onSaved={() => {
          void fetchBlueprints();
          void fetchTags();
        }}
      />

      <AssessmentTagManagerDialog
        open={tagManagerOpen}
        onOpenChange={setTagManagerOpen}
        tags={tags}
        onChanged={() => {
          void fetchTags();
          void fetchBlueprints();
        }}
      />

      <Dialog open={Boolean(deletingBlueprint)} onOpenChange={(o) => !o && setDeletingBlueprint(null)}>
        <DialogContent className="max-w-md rounded-xl border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-destructive">Hapus Blueprint</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Hapus paket <strong>{deletingBlueprint?.name}</strong>? Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setDeletingBlueprint(null)}>Batal</Button>
            <Button variant="destructive" size="sm" onClick={handleDeleteConfirm}>Hapus</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ComponentFloatingPanel
        accent="chart-3"
        title="Cari & Filter Blueprint"
        activeFilterCount={activeFilterCount}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => void fetchBlueprints()}
        onReset={() => { setSearch(''); setVisualFilter('all'); }}
        onPrimaryAction={handleOpenCreate}
        primaryLabel="Blueprint Baru"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Cari nama atau kode paket..." value={search} onChange={(e) => setSearch(e.target.value)} className="h-8 pl-8 text-xs" />
        </div>
        <select value={visualFilter} onChange={(e) => setVisualFilter(e.target.value)} className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground">
          <option value="all">Semua Visual Mode</option>
          <option value="standard">Standard CBT</option>
          <option value="cpns">CPNS (CAT BKN)</option>
          <option value="tka">TKA / UTBK</option>
          <option value="akm">AKM Literasi</option>
          <option value="osn">OSN Olimpiade</option>
          <option value="omi">OMI Kompetisi</option>
        </select>
      </ComponentFloatingPanel>
    </div>
  );
}
