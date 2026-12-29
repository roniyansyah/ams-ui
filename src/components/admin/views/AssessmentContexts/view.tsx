'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  FilePlus2,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiService } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { SafeHtmlRenderer, type ContentFormat } from '@/lib/safe-html';
import { cn } from '@/lib/utils';
import { useAdminStore } from '@/store/useAdminStore';
import { alertActions } from '@/store/useAlertStore';
import { BloggerContentEditor } from '../AssessmentShared/BloggerContentEditor';
import { MediaUploadField } from '../AssessmentShared/MediaUploadField';
import { TaxonomyManagerDialog } from '../AssessmentShared/TaxonomyManagerDialog';
import {
  type AssessmentContextRecord,
  type AssessmentQuestionRecord,
  CONTEXT_MEDIA_META,
  type ContextMediaType,
  DIFFICULTY_META,
  QUESTION_TYPE_MAP,
  type TaxonomyItem,
  stripMarkupPreview,
} from '../AssessmentShared/types';

interface ContextStats {
  total_contexts: number;
  unlinked_contexts: number;
  total_topics: number;
}

const PAGE_SIZES = [6, 12, 24];

export default function AssessmentContextsView() {
  const addTab = useAdminStore((s) => s.addTab);

  const [contexts, setContexts] = useState<AssessmentContextRecord[]>([]);
  const [topics, setTopics] = useState<TaxonomyItem[]>([]);
  const [stats, setStats] = useState<ContextStats>({
    total_contexts: 0,
    unlinked_contexts: 0,
    total_topics: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // View / Filters / Pagination
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [mediaFilter, setMediaFilter] = useState<string>('all');
  const [relationFilter, setRelationFilter] = useState<'all' | 'linked' | 'unlinked'>('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(12);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Floating panel state (matches ContentPage / Branch pattern)
  const [panelOpen, setPanelOpen] = useState(false);

  // Topic Context Manager
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);

  // Create / Edit Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formTopicId, setFormTopicId] = useState<string>('none');
  const [formMediaType, setFormMediaType] = useState<ContextMediaType>('text');
  const [formMediaUrl, setFormMediaUrl] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formFormat, setFormFormat] = useState<ContentFormat>('markdown');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Detail Modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailContext, setDetailContext] = useState<AssessmentContextRecord | null>(null);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState<AssessmentContextRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadTopics = useCallback(async () => {
    try {
      const res = await apiService.assessment.getContextTopics();
      setTopics(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setTopics([]);
    }
  }, []);

  const loadContexts = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.assessment.getContexts({
        search: search.trim() || undefined,
        topic_id: topicFilter !== 'all' ? topicFilter : undefined,
        media_type: mediaFilter !== 'all' ? mediaFilter : undefined,
        relation: relationFilter !== 'all' ? relationFilter : undefined,
        page,
        per_page: perPage,
      });
      setContexts(Array.isArray(res?.data) ? res.data : []);
      if (res?.stats) setStats(res.stats);
      if (res?.meta) {
        setTotalPages(Number(res.meta.last_page || 1));
        setTotalItems(Number(res.meta.total || 0));
      }
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Gagal memuat daftar Context Bank.'));
      setContexts([]);
    } finally {
      setIsLoading(false);
    }
  }, [search, topicFilter, mediaFilter, relationFilter, page, perPage]);

  useEffect(() => {
    void loadTopics();
  }, [loadTopics]);

  useEffect(() => {
    void loadContexts();
  }, [loadContexts]);

  const activeFilterCount =
    (topicFilter !== 'all' ? 1 : 0) +
    (mediaFilter !== 'all' ? 1 : 0) +
    (relationFilter !== 'all' ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setSearchDraft('');
    setTopicFilter('all');
    setMediaFilter('all');
    setRelationFilter('all');
    setPage(1);
  };

  const openCreate = () => {
    setEditingId(null);
    setFormTitle('');
    setFormTopicId('none');
    setFormMediaType('text');
    setFormMediaUrl('');
    setFormBody('');
    setFormFormat('markdown');
    setIsFormOpen(true);
  };

  const openEdit = (item: AssessmentContextRecord) => {
    setEditingId(item.id);
    setFormTitle(item.title || '');
    setFormTopicId(item.topic_id ? String(item.topic_id) : 'none');
    setFormMediaType((item.media_type as ContextMediaType) || 'text');
    setFormMediaUrl(item.media_url || '');
    setFormBody(item.body_content || '');
    setFormFormat(item.content_format || 'markdown');
    setIsFormOpen(true);
  };

  const handleSaveContext = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formBody.trim()) {
      alertActions.error('Judul dan Isi Teks Wacana wajib diisi.');
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        title: formTitle.trim(),
        topic_id: formTopicId !== 'none' ? Number(formTopicId) : null,
        media_type: formMediaType,
        media_url: formMediaUrl.trim() || null,
        content_format: formFormat,
        body_content: formBody,
      };
      if (editingId) {
        await apiService.assessment.updateContext(editingId, payload);
        alertActions.success('Context berhasil diperbarui.');
      } else {
        await apiService.assessment.createContext(payload);
        alertActions.success('Context baru berhasil ditambahkan.');
      }
      setIsFormOpen(false);
      await Promise.all([loadContexts(), loadTopics()]);
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menyimpan Context.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDetail = async (item: AssessmentContextRecord) => {
    setDetailContext(item);
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const res = await apiService.assessment.getContext(item.id);
      if (res?.data) setDetailContext(res.data);
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal memuat detail Context.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAddQuestionForContext = (ctx: AssessmentContextRecord) => {
    addTab({
      title: 'Question Bank',
      view: 'assessment-questions',
      icon: 'ClipboardCheck',
      data: {
        action: 'create',
        prefillContextId: ctx.id,
        nonce: Date.now(),
      },
    });
  };

  const handleFilterQuestionByTag = (tagId: number, tagName: string) => {
    setDetailOpen(false);
    addTab({
      title: 'Question Bank',
      view: 'assessment-questions',
      icon: 'ClipboardCheck',
      data: {
        action: 'filter_tag',
        filterTagId: tagId,
        filterTagName: tagName,
        nonce: Date.now(),
      },
    });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await apiService.assessment.deleteContext(deleteTarget.id);
      alertActions.success(res?.message || 'Context berhasil dihapus.');
      setDeleteTarget(null);
      await Promise.all([loadContexts(), loadTopics()]);
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menghapus Context.'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Main Header Card (chart-2 accent) */}
      <Card className="overflow-hidden border-border">
        <div className="flex flex-col gap-4 border-b border-border bg-chart-2/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-chart-2 text-white">
              <Bookmark className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Context Bank
              </h1>
              <p className="text-xs text-muted-foreground">
                Kelola wacana, narasi, dan media stimulus yang terhubung dinamis ke berbagai soal di Question Bank.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsTopicModalOpen(true)}
              className="h-9 gap-1.5 whitespace-nowrap bg-background"
            >
              <Tag className="size-3.5 text-chart-2" />
              Kelola Topic Context
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={openCreate}
              className="h-9 gap-1.5 whitespace-nowrap bg-chart-2 text-white hover:bg-chart-2/90"
            >
              <Plus className="size-4" />
              Tambah Context
            </Button>
          </div>
        </div>

        {/* Statistics Row */}
        <div className="grid grid-cols-1 divide-y divide-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-4">
            <p className="text-xs text-muted-foreground">Total Context</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {stats.total_contexts}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setRelationFilter((prev) => (prev === 'unlinked' ? 'all' : 'unlinked'));
              setPage(1);
            }}
            className={cn(
              'px-5 py-4 text-left transition-colors hover:bg-muted/40',
              relationFilter === 'unlinked' && 'bg-chart-4/10'
            )}
          >
            <p className="text-xs text-muted-foreground">Belum Berelasi Question</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">
              {stats.unlinked_contexts}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setIsTopicModalOpen(true)}
            className="px-5 py-4 text-left transition-colors hover:bg-muted/40"
          >
            <p className="text-xs text-muted-foreground">Total Topic Context</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-chart-2">
              {stats.total_topics}
            </p>
          </button>
        </div>
      </Card>

      {/* Active filter summary strip */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          <span>
            Filter aktif: <strong className="text-foreground">{activeFilterCount}</strong> · Menampilkan{' '}
            <strong className="tabular-nums text-foreground">{totalItems}</strong> context
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={resetFilters} className="h-7 gap-1 text-xs">
            <RotateCcw className="size-3" /> Reset Filter
          </Button>
        </div>
      )}

      {/* Error State */}
      {errorMsg && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errorMsg}
        </div>
      )}

      {/* Content Area: Loading / Empty / List / Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card py-16 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin text-chart-2" />
          Memuat data Context Bank...
        </div>
      ) : contexts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <Bookmark className="mx-auto mb-3 size-8 text-muted-foreground/60" />
          <h3 className="text-sm font-semibold text-foreground">Belum ada Context yang cocok</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
            {activeFilterCount > 0
              ? 'Coba ubah atau reset filter pencarian Anda.'
              : 'Tambahkan wacana, data tabel, atau media pertama untuk dipakai ulang di berbagai soal.'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {activeFilterCount > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                Reset Filter
              </Button>
            )}
            <Button type="button" size="sm" onClick={openCreate} className="bg-chart-2 text-white hover:bg-chart-2/90">
              <Plus className="mr-1.5 size-4" /> Tambah Context
            </Button>
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <Card className="overflow-hidden border-border">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="border-b border-border bg-chart-2/10 text-xs font-semibold text-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Judul Context</th>
                  <th className="w-40 px-4 py-3 text-right">Jumlah Question</th>
                  <th className="w-48 px-4 py-3 text-left">Topic Context</th>
                  <th className="w-44 px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {contexts.map((ctx) => (
                  <tr key={ctx.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void openDetail(ctx)}
                        className="text-left group"
                      >
                        <p className="font-semibold text-foreground transition-colors group-hover:text-chart-2">
                          {ctx.title}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                          {CONTEXT_MEDIA_META[ctx.media_type]?.label || 'Teks'} · {stripMarkupPreview(ctx.body_content, 95)}
                        </p>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={cn(
                          'font-mono text-sm font-semibold tabular-nums',
                          ctx.questions_count === 0 ? 'text-chart-4' : 'text-foreground'
                        )}
                      >
                        {ctx.questions_count}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {ctx.topic?.name || 'Tanpa Topic'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => void openDetail(ctx)}
                          className="size-8 text-muted-foreground hover:text-chart-2"
                          title="Lihat Detail Context"
                        >
                          <Eye className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(ctx)}
                          className="size-8 text-muted-foreground hover:text-foreground"
                          title="Edit Context"
                        >
                          <Edit2 className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleAddQuestionForContext(ctx)}
                          className="size-8 text-muted-foreground hover:text-chart-3"
                          title="Tambah Question dengan Context ini"
                        >
                          <FilePlus2 className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(ctx)}
                          className="size-8 text-muted-foreground hover:text-destructive"
                          title="Hapus Context"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {contexts.map((ctx) => (
            <Card
              key={ctx.id}
              className="flex h-full flex-col justify-between border-border bg-card transition-colors hover:border-chart-2/60"
            >
              <button
                type="button"
                onClick={() => void openDetail(ctx)}
                className="flex-1 p-4 text-left"
              >
                <p className="text-xs text-muted-foreground">
                  {ctx.topic?.name || 'Tanpa Topic'} · {CONTEXT_MEDIA_META[ctx.media_type]?.label || 'Teks'}
                </p>
                <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold text-foreground">
                  {ctx.title}
                </h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  {stripMarkupPreview(ctx.body_content, 160)}
                </p>
              </button>
              <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
                <span className="text-xs tabular-nums text-muted-foreground">
                  <strong className={cn(ctx.questions_count === 0 ? 'text-chart-4' : 'text-foreground')}>
                    {ctx.questions_count}
                  </strong>{' '}
                  soal
                </span>
                <div className="flex items-center gap-0.5">
                  <Button type="button" variant="ghost" size="icon" className="size-8 hover:text-chart-2" onClick={() => void openDetail(ctx)} title="Lihat Detail">
                    <Eye className="size-3.5" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => openEdit(ctx)} title="Edit">
                    <Edit2 className="size-3.5" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="size-8 hover:text-chart-3" onClick={() => handleAddQuestionForContext(ctx)} title="Add Question">
                    <FilePlus2 className="size-3.5" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="size-8 hover:text-destructive" onClick={() => setDeleteTarget(ctx)} title="Delete">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination Footer */}
      {totalItems > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>Baris per halaman:</span>
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 rounded border border-input bg-background px-2 text-xs text-foreground"
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <span className="tabular-nums">Total {totalItems} context</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="tabular-nums">
              Halaman {page} dari {totalPages}
            </span>
            <Button type="button" variant="outline" size="icon" className="size-7" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="size-7" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Floating Bottom-Right Control Panel */}
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
        <AnimatePresence>
          {panelOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-[300px] max-w-[calc(100vw-2.5rem)] space-y-3 rounded-xl border border-border bg-card p-4 shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-xs font-semibold text-foreground">Kontrol & Filter Context Bank</span>
                <button type="button" onClick={() => setPanelOpen(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-4" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchDraft);
                  setPage(1);
                }}
                className="flex gap-1.5"
              >
                <Input
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Cari judul atau isi wacana..."
                  className="h-8 flex-1 text-xs"
                />
                <Button type="submit" size="icon" className="size-8 bg-chart-2 text-white hover:bg-chart-2/90">
                  <Search className="size-3.5" />
                </Button>
              </form>

              <div className="space-y-2">
                <Select value={topicFilter} onValueChange={(v) => { setTopicFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Semua Topic" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Topic Context</SelectItem>
                    {topics.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name} ({t.contexts_count ?? 0})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={mediaFilter} onValueChange={(v) => { setMediaFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Semua Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Type Context</SelectItem>
                    {Object.entries(CONTEXT_MEDIA_META).map(([k, m]) => (
                      <SelectItem key={k} value={k}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={relationFilter} onValueChange={(v) => { setRelationFilter(v as any); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Status Relasi</SelectItem>
                    <SelectItem value="linked">Sudah Berelasi Question</SelectItem>
                    <SelectItem value="unlinked">Belum Berelasi Question</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                <div className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium',
                      viewMode === 'list' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    <List className="size-3.5" /> List
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium',
                      viewMode === 'grid' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    <LayoutGrid className="size-3.5" /> Grid
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="outline" size="icon" className="size-8" onClick={() => void loadContexts()} title="Muat ulang">
                    <RefreshCw className="size-3.5" />
                  </Button>
                  <Button type="button" variant="outline" size="icon" className="size-8" onClick={resetFilters} title="Reset Filter">
                    <RotateCcw className="size-3.5" />
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2 rounded-full border border-chart-2/40 bg-card p-1.5 shadow-lg">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setViewMode((m) => (m === 'list' ? 'grid' : 'list'))}
            className="size-9 rounded-full text-muted-foreground hover:text-foreground"
            title="Ubah tampilan Grid / List"
          >
            {viewMode === 'list' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setPanelOpen((o) => !o)}
            className={cn('size-9 rounded-full', panelOpen ? 'bg-chart-2/15 text-chart-2' : 'text-muted-foreground')}
            title="Cari & Filter"
          >
            <SlidersHorizontal className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={openCreate}
            className="size-9 rounded-full bg-chart-2 text-white hover:bg-chart-2/90"
            title="Tambah Context Baru"
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>

      {/* Topic Context Manager Modal */}
      <TaxonomyManagerDialog
        open={isTopicModalOpen}
        onOpenChange={setIsTopicModalOpen}
        title="Kelola Topic Context"
        description="Tag sederhana untuk mengelompokkan wacana. Topic yang masih digunakan oleh Context tidak dapat dihapus."
        itemLabel="Topic Context"
        usageLabel="context"
        accent="chart-2"
        items={topics}
        getUsageCount={(item) => Number(item.contexts_count || 0)}
        onCreate={async (name) => {
          await apiService.assessment.createContextTopic({ name });
          await Promise.all([loadTopics(), loadContexts()]);
        }}
        onUpdate={async (id, name) => {
          await apiService.assessment.updateContextTopic(id, { name });
          await Promise.all([loadTopics(), loadContexts()]);
        }}
        onDelete={async (id) => {
          await apiService.assessment.deleteContextTopic(id);
          await Promise.all([loadTopics(), loadContexts()]);
        }}
      />

      {/* Create / Edit Context Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Context' : 'Tambah Context Baru'}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Judul dipakai sebagai label internal di Context Bank. Saat dipakai di Question Bank, hanya isi teks wacana dan medianya yang ditampilkan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveContext} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ctx-title" className="text-xs font-semibold">Judul Context</Label>
              <Input
                id="ctx-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Contoh: Wacana Ekonomi Digital Indonesia 2026"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Topic Context</Label>
                <Select value={formTopicId} onValueChange={setFormTopicId}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Pilih Topic..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tanpa Topic</SelectItem>
                    {topics.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Type Context</Label>
                <Select value={formMediaType} onValueChange={(v) => setFormMediaType(v as ContextMediaType)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CONTEXT_MEDIA_META).map(([k, m]) => (
                      <SelectItem key={k} value={k}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <MediaUploadField
              label="URL Media / Upload Media (Opsional)"
              value={formMediaUrl}
              onChange={setFormMediaUrl}
              mediaType={formMediaType}
              folder="assessment-contexts"
            />

            <BloggerContentEditor
              label="Isi Teks Wacana"
              value={formBody}
              onChange={setFormBody}
              format={formFormat}
              onFormatChange={setFormFormat}
              accent="chart-2"
              minHeightClass="min-h-[220px]"
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-chart-2 text-white hover:bg-chart-2/90"
              >
                {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editingId ? 'Simpan Perubahan' : 'Simpan Context'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail Context Popup + Linked Questions Table */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          {detailContext && (
            <>
              <DialogHeader>
                <p className="text-xs text-muted-foreground">
                  {detailContext.topic?.name || 'Tanpa Topic'} · {CONTEXT_MEDIA_META[detailContext.media_type]?.label || 'Teks'} ·{' '}
                  <span className="tabular-nums">{detailContext.questions_count} soal terkait</span>
                </p>
                <DialogTitle className="text-lg font-bold text-foreground">
                  {detailContext.title}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                {/* Media + Body Preview */}
                <div className="space-y-3 rounded-lg border border-chart-2/30 bg-chart-2/5 p-4">
                  {detailContext.media_url && (
                    <div>
                      {detailContext.media_type === 'audio' ? (
                        <audio src={detailContext.media_url} controls className="w-full" />
                      ) : detailContext.media_type === 'video' ? (
                        <video src={detailContext.media_url} controls className="max-h-60 w-full rounded bg-black/80" />
                      ) : (
                        <img
                          src={detailContext.media_url}
                          alt={detailContext.title}
                          referrerPolicy="no-referrer"
                          className="max-h-60 w-auto rounded object-contain"
                        />
                      )}
                    </div>
                  )}
                  <div className="text-sm leading-relaxed text-foreground">
                    <SafeHtmlRenderer
                      html={detailContext.body_content}
                      format={detailContext.content_format || 'markdown'}
                    />
                  </div>
                </div>

                {/* Linked Questions Table */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Daftar Question yang Menggunakan Context Ini
                    </h3>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleAddQuestionForContext(detailContext)}
                      className="h-8 gap-1.5 bg-chart-3 text-white hover:bg-chart-3/90"
                    >
                      <FilePlus2 className="size-3.5" /> Add Question
                    </Button>
                  </div>

                  {detailLoading ? (
                    <div className="flex items-center justify-center rounded-lg border border-border py-8 text-xs text-muted-foreground">
                      <Loader2 className="mr-2 size-4 animate-spin" /> Memuat daftar soal...
                    </div>
                  ) : !detailContext.questions || detailContext.questions.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                      Belum ada soal yang memakai wacana ini. Klik tombol <strong>Add Question</strong> untuk membuat soal pertama.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full min-w-[640px] text-xs">
                        <thead className="border-b border-border bg-muted/50 font-semibold text-foreground">
                          <tr>
                            <th className="px-3 py-2.5 text-left">Question</th>
                            <th className="w-32 px-3 py-2.5 text-left">Type Question</th>
                            <th className="w-40 px-3 py-2.5 text-left">Learning Topic</th>
                            <th className="w-24 px-3 py-2.5 text-left">Level</th>
                            <th className="w-40 px-3 py-2.5 text-left">Tag</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-card">
                          {detailContext.questions.map((q: AssessmentQuestionRecord) => (
                            <tr key={q.id} className="hover:bg-muted/30">
                              <td className="px-3 py-2.5 text-foreground">
                                {stripMarkupPreview(q.stem, 95)}
                              </td>
                              <td className="px-3 py-2.5 text-muted-foreground">
                                {QUESTION_TYPE_MAP[q.type]?.shortLabel || q.type}
                              </td>
                              <td className="px-3 py-2.5 text-muted-foreground">
                                {q.learning_topic?.name || '-'}
                              </td>
                              <td className={cn('px-3 py-2.5 font-semibold', DIFFICULTY_META[q.difficulty]?.className)}>
                                {DIFFICULTY_META[q.difficulty]?.label || q.difficulty}
                              </td>
                              <td className="px-3 py-2.5">
                                {q.tags && q.tags.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5">
                                    {q.tags.map((tg) => (
                                      <button
                                        key={tg.id}
                                        type="button"
                                        onClick={() => handleFilterQuestionByTag(tg.id, tg.name)}
                                        className="font-medium text-chart-2 underline-offset-2 hover:underline"
                                        title={`Filter Question Bank ke tag "${tg.name}"`}
                                      >
                                        {tg.name}
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>
                  Tutup
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const target = detailContext;
                    setDetailOpen(false);
                    openEdit(target);
                  }}
                  className="bg-chart-2 text-white hover:bg-chart-2/90"
                >
                  Edit Context
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Context?</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {deleteTarget && deleteTarget.questions_count > 0
                ? `"${deleteTarget.title}" sedang dipakai oleh ${deleteTarget.questions_count} soal. Jika dihapus, soal tersebut tetap tersimpan tetapi relasi wacananya akan dilepas.`
                : `Context "${deleteTarget?.title || ''}" akan dihapus permanen.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button type="button" variant="destructive" disabled={isDeleting} onClick={() => void confirmDelete()}>
              {isDeleting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
