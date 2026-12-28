'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Code2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/loaders';
import { type ViewMode } from '@/components/ui/view-toggle';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { SafeHtmlRenderer } from '@/lib/safe-html';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { ContentPageEditor, type ContentPagePayload, type ContentPageRecord } from './editor';

const PAGE_SIZE_OPTIONS = [5, 10, 15, 25];

function formatDateShort(iso?: string) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getFormatBadgeLabel(fmt?: string) {
  if (fmt === 'markdown') return 'MD';
  if (fmt === 'latex') return 'LaTeX';
  if (fmt === 'html') return 'HTML';
  return 'Auto';
}

export default function ContentPagesView() {
  const [pages, setPages] = useState<ContentPageRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<'list' | 'editor'>('list');
  const [editingPage, setEditingPage] = useState<ContentPageRecord | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Filter & Pagination state
  const [search, setSearch] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editorFilter, setEditorFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updated_desc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalPagesCount, setTotalPagesCount] = useState(0);

  // Floating bottom-right panel state
  const [floatingPanel, setFloatingPanel] = useState<'search' | 'filter' | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);

  // Quick preview / Delete modal
  const [quickPage, setQuickPage] = useState<ContentPageRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContentPageRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (floatingRef.current && !floatingRef.current.contains(e.target as Node)) {
        setFloatingPanel(null);
      }
    };
    if (floatingPanel) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [floatingPanel]);

  const fetchPages = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.cms.pages.list({
        page,
        per_page: perPage,
        search: search || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        editor_mode: editorFilter !== 'all' ? editorFilter : undefined,
        sort: sortBy,
      });
      const list = Array.isArray(res?.data) ? res.data : [];
      setPages(list);
      const meta = (res as any)?.meta;
      setTotalPagesCount(meta?.total ?? list.length);
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat daftar Content Page.'));
    } finally {
      setIsLoading(false);
    }
  }, [page, perPage, search, statusFilter, editorFilter, sortBy]);

  useEffect(() => {
    void fetchPages();
  }, [fetchPages]);

  const activeFilters = useMemo(() => {
    const items: Array<{ key: string; label: string; clear: () => void }> = [];
    if (search) items.push({ key: 'search', label: `Cari: "${search}"`, clear: () => { setSearch(''); setSearchDraft(''); setPage(1); } });
    if (statusFilter !== 'all') items.push({ key: 'status', label: `Status: ${statusFilter === 'published' ? 'Published' : 'Draft'}`, clear: () => { setStatusFilter('all'); setPage(1); } });
    if (editorFilter !== 'all') items.push({ key: 'editor', label: `Editor: ${editorFilter === 'code' ? 'Code (HTML)' : 'Visual'}`, clear: () => { setEditorFilter('all'); setPage(1); } });
    if (sortBy !== 'updated_desc') items.push({ key: 'sort', label: `Urut: ${sortBy}`, clear: () => { setSortBy('updated_desc'); setPage(1); } });
    return items;
  }, [search, statusFilter, editorFilter, sortBy]);

  const resetAllFilters = () => {
    setSearch('');
    setSearchDraft('');
    setStatusFilter('all');
    setEditorFilter('all');
    setSortBy('updated_desc');
    setPage(1);
    setFloatingPanel(null);
  };

  const totalPaginationPages = Math.max(1, Math.ceil(totalPagesCount / perPage));
  const safePage = Math.min(page, totalPaginationPages);
  const rangeFrom = totalPagesCount > 0 ? (safePage - 1) * perPage + 1 : 0;
  const rangeTo = totalPagesCount > 0 ? Math.min(safePage * perPage, totalPagesCount) : 0;

  const handleOpenCreate = () => {
    setEditingPage(null);
    setMode('editor');
  };

  const handleOpenEdit = (record: ContentPageRecord) => {
    setEditingPage(record);
    setMode('editor');
  };

  const handleSavePage = async (payload: ContentPagePayload) => {
    if (editingPage) {
      await apiClient.cms.pages.update(editingPage.id, payload);
      alertActions.success(
        'Content Page diperbarui',
        `${payload.title} tersedia di /${payload.slug} (${payload.status === 'published' ? 'Published' : 'Draft'}).`
      );
    } else {
      await apiClient.cms.pages.create(payload);
      alertActions.success(
        payload.status === 'published' ? 'Content Page dipublikasikan' : 'Draft berhasil disimpan',
        `${payload.title} dibuat dengan alamat /${payload.slug}.`
      );
    }
    setMode('list');
    setEditingPage(null);
    await fetchPages();
  };

  const handleToggleStatus = async (record: ContentPageRecord) => {
    const nextStatus = record.status === 'published' ? 'draft' : 'published';
    setTogglingId(record.id);
    try {
      await apiClient.cms.pages.updateStatus(record.id, nextStatus);
      alertActions.success(
        nextStatus === 'published' ? 'Halaman dipublikasikan' : 'Dikembalikan ke Draft',
        `${record.title} sekarang berstatus ${nextStatus === 'published' ? 'Published' : 'Draft'}.`
      );
      await fetchPages();
    } catch (err) {
      alertActions.error('Gagal mengubah status', getErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const handleCopyUrl = async (slug: string) => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/${slug}` : `/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      alertActions.success('Tautan disalin', url);
    } catch {
      alertActions.success('Alamat halaman', url);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await apiClient.cms.pages.remove(deleteTarget.id);
      alertActions.success('Halaman dihapus', `${deleteTarget.title} telah dihapus dan dilepas dari Layout Page.`);
      setDeleteTarget(null);
      await fetchPages();
    } catch (err) {
      alertActions.error('Gagal menghapus halaman', getErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  if (mode === 'editor') {
    return (
      <ContentPageEditor
        initialData={editingPage}
        onCancel={() => {
          setMode('list');
          setEditingPage(null);
        }}
        onSave={handleSavePage}
      />
    );
  }

  return (
    <div className="space-y-5 pb-20">
      {/* Clean Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Content Page
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola halaman statis dengan URL sesuai slug dan gunakan sebagai sumber konten di menu Layout Page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchPages()}
            disabled={isLoading}
            className="h-9 border-chart-3/35 hover:bg-chart-3/10"
          >
            <RefreshCw className={cn('mr-1.5 size-3.5', isLoading && 'animate-spin')} />
            Muat Ulang
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleOpenCreate}
            className="h-9 bg-chart-3 font-semibold text-white hover:bg-chart-3/90 dark:text-slate-950"
          >
            <Plus className="mr-1.5 size-4" />
            Tambah Halaman
          </Button>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Filter aktif:</span>
          {activeFilters.map((f) => (
            <Badge
              key={f.key}
              variant="outline"
              className="gap-1.5 border-chart-3/40 bg-chart-3/10 pr-1 font-medium text-chart-3"
            >
              {f.label}
              <button
                type="button"
                onClick={f.clear}
                className="rounded-full p-0.5 hover:bg-chart-3/20"
                aria-label={`Hapus filter ${f.label}`}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Reset semua
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Main Directory Card (chart-3 Forest/Emerald Palette) */}
      <Card className="overflow-hidden border-chart-3/35 bg-card shadow-sm">
        {/* Solid chart-3 Header Strip */}
        <div className="flex items-center justify-between gap-3 border-b border-chart-3/30 bg-chart-3 px-4 py-3 text-white dark:text-slate-950 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/15 dark:bg-slate-950/15">
              {viewMode === 'grid' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold uppercase tracking-wider sm:text-[13px]">
                {viewMode === 'grid' ? 'Grid Content Page' : 'Daftar Content Page'}
              </p>
              <p className="truncate text-[11px] tabular-nums opacity-85">
                {rangeFrom}–{rangeTo} dari {totalPagesCount} halaman
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide dark:bg-slate-950/15">
            {viewMode === 'grid' ? 'Grid' : 'List'}
          </span>
        </div>

        {isLoading && pages.length === 0 ? (
          <div className="flex min-h-56 items-center justify-center p-8">
            <Spinner className="mr-2 size-5 text-chart-3" />
            <span className="text-sm text-muted-foreground">Memuat halaman statis...</span>
          </div>
        ) : pages.length === 0 ? (
          <div className="grid min-h-56 place-items-center p-8 text-center">
            <div>
              <FileText className="mx-auto mb-3 size-9 text-muted-foreground" />
              <p className="text-sm font-semibold text-foreground">Belum ada halaman statis yang sesuai</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Buat halaman baru (seperti Tentang Kami, FAQ, atau Promo) agar bisa diakses publik via slug.
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                {activeFilters.length > 0 && (
                  <Button variant="outline" size="sm" onClick={resetAllFilters}>
                    Reset Filter
                  </Button>
                )}
                <Button size="sm" onClick={handleOpenCreate} className="bg-chart-3 text-white hover:bg-chart-3/90 dark:text-slate-950">
                  <Plus className="mr-1.5 size-3.5" />
                  Tambah Halaman
                </Button>
              </div>
            </div>
          </div>
        ) : viewMode === 'list' ? (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border md:hidden">
              {pages.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setQuickPage(item)}
                  className="cursor-pointer space-y-2.5 p-4 transition-colors hover:bg-chart-3/5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="mt-0.5 truncate font-mono text-xs text-chart-3">/{item.slug}</p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuLabel>Aksi Halaman</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => handleOpenEdit(item)}>
                          <Edit3 className="mr-2 size-4" /> Edit Halaman
                        </DropdownMenuItem>
                        {item.status === 'published' && (
                          <DropdownMenuItem asChild>
                            <a href={`/${item.slug}`} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="mr-2 size-4" /> Buka URL Publik
                            </a>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => void handleCopyUrl(item.slug)}>
                          <Copy className="mr-2 size-4" /> Salin Link
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void handleToggleStatus(item)}>
                          <Globe className="mr-2 size-4" /> {item.status === 'published' ? 'Jadikan Draft' : 'Publikasikan'}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 className="mr-2 size-4" /> Hapus
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] font-semibold',
                        item.status === 'published'
                          ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                          : 'border-chart-4/40 bg-chart-4/10 text-chart-4'
                      )}
                    >
                      {item.status === 'published' ? 'Published' : 'Draft'}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">
                      {item.editor_mode === 'code' ? 'Code (HTML)' : 'Visual'}
                    </Badge>
                    {(item.used_in_layout_count || 0) > 0 && (
                      <Badge variant="outline" className="border-chart-4/40 bg-chart-4/10 text-[10px] text-chart-4">
                        {item.used_in_layout_count}x di Beranda
                      </Badge>
                    )}
                    <span className="ml-auto text-[11px] text-muted-foreground">{formatDateShort(item.updated_at)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b-2 border-chart-3/30 bg-chart-3/10 text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                  <tr>
                    <th className="px-4 py-3 sm:px-5">Judul &amp; URL Slug</th>
                    <th className="px-4 py-3">Mode Editor</th>
                    <th className="px-4 py-3">Tautan Beranda</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Diperbarui</th>
                    <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {pages.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setQuickPage(item)}
                      className="cursor-pointer transition-colors hover:bg-chart-3/5"
                    >
                      <td className="px-4 py-3.5 sm:px-5">
                        <div className="flex items-center gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-chart-3/30 bg-chart-3/10 text-chart-3">
                            <FileText className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">{item.title}</p>
                            <div className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-chart-3">
                              <Link2 className="size-3 shrink-0" />
                              <span className="truncate">/{item.slug}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="gap-1 text-[11px] font-medium">
                            {item.editor_mode === 'code' ? (
                              <>
                                <Code2 className="size-3 text-chart-2" /> Code
                              </>
                            ) : (
                              <>
                                <Wand2 className="size-3 text-chart-3" /> Visual
                              </>
                            )}
                          </Badge>
                          {item.content_format && item.content_format !== 'html' && (
                            <Badge variant="outline" className="border-chart-4/40 bg-chart-4/10 text-[10px] font-semibold text-chart-4">
                              {getFormatBadgeLabel(item.content_format)}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {(item.used_in_layout_count || 0) > 0 ? (
                          <Badge variant="outline" className="border-chart-4/40 bg-chart-4/10 text-[11px] font-medium text-chart-4">
                            Dipakai ({item.used_in_layout_count})
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Belum ditautkan</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[11px] font-semibold',
                            item.status === 'published'
                              ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                              : 'border-chart-4/40 bg-chart-4/10 text-chart-4'
                          )}
                        >
                          {item.status === 'published' ? 'Published' : 'Draft'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        <p>{formatDateShort(item.updated_at)}</p>
                        <p className="text-[11px]">{item.author?.name || 'Admin'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right sm:px-5" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8 rounded-lg hover:bg-chart-3/10">
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel>Aksi Halaman</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => setQuickPage(item)}>
                              <Eye className="mr-2 size-4" /> Pratinjau Cepat
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleOpenEdit(item)}>
                              <Edit3 className="mr-2 size-4" /> Edit Halaman
                            </DropdownMenuItem>
                            {item.status === 'published' && (
                              <DropdownMenuItem asChild>
                                <a href={`/${item.slug}`} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="mr-2 size-4" /> Buka URL Publik
                                </a>
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => void handleCopyUrl(item.slug)}>
                              <Copy className="mr-2 size-4" /> Salin Link
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={togglingId === item.id}
                              onClick={() => void handleToggleStatus(item)}
                            >
                              {togglingId === item.id ? (
                                <Loader2 className="mr-2 size-4 animate-spin" />
                              ) : (
                                <Globe className="mr-2 size-4" />
                              )}
                              {item.status === 'published' ? 'Jadikan Draft' : 'Publikasikan'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setDeleteTarget(item)}
                            >
                              <Trash2 className="mr-2 size-4" /> Hapus Halaman
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          /* Grid View */
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
            {pages.map((item) => (
              <article
                key={item.id}
                onClick={() => setQuickPage(item)}
                className="flex cursor-pointer flex-col rounded-2xl border border-border bg-card p-4 transition-colors hover:border-chart-3/45 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-chart-3/30 bg-chart-3/10 text-chart-3">
                    <FileText className="size-4" />
                  </div>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] font-semibold',
                        item.status === 'published'
                          ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                          : 'border-chart-4/40 bg-chart-4/10 text-chart-4'
                      )}
                    >
                      {item.status === 'published' ? 'Published' : 'Draft'}
                    </Badge>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-7 rounded-lg">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleOpenEdit(item)}>
                          <Edit3 className="mr-2 size-4" /> Edit Halaman
                        </DropdownMenuItem>
                        {item.status === 'published' && (
                          <DropdownMenuItem asChild>
                            <a href={`/${item.slug}`} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="mr-2 size-4" /> Buka URL Publik
                            </a>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => void handleCopyUrl(item.slug)}>
                          <Copy className="mr-2 size-4" /> Salin Link
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 className="mr-2 size-4" /> Hapus
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                <h3 className="mt-3 line-clamp-1 text-sm font-semibold text-foreground">{item.title}</h3>
                <p className="mt-0.5 truncate font-mono text-[11px] text-chart-3">/{item.slug}</p>
                <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                  {item.excerpt || 'Belum ada ringkasan halaman.'}
                </p>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    {item.editor_mode === 'code' ? <Code2 className="size-3" /> : <Wand2 className="size-3" />}
                    {item.editor_mode === 'code' ? 'Code' : 'Visual'}
                  </span>
                  {(item.used_in_layout_count || 0) > 0 && (
                    <Badge variant="outline" className="border-chart-4/40 bg-chart-4/10 text-[10px] text-chart-4">
                      {item.used_in_layout_count}x Beranda
                    </Badge>
                  )}
                  <span>{formatDateShort(item.updated_at)}</span>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Unified Solid chart-3 Pagination Footer */}
        <div className="flex flex-col gap-3 border-t-2 border-chart-3/30 bg-chart-3/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-foreground/80 sm:justify-start">
            <div className="flex items-center gap-2">
              <span className="font-medium">Per hal.</span>
              <Select
                value={String(perPage)}
                onValueChange={(value) => {
                  setPerPage(Number(value));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-[66px] border-chart-3/35 bg-background text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <span className="tabular-nums text-muted-foreground">
              Menampilkan <strong className="text-foreground">{rangeFrom}–{rangeTo}</strong> dari{' '}
              <strong className="text-foreground">{totalPagesCount}</strong> halaman
            </span>
          </div>

          <div className="flex items-center justify-between gap-1.5 sm:justify-end">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={safePage <= 1 || isLoading}
                onClick={() => setPage(1)}
                aria-label="Halaman pertama"
                className="size-8 rounded-lg border-chart-3/30 bg-background text-foreground hover:bg-chart-3 hover:text-white disabled:opacity-40"
              >
                <ChevronsLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={safePage <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="size-8 rounded-lg border-chart-3/30 bg-background text-foreground hover:bg-chart-3 hover:text-white disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </Button>
            </div>

            <span className="min-w-[84px] rounded-lg border border-chart-3/35 bg-background px-2.5 py-1.5 text-center text-xs font-semibold tabular-nums text-foreground">
              {safePage} / {totalPaginationPages}
            </span>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={safePage >= totalPaginationPages || isLoading}
                onClick={() => setPage((p) => Math.min(totalPaginationPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="size-8 rounded-lg border-chart-3/30 bg-background text-foreground hover:bg-chart-3 hover:text-white disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={safePage >= totalPaginationPages || isLoading}
                onClick={() => setPage(totalPaginationPages)}
                aria-label="Halaman terakhir"
                className="size-8 rounded-lg border-chart-3/30 bg-background text-foreground hover:bg-chart-3 hover:text-white disabled:opacity-40"
              >
                <ChevronsRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Floating Bottom-Right Panel (chart-3 accent, matching Branch/User/Mentor) */}
      <div ref={floatingRef} className="fixed bottom-4 right-4 z-40 flex items-end gap-2.5 sm:bottom-6 sm:right-6">
        <AnimatePresence>
          {floatingPanel === 'search' && (
            <motion.div
              key="cp-search-panel"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-[calc(100vw-6.5rem)] max-w-xs overflow-hidden rounded-2xl border border-chart-3/35 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-chart-3/20 bg-chart-3/10 px-3.5 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <Search className="size-3.5 text-chart-3" /> Cari Halaman
                </span>
                <button type="button" onClick={() => setFloatingPanel(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-3.5" />
                </button>
              </div>
              <form
                className="space-y-2.5 p-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchDraft.trim());
                  setPage(1);
                }}
              >
                <Input
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Cari judul, slug, atau penulis..."
                  className="h-9 text-xs"
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      setSearchDraft('');
                      setSearch('');
                      setPage(1);
                    }}
                  >
                    Bersihkan
                  </Button>
                  <Button type="submit" size="sm" className="h-7 bg-chart-3 text-xs text-white hover:bg-chart-3/90 dark:text-slate-950">
                    Cari
                  </Button>
                </div>
              </form>
            </motion.div>
          )}

          {floatingPanel === 'filter' && (
            <motion.div
              key="cp-filter-panel"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-[calc(100vw-6.5rem)] max-w-xs overflow-hidden rounded-2xl border border-chart-3/35 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-chart-3/20 bg-chart-3/10 px-3.5 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <SlidersHorizontal className="size-3.5 text-chart-3" /> Filter &amp; Urutan
                </span>
                <button type="button" onClick={() => setFloatingPanel(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="space-y-3 p-3.5">
                <div className="space-y-1">
                  <Label className="text-[11px]">Status Publikasi</Label>
                  <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Status</SelectItem>
                      <SelectItem value="published">Published</SelectItem>
                      <SelectItem value="draft">Draft</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">Mode Editor</Label>
                  <Select value={editorFilter} onValueChange={(v) => { setEditorFilter(v); setPage(1); }}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Mode</SelectItem>
                      <SelectItem value="visual">Visual (WYSIWYG)</SelectItem>
                      <SelectItem value="code">Code (HTML)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">Urutkan</Label>
                  <Select value={sortBy} onValueChange={(v) => { setSortBy(v); setPage(1); }}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="updated_desc">Terakhir Diperbarui</SelectItem>
                      <SelectItem value="created_desc">Terbaru Dibuat</SelectItem>
                      <SelectItem value="title_asc">Judul (A–Z)</SelectItem>
                      <SelectItem value="title_desc">Judul (Z–A)</SelectItem>
                      <SelectItem value="usage_desc">Paling Dipakai di Beranda</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={resetAllFilters}>
                    Reset
                  </Button>
                  <Button type="button" size="sm" className="h-7 bg-chart-3 text-xs text-white hover:bg-chart-3/90 dark:text-slate-950" onClick={() => setFloatingPanel(null)}>
                    Terapkan
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Vertical Floating Action Buttons */}
        <div className="flex flex-col items-center gap-2">
          {activeFilters.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={resetAllFilters}
              title="Reset semua filter"
              className="size-10 rounded-full border-chart-4/45 bg-card text-chart-4 shadow-md hover:border-chart-4 hover:bg-chart-4/10"
            >
              <RotateCcw className="size-4" />
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
            title={viewMode === 'list' ? 'Ubah ke Grid' : 'Ubah ke List'}
            className="size-10 rounded-full border-chart-3/45 bg-card text-chart-3 shadow-md hover:bg-chart-3/10"
          >
            {viewMode === 'list' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setFloatingPanel((p) => (p === 'filter' ? null : 'filter'))}
            title="Filter & urutan"
            className={cn(
              'relative size-10 rounded-full shadow-md',
              floatingPanel === 'filter'
                ? 'border-chart-3 bg-chart-3 text-white hover:bg-chart-3/90 dark:text-slate-950'
                : 'border-chart-3/45 bg-card text-chart-3 hover:bg-chart-3/10'
            )}
          >
            <SlidersHorizontal className="size-4" />
            {activeFilters.length > 0 && (
              <span className="absolute -right-1 -top-1 inline-flex size-4 items-center justify-center rounded-full border border-chart-3 bg-background text-[10px] font-bold text-chart-3">
                {activeFilters.length}
              </span>
            )}
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={() => setFloatingPanel((p) => (p === 'search' ? null : 'search'))}
            title="Cari halaman"
            className="size-11 rounded-full bg-chart-3 text-white shadow-lg hover:bg-chart-3/90 dark:text-slate-950"
          >
            <Search className="size-4" />
          </Button>
        </div>
      </div>

      {/* Quick Preview Dialog */}
      <Dialog open={Boolean(quickPage)} onOpenChange={(open) => !open && setQuickPage(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto p-0">
          {quickPage && (
            <>
              <DialogHeader className="border-b border-chart-3/25 bg-chart-3/10 px-6 pb-4 pt-5 pr-12 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] font-semibold',
                      quickPage.status === 'published'
                        ? 'border-chart-3/40 bg-chart-3/15 text-chart-3'
                        : 'border-chart-4/40 bg-chart-4/15 text-chart-4'
                    )}
                  >
                    {quickPage.status === 'published' ? 'Published' : 'Draft'}
                  </Badge>
                  <Badge variant="outline" className="border-chart-4/40 bg-chart-4/10 text-[10px] font-semibold text-chart-4">
                    {getFormatBadgeLabel(quickPage.content_format)}
                  </Badge>
                  <span className="font-mono text-xs text-chart-3">/{quickPage.slug}</span>
                </div>
                <DialogTitle className="mt-1.5 text-xl">{quickPage.title}</DialogTitle>
                <DialogDescription>{quickPage.excerpt || 'Pratinjau cepat isi halaman statis.'}</DialogDescription>
              </DialogHeader>
              <div className="px-6 py-5">
                <SafeHtmlRenderer html={quickPage.content} format={quickPage.content_format || 'auto'} />
              </div>
              <DialogFooter className="border-t border-border bg-muted/30 px-6 py-3">
                <Button variant="outline" size="sm" onClick={() => void handleCopyUrl(quickPage.slug)}>
                  <Copy className="mr-1.5 size-3.5" /> Salin Link
                </Button>
                {quickPage.status === 'published' && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={`/${quickPage.slug}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-1.5 size-3.5" /> Buka Laman
                    </a>
                  </Button>
                )}
                <Button
                  size="sm"
                  className="bg-chart-3 text-white hover:bg-chart-3/90 dark:text-slate-950"
                  onClick={() => {
                    const target = quickPage;
                    setQuickPage(null);
                    handleOpenEdit(target);
                  }}
                >
                  <Edit3 className="mr-1.5 size-3.5" /> Edit Halaman
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus Content Page?</DialogTitle>
            <DialogDescription>
              Halaman <strong>{deleteTarget?.title}</strong> (<span className="font-mono">/{deleteTarget?.slug}</span>) akan
              dihapus permanen.
              {(deleteTarget?.used_in_layout_count || 0) > 0 && (
                <span className="mt-2 block rounded-lg border border-chart-4/40 bg-chart-4/10 p-2 text-xs text-foreground">
                  Perhatian: halaman ini sedang ditautkan di {deleteTarget?.used_in_layout_count} titik pada Layout Page dan
                  akan otomatis dilepas.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
              Batal
            </Button>
            <Button variant="destructive" size="sm" onClick={() => void handleConfirmDelete()} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
