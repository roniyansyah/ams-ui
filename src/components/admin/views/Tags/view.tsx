'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Edit3, Plus, RefreshCw, Search, Tag, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { PaginationControls } from '@/components/ui/pagination-controls';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import type { ProgramTag } from '@/types/sales';
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';

function unwrapArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object' && 'data' in value) return ((value as { data?: T[] }).data ?? []);
  return [];
}

type TagStatusFilter = 'all' | 'active' | 'inactive' | 'archived';

export default function TagsView() {
  const [tags, setTags] = useState<ProgramTag[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TagStatusFilter>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const perPage = 10;

  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<ProgramTag | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProgramTag | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [active, setActive] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.admin.tags.list({ include_archived: true });
      setTags(unwrapArray<ProgramTag>(response.data));
    } catch (error) {
      alertActions.error('Tag gagal dimuat', getErrorMessage(error, 'Daftar tag tidak tersedia.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const summary = useMemo(() => {
    const activeCount = tags.filter((t) => !t.archived_at && t.is_active).length;
    const inactiveCount = tags.filter((t) => !t.archived_at && !t.is_active).length;
    const archivedCount = tags.filter((t) => Boolean(t.archived_at)).length;
    return { total: tags.length, activeCount, inactiveCount, archivedCount };
  }, [tags]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    return tags.filter((tag) => {
      const matchSearch =
        !query ||
        `${tag.name} ${tag.code} ${tag.description ?? ''}`
          .toLocaleLowerCase('id-ID')
          .includes(query);
      const matchStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'archived'
            ? Boolean(tag.archived_at)
            : statusFilter === 'inactive'
              ? !tag.archived_at && !tag.is_active
              : !tag.archived_at && tag.is_active;
      return matchSearch && matchStatus;
    });
  }, [search, statusFilter, tags]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const paginated = useMemo(
    () => filtered.slice((page - 1) * perPage, page * perPage),
    [filtered, page]
  );

  const activeFilterCount = (search.trim() ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };

  const openForm = (tag?: ProgramTag) => {
    setSelected(tag ?? null);
    setCode(tag?.code ?? '');
    setName(tag?.name ?? '');
    setDescription(tag?.description ?? '');
    setSortOrder(String(tag?.sort_order ?? 0));
    setActive(tag?.is_active ?? true);
    setDialogOpen(true);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (selected) {
        await apiClient.admin.tags.update(selected.id, {
          name: name.trim(),
          description: description.trim() || null,
          sort_order: Number(sortOrder),
          is_active: active,
        });
      } else {
        await apiClient.admin.tags.create({
          code: code.trim().toLowerCase(),
          name: name.trim(),
          description: description.trim() || null,
          sort_order: Number(sortOrder),
          is_active: active,
        });
      }
      await load();
      setDialogOpen(false);
      alertActions.success('Tag tersimpan', `${name.trim()} siap digunakan pada Program.`);
    } catch (error) {
      alertActions.error('Tag gagal disimpan', getErrorMessage(error, 'Periksa kembali data tag.'));
      setLoading(false);
    }
  };

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    setLoading(true);
    try {
      await apiClient.admin.tags.remove(archiveTarget.id);
      await load();
      alertActions.success('Tag diarsipkan', `${archiveTarget.name} tidak lagi tersedia untuk Program baru.`);
      setArchiveTarget(null);
    } catch (error) {
      alertActions.error('Tag gagal diarsipkan', getErrorMessage(error, 'Tag masih digunakan atau tidak dapat diarsipkan.'));
      setLoading(false);
    }
  };

  const renderStatusBadge = (tag: ProgramTag) => {
    if (tag.archived_at) {
      return <Badge variant="secondary" className="text-[10px]">Archived</Badge>;
    }
    if (!tag.is_active) {
      return (
        <Badge className="bg-chart-4/15 text-chart-4 border-chart-4/30 text-[10px]">
          Inactive
        </Badge>
      );
    }
    return (
      <Badge className="bg-chart-3/15 text-chart-3 border-chart-3/30 text-[10px]">
        Active
      </Badge>
    );
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-chart-2">
            Workspace · Program Taxonomy
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Tag Program
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola klasifikasi reusable untuk katalog, filter, dan pengelompokan Program. Tag tidak memicu business logic.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`size-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button onClick={() => openForm()} className="bg-chart-2 text-white hover:bg-chart-2/90">
            <Plus className="size-4 mr-1.5" /> Tambah Tag
          </Button>
        </div>
      </div>

      {/* Clickable Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'all' ? 'border-chart-2/60 bg-chart-2/5' : 'border-border hover:border-chart-2/40'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Total Tag</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{summary.total}</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'active' ? 'border-chart-3/60 bg-chart-3/5' : 'border-chart-3/30 hover:border-chart-3/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-3">Active</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{summary.activeCount}</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('inactive')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'inactive' ? 'border-chart-4/60 bg-chart-4/5' : 'border-chart-4/30 hover:border-chart-4/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-4">Inactive</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">{summary.inactiveCount}</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('archived')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'archived' ? 'border-foreground/40 bg-muted/60' : 'border-border hover:border-foreground/30'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Archived</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{summary.archivedCount}</p>
        </button>
      </div>

      {/* Content */}
      {viewMode === 'list' ? (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Tag</th>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Deskripsi</th>
                  <th className="px-4 py-3">Urutan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading && tags.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                      Memuat daftar tag...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                      <Tag className="mx-auto mb-2 size-6 opacity-50" />
                      Belum ada tag yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  paginated.map((tag) => (
                    <tr key={tag.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-semibold text-foreground">{tag.name}</td>
                      <td className="px-4 py-3">
                        <code className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground">
                          {tag.code}
                        </code>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground max-w-md truncate">
                        {tag.description || 'Tanpa deskripsi'}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {tag.sort_order ?? 0}
                      </td>
                      <td className="px-4 py-3">{renderStatusBadge(tag)}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            disabled={Boolean(tag.archived_at)}
                            onClick={() => openForm(tag)}
                            aria-label={`Edit ${tag.name}`}
                          >
                            <Edit3 className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:bg-destructive/10"
                            disabled={Boolean(tag.archived_at)}
                            onClick={() => setArchiveTarget(tag)}
                            aria-label={`Arsipkan ${tag.name}`}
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
          <div className="border-t border-border p-4">
            <PaginationControls
              currentPage={page}
              lastPage={Math.max(1, Math.ceil(filtered.length / perPage))}
              total={filtered.length}
              from={filtered.length ? (page - 1) * perPage + 1 : 0}
              to={Math.min(page * perPage, filtered.length)}
              onPageChange={setPage}
              itemLabel="tag"
              isLoading={loading}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {loading && tags.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <div key={item} className="h-28 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
              <Tag className="mx-auto mb-2 size-7 opacity-50" />
              <p className="text-sm font-medium text-foreground">Belum ada tag yang sesuai filter</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {paginated.map((tag) => (
                <div
                  key={tag.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-chart-2/40"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-foreground truncate">{tag.name}</h3>
                        <code className="mt-0.5 inline-block rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {tag.code}
                        </code>
                      </div>
                      {renderStatusBadge(tag)}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {tag.description || 'Tanpa deskripsi'}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      Urutan #{tag.sort_order ?? 0}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        disabled={Boolean(tag.archived_at)}
                        onClick={() => openForm(tag)}
                        aria-label={`Edit ${tag.name}`}
                      >
                        <Edit3 className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive hover:bg-destructive/10"
                        disabled={Boolean(tag.archived_at)}
                        onClick={() => setArchiveTarget(tag)}
                        aria-label={`Arsipkan ${tag.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="rounded-xl border border-border bg-card p-4">
            <PaginationControls
              currentPage={page}
              lastPage={Math.max(1, Math.ceil(filtered.length / perPage))}
              total={filtered.length}
              from={filtered.length ? (page - 1) * perPage + 1 : 0}
              to={Math.min(page * perPage, filtered.length)}
              onPageChange={setPage}
              itemLabel="tag"
              isLoading={loading}
            />
          </div>
        </div>
      )}

      {/* Floating Control Panel */}
      <ComponentFloatingPanel
        accent="chart-2"
        title="Cari & Filter Tag"
        activeFilterCount={activeFilterCount}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => void load()}
        onReset={resetFilters}
        onPrimaryAction={() => openForm()}
        primaryLabel="Tambah Tag"
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Cari Tag</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama, kode, deskripsi..."
                className="h-9 pl-8 text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Status</Label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TagStatusFilter)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">Semua Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
      </ComponentFloatingPanel>

      {/* Form Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !loading && setDialogOpen(open)}>
        <DialogContent className="border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <Tag className="size-4 text-chart-2" />
              {selected ? `Edit ${selected.name}` : 'Tambah Tag Baru'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Kode tag bersifat permanen setelah dibuat.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="tag-code" className="text-xs font-semibold">Kode</Label>
              <Input
                id="tag-code"
                required
                pattern="[a-z0-9_\-]+"
                disabled={Boolean(selected)}
                value={code}
                onChange={(event) => setCode(event.target.value.toLowerCase())}
                placeholder="misal: snbt-2026"
                className="bg-background border-input text-foreground"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tag-name" className="text-xs font-semibold">Nama</Label>
              <Input
                id="tag-name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="bg-background border-input text-foreground"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tag-description" className="text-xs font-semibold">Deskripsi</Label>
              <textarea
                id="tag-description"
                maxLength={2000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="min-h-20 rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div className="grid gap-1.5">
                <Label htmlFor="tag-order" className="text-xs font-semibold">Urutan</Label>
                <Input
                  id="tag-order"
                  type="number"
                  min="0"
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                  className="bg-background border-input text-foreground tabular-nums"
                />
              </div>
              <label className="flex h-10 items-center gap-2.5 text-sm font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(event) => setActive(event.target.checked)}
                  className="size-4 accent-primary"
                />
                Tag aktif
              </label>
            </div>
            <DialogFooter className="border-t border-border pt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="bg-chart-2 text-white hover:bg-chart-2/90"
              >
                {loading ? 'Menyimpan…' : 'Simpan Tag'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Archive Confirmation Dialog (no window.confirm) */}
      <Dialog open={Boolean(archiveTarget)} onOpenChange={(open) => !open && setArchiveTarget(null)}>
        <DialogContent className="max-w-md border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Arsipkan Tag</DialogTitle>
            <DialogDescription className="text-xs">
              Tag <strong>{archiveTarget?.name}</strong> tidak akan lagi tersedia untuk Program baru, namun tetap tampil pada Program yang sudah menggunakannya.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setArchiveTarget(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={() => void confirmArchive()} disabled={loading}>
              Arsipkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
