'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Copy,
  Check,
  Download,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  HardDrive,
  Headphones,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Video,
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
import { apiClient } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';
import { useSalesStore } from '@/store/useSalesStore';
import type { MediaAsset } from '@/types/sales';
import { MediaContentViewer } from '@/components/shared/MediaContentViewer';
import { formatBytes } from '@/lib/media';
import { MediaLibraryForm } from './form';
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';

type MediaTypeFilter = 'all' | 'pdf' | 'video_embed' | 'audio' | 'external_link' | 'document';

function formatDuration(seconds?: number): string {
  const s = Number(seconds || 0);
  if (s <= 0) return '—';
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}j ${mins}m`;
  if (mins > 0) return rem > 0 ? `${mins}m ${rem}d` : `${mins} mnt`;
  return `${rem} dtk`;
}

function formatTotalHours(seconds: number): string {
  if (!seconds) return '0.0 jam';
  return `${(seconds / 3600).toFixed(1)} jam`;
}

function mediaTypeLabel(asset: MediaAsset): string {
  const t = String(asset.media_type || '').toLowerCase();
  if (t === 'video_embed') return 'Video Embed';
  if (t === 'external_link') return 'External Link';
  if (t === 'audio') return 'Audio';
  if (t === 'pdf' || asset.extension?.toLowerCase() === 'pdf') return 'PDF';
  return asset.extension?.toUpperCase() || 'Dokumen';
}

export default function MediaLibraryView() {
  const { adminPrograms, fetchAdminPrograms } = useSalesStore();

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [topics, setTopics] = useState<Array<{ id: number; name: string; code?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProgramId, setSelectedProgramId] = useState<string>('all');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<MediaTypeFilter>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');

  const [storageBytes, setStorageBytes] = useState(0);
  const [totalEstimatedSeconds, setTotalEstimatedSeconds] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<MediaAsset | null>(null);
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);
  const [deletingAsset, setDeletingAsset] = useState<MediaAsset | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const inFlightRef = useRef(false);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(handler);
  }, [search]);

  useEffect(() => {
    apiClient.learning.topics
      .list()
      .then((res) => setTopics(res?.data ?? []))
      .catch(() => setTopics([]));
  }, []);

  const loadAssets = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    try {
      const response = await apiClient.admin.mediaLibrary.list({
        search: debouncedSearch.trim() || undefined,
        program_id: selectedProgramId !== 'all' ? selectedProgramId : undefined,
        learning_topic_id: selectedTopicId !== 'all' ? selectedTopicId : undefined,
        type: selectedType !== 'all' ? selectedType : undefined,
        folder: selectedFolder !== 'all' ? selectedFolder : undefined,
        per_page: 100,
      });
      const items = Array.isArray(response.data) ? response.data : [];
      setAssets(items);
      setStorageBytes(
        response.meta?.total_storage_bytes ??
          items.reduce((acc, curr) => acc + (curr.size_bytes || 0), 0)
      );
      setTotalEstimatedSeconds(
        response.meta?.total_estimated_seconds ??
          items.reduce((acc, curr) => acc + (curr.estimated_seconds || 0), 0)
      );
    } catch (err) {
      alertActions.error('Gagal memuat media', getErrorMessage(err, 'Media library tidak dapat diakses.'));
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [debouncedSearch, selectedProgramId, selectedTopicId, selectedType, selectedFolder]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  useEffect(() => {
    if (adminPrograms.length === 0) void fetchAdminPrograms({ per_page: 100 });
  }, [adminPrograms.length, fetchAdminPrograms]);

  const handleDeleteConfirm = async () => {
    if (!deletingAsset) return;
    setIsDeleting(true);
    try {
      await apiClient.admin.mediaLibrary.remove(
        deletingAsset.id,
        deleteReason.trim() || 'Menghapus media dari Media Library'
      );
      alertActions.success('Media Dihapus', `${deletingAsset.title || deletingAsset.original_name} dihapus.`);
      setDeletingAsset(null);
      setDeleteReason('');
      void loadAssets();
    } catch (err) {
      alertActions.error('Gagal menghapus berkas', getErrorMessage(err, 'Media tidak dapat dihapus.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyUrl = (asset: MediaAsset) => {
    const url = asset.source_url || asset.cdn_url || asset.view_url || asset.url;
    if (!url) return;
    void navigator.clipboard.writeText(url);
    setCopiedId(asset.id);
    alertActions.success('Tautan Disalin', 'URL sumber media disalin ke clipboard.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getMediaIcon = (asset: MediaAsset) => {
    const t = String(asset.media_type || '').toLowerCase();
    const m = String(asset.mime_type || '').toLowerCase();
    const e = String(asset.extension || '').toLowerCase();
    if (t === 'video_embed' || m.startsWith('video/') || ['mp4', 'webm', 'mov'].includes(e)) {
      return <Video className="size-4 text-chart-3" />;
    }
    if (t === 'external_link') return <Link2 className="size-4 text-chart-5" />;
    if (t === 'audio' || m.startsWith('audio/')) return <Headphones className="size-4 text-chart-4" />;
    if (m.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(e)) {
      return <ImageIcon className="size-4 text-chart-2" />;
    }
    return <FileText className="size-4 text-destructive" />;
  };

  const availableFolders = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (a.folder) set.add(a.folder);
    });
    return Array.from(set);
  }, [assets]);

  const activeFilterCount =
    (debouncedSearch.trim() ? 1 : 0) +
    (selectedProgramId !== 'all' ? 1 : 0) +
    (selectedTopicId !== 'all' ? 1 : 0) +
    (selectedType !== 'all' ? 1 : 0) +
    (selectedFolder !== 'all' ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setSelectedProgramId('all');
    setSelectedTopicId('all');
    setSelectedType('all');
    setSelectedFolder('all');
  };

  const openCreate = () => {
    setEditingAsset(null);
    setFormOpen(true);
  };

  const openEdit = (asset: MediaAsset) => {
    setEditingAsset(asset);
    setFormOpen(true);
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Header Card */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
            <FolderOpen className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground">Media Library</h1>
              <Badge variant="outline" className="text-[10px] border-chart-2/30 bg-chart-2/10 text-chart-2">
                System → Student
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Kelola PDF, video embed, audio, dan tautan eksternal lengkap dengan estimasi durasi belajar &amp; izin unduh.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void loadAssets()} disabled={loading} className="gap-1.5">
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button type="button" size="sm" onClick={openCreate} className="gap-1.5 bg-chart-2 text-white hover:bg-chart-2/90">
            <Plus className="size-4" />
            Tambah Media
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total Media</span>
            <HardDrive className="size-4 text-chart-2" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{assets.length}</p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">Aset aktif tersimpan</span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total Jam Belajar</span>
            <Clock className="size-4 text-chart-3" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
            {formatTotalHours(totalEstimatedSeconds)}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground tabular-nums">
            {Math.round(totalEstimatedSeconds / 60)} menit estimasi
          </span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Kapasitas Storage</span>
            <Layers className="size-4 text-chart-4" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{formatBytes(storageBytes)}</p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">Berkas upload lokal/cloud</span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Downloadable</span>
            <Download className="size-4 text-chart-5" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
            {assets.filter((a) => a.is_downloadable !== false).length}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground tabular-nums">
            {assets.filter((a) => a.is_downloadable === false).length} View Only
          </span>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-chart-2/30 bg-chart-2/5 px-3 py-2 text-xs text-muted-foreground">
          <span>
            Filter aktif (<strong className="tabular-nums text-chart-2">{activeFilterCount}</strong>) ·{' '}
            <strong className="tabular-nums text-foreground">{assets.length}</strong> aset tampil.
          </span>
          <button type="button" onClick={resetFilters} className="text-xs font-medium text-chart-2 hover:underline">
            Reset Filter
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-60 items-center justify-center rounded-xl border border-border bg-card">
          <Loader2 className="size-6 animate-spin text-chart-2" />
        </div>
      ) : assets.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <FolderOpen className="size-8 text-muted-foreground mb-2" />
          <h3 className="text-sm font-semibold text-foreground">Belum Ada Aset Media</h3>
          <p className="mt-1 text-xs text-muted-foreground max-w-sm">
            Tambahkan modul PDF, video YouTube/embed, audio, atau tautan eksternal untuk digunakan pada Program.
          </p>
          <Button type="button" size="sm" onClick={openCreate} className="mt-4 gap-1.5 bg-chart-2 text-white hover:bg-chart-2/90">
            <Plus className="size-4" /> Tambah Media
          </Button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Media Duration</th>
                  <th className="px-4 py-3">Learning Topic</th>
                  <th className="px-4 py-3">Use in Component</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {assets.map((asset) => {
                  const displayTitle = asset.title || asset.original_name;
                  const src = asset.source_url || asset.view_url || asset.url || '';
                  const downloadable = asset.is_downloadable !== false;
                  return (
                    <tr key={asset.id} className="hover:bg-muted/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
                            {getMediaIcon(asset)}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setPreviewAsset(asset)}
                              className="font-semibold text-foreground hover:text-chart-2 hover:underline text-left line-clamp-1"
                            >
                              {displayTitle}
                            </button>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                              {downloadable ? (
                                <span className="inline-flex items-center gap-0.5 text-chart-2">
                                  <Download className="size-2.5" /> Downloadable
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 text-chart-4">
                                  <EyeOff className="size-2.5" /> View Only
                                </span>
                              )}
                              {asset.size_bytes > 0 && <span className="tabular-nums">· {formatBytes(asset.size_bytes)}</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="text-[10px] font-medium whitespace-nowrap">
                          {mediaTypeLabel(asset)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 max-w-44">
                        <span className="block truncate font-mono text-[11px] text-muted-foreground" title={src}>
                          {src || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap text-foreground">
                        {formatDuration(asset.estimated_seconds)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {asset.learning_topic?.name || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" className="text-[10px] tabular-nums whitespace-nowrap">
                          {asset.usage_count ?? 0} komponen
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewAsset(asset)} className="h-8 w-8 p-0" title="Pratinjau">
                            <Eye className="size-3.5" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => openEdit(asset)} className="h-8 w-8 p-0" title="Edit Metadata">
                            <Edit2 className="size-3.5" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleCopyUrl(asset)} className="h-8 w-8 p-0" title="Salin URL">
                            {copiedId === asset.id ? <Check className="size-3.5 text-chart-2" /> : <Copy className="size-3.5" />}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingAsset(asset)}
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                            title="Hapus"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {assets.map((asset) => {
            const displayTitle = asset.title || asset.original_name;
            const downloadable = asset.is_downloadable !== false;
            return (
              <div key={asset.id} className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-chart-2/50">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted shrink-0">
                      {getMediaIcon(asset)}
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button type="button" onClick={() => setPreviewAsset(asset)} className="rounded p-1.5 text-muted-foreground hover:text-chart-2" title="Pratinjau">
                        <Eye className="size-3.5" />
                      </button>
                      <button type="button" onClick={() => openEdit(asset)} className="rounded p-1.5 text-muted-foreground hover:text-foreground" title="Edit">
                        <Edit2 className="size-3.5" />
                      </button>
                      <button type="button" onClick={() => setDeletingAsset(asset)} className="rounded p-1.5 text-muted-foreground hover:text-destructive" title="Hapus">
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                  <h4 onClick={() => setPreviewAsset(asset)} className="mt-3 cursor-pointer text-xs font-semibold text-foreground hover:text-chart-2 line-clamp-2">
                    {displayTitle}
                  </h4>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <Badge variant="outline" className="text-[10px] py-0">{mediaTypeLabel(asset)}</Badge>
                    <span className="text-muted-foreground tabular-nums">{formatDuration(asset.estimated_seconds)}</span>
                  </div>
                  {asset.learning_topic?.name && (
                    <p className="mt-1.5 text-[11px] text-muted-foreground truncate">Topik: {asset.learning_topic.name}</p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[10px]">
                  <span className={downloadable ? 'text-chart-2 font-medium' : 'text-chart-4 font-medium'}>
                    {downloadable ? 'Downloadable' : 'View Only'}
                  </span>
                  <span className="text-muted-foreground tabular-nums">{asset.usage_count ?? 0} komponen</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Dialog open={formOpen} onOpenChange={(open) => { setFormOpen(open); if (!open) setEditingAsset(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0 bg-transparent border-0">
          <DialogTitle className="sr-only">Formulir Media Library</DialogTitle>
          <DialogDescription className="sr-only">Tambah atau ubah metadata aset media</DialogDescription>
          <MediaLibraryForm
            editingAsset={editingAsset}
            topics={topics}
            onSuccess={() => {
              setFormOpen(false);
              setEditingAsset(null);
              void loadAssets();
            }}
            onCancel={() => {
              setFormOpen(false);
              setEditingAsset(null);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Preview Modal */}
      <Dialog open={Boolean(previewAsset)} onOpenChange={(open) => !open && setPreviewAsset(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-xl border border-border bg-card p-6 overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-base font-bold text-foreground truncate">
              {previewAsset?.title || previewAsset?.original_name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {previewAsset ? `${mediaTypeLabel(previewAsset)} · ${formatDuration(previewAsset.estimated_seconds)} · ${previewAsset.is_downloadable !== false ? 'Downloadable' : 'View Only'}` : ''}
            </DialogDescription>
          </DialogHeader>
          {previewAsset && (
            <div className="mt-3 flex-1 overflow-y-auto space-y-4">
              <MediaContentViewer
                title={previewAsset.title || previewAsset.original_name}
                mediaAsset={previewAsset}
                defaultHeight={420}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" size="sm" onClick={() => { const a = previewAsset; setPreviewAsset(null); openEdit(a); }} className="gap-1.5 text-xs">
                  <Edit2 className="size-3.5" /> Edit Metadata
                </Button>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => handleCopyUrl(previewAsset)} className="gap-1.5 text-xs">
                    <Copy className="size-3.5" /> Salin URL
                  </Button>
                  {previewAsset.is_downloadable !== false && (previewAsset.download_url || previewAsset.source_url || previewAsset.url) && (
                    <a
                      href={previewAsset.download_url || previewAsset.source_url || previewAsset.url || '#'}
                      download={previewAsset.original_name}
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-chart-2 px-3 text-xs font-medium text-white hover:bg-chart-2/90"
                    >
                      <Download className="size-3.5" /> Unduh
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Modal */}
      <Dialog open={Boolean(deletingAsset)} onOpenChange={(open) => !isDeleting && !open && setDeletingAsset(null)}>
        <DialogContent className="max-w-md rounded-xl border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-destructive">Hapus Aset Media</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Hapus <strong>{deletingAsset?.title || deletingAsset?.original_name}</strong> dari Media Library?
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 space-y-3">
            <Input
              placeholder="Alasan penghapusan (opsional)"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              className="h-9 text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setDeletingAsset(null)} disabled={isDeleting}>Batal</Button>
              <Button type="button" variant="destructive" size="sm" onClick={handleDeleteConfirm} disabled={isDeleting}>
                {isDeleting && <Loader2 className="size-3.5 animate-spin mr-1.5" />} Hapus
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ComponentFloatingPanel
        accent="chart-2"
        title="Cari & Filter Media"
        activeFilterCount={activeFilterCount}
        viewMode={viewMode === 'grid' ? 'grid' : 'list'}
        onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'table')}
        onRefresh={() => void loadAssets()}
        onReset={resetFilters}
        onPrimaryAction={openCreate}
        primaryLabel="Tambah Media"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari judul, folder, topik..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-8 text-xs"
          />
        </div>
        <select
          aria-label="Filter tipe media"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value as MediaTypeFilter)}
          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
        >
          <option value="all">Semua Tipe Media</option>
          <option value="pdf">Document PDF</option>
          <option value="video_embed">Video Embed</option>
          <option value="audio">Audio</option>
          <option value="external_link">External Link</option>
          <option value="document">Dokumen Office</option>
        </select>
        <select
          aria-label="Filter Learning Topic"
          value={selectedTopicId}
          onChange={(e) => setSelectedTopicId(e.target.value)}
          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
        >
          <option value="all">Semua Learning Topic</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <select
          aria-label="Filter Program"
          value={selectedProgramId}
          onChange={(e) => setSelectedProgramId(e.target.value)}
          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
        >
          <option value="all">Semua Program</option>
          <option value="none">Global (Tanpa Program)</option>
          {adminPrograms.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        {availableFolders.length > 0 && (
          <select
            aria-label="Filter Folder"
            value={selectedFolder}
            onChange={(e) => setSelectedFolder(e.target.value)}
            className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
          >
            <option value="all">Semua Folder</option>
            {availableFolders.map((f) => (
              <option key={f} value={f}>Folder: {f}</option>
            ))}
          </select>
        )}
      </ComponentFloatingPanel>
    </div>
  );
}
