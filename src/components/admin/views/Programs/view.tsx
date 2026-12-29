'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  CalendarDays,
  Edit3,
  Files,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Tags,
} from 'lucide-react';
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
import { PaginationControls } from '@/components/ui/pagination-controls';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { useSalesStore } from '@/store/useSalesStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useAdminStore } from '@/store/useAdminStore';
import type {
  ComponentDefinition,
  Program,
  ProgramBatch,
  ProgramComponent,
  ProgramComponentContent,
  ProgramTag,
  ProgramWizardPayload,
} from '@/types/sales';
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';
import { ProgramForm } from './form';
import { ProgramDeliveryDialog } from './ProgramDeliveryDialog';

const statusLabels: Record<Program['status'], string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  UNPUBLISHED: 'Unpublished',
  ARCHIVED: 'Archived',
};

function unwrapArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object' && 'data' in value) return ((value as { data?: T[] }).data ?? []);
  return [];
}

function currency(value: string): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value));
}

type ConfirmAction =
  | { type: 'transition'; program: Program; action: 'publish' | 'unpublish' | 'archive' | 'restore' }
  | { type: 'delete'; program: Program };

export default function ProgramsView() {
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const canCreate = hasPermission('program.create');
  const canUpdate = hasPermission('program.update');
  const canPublish = hasPermission('program.publish');
  const canArchive = hasPermission('program.archive');
  const canManageSessions = hasPermission('program-session.manage');
  const canManageMentors = hasPermission('mentor-assignment.manage');
  const canManageContent = hasPermission(['program-content.view', 'program-content.manage']);
  const canViewDefinitions = hasPermission('component-definition.view');
  const addTab = useAdminStore((state) => state.addTab);

  const {
    adminPrograms,
    fetchAdminPrograms,
    createProgram,
    updateProgram,
    deleteProgram,
    transitionProgram,
    isLoading,
    error,
  } = useSalesStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Program['status']>('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState<'ALL' | Program['visibility']>('ALL');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const perPage = 8;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [batches, setBatches] = useState<ProgramBatch[]>([]);
  const [tags, setTags] = useState<ProgramTag[]>([]);
  const [definitions, setDefinitions] = useState<ComponentDefinition[]>([]);
  const [formLoading, setFormLoading] = useState(false);
  const [deliveryProgram, setDeliveryProgram] = useState<Program | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const loadAll = async () => {
    await Promise.all([
      fetchAdminPrograms({ per_page: 100 }),
      apiClient.admin.tags.list().then((response) => setTags(unwrapArray<ProgramTag>(response.data))),
      canViewDefinitions
        ? apiClient.admin.componentDefinitions
            .list()
            .then((response) => setDefinitions(unwrapArray<ComponentDefinition>(response.data)))
        : Promise.resolve(),
    ]).catch(() => undefined);
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canViewDefinitions, fetchAdminPrograms]);

  const summary = useMemo(() => {
    return {
      total: adminPrograms.length,
      published: adminPrograms.filter((p) => p.status === 'PUBLISHED').length,
      draft: adminPrograms.filter((p) => p.status === 'DRAFT').length,
      unpublished: adminPrograms.filter((p) => p.status === 'UNPUBLISHED').length,
      archived: adminPrograms.filter((p) => p.status === 'ARCHIVED').length,
    };
  }, [adminPrograms]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    return adminPrograms.filter((program) => {
      const matchSearch =
        !query ||
        [program.name, program.slug, program.status, ...(program.tags?.map((tag) => tag.name) ?? [])].some(
          (value) => value.toLocaleLowerCase('id-ID').includes(query)
        );
      const matchStatus = statusFilter === 'ALL' || program.status === statusFilter;
      const matchVisibility = visibilityFilter === 'ALL' || program.visibility === visibilityFilter;
      return matchSearch && matchStatus && matchVisibility;
    });
  }, [adminPrograms, search, statusFilter, visibilityFilter]);

  const paginated = useMemo(
    () => filtered.slice((page - 1) * perPage, page * perPage),
    [filtered, page]
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, visibilityFilter]);

  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0) +
    (visibilityFilter !== 'ALL' ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setVisibilityFilter('ALL');
    setPage(1);
  };

  const openCreate = () => {
    setSelectedProgram(null);
    setBatches([]);
    setDialogOpen(true);
  };

  const openEdit = async (program: Program) => {
    setFormLoading(true);
    setDialogOpen(true);
    try {
      const [programResponse, batchResponse] = await Promise.all([
        apiClient.admin.programs.get(program.id),
        apiClient.admin.programs.batches.list(program.id),
      ]);
      setSelectedProgram(programResponse.data ?? program);
      setBatches(unwrapArray<ProgramBatch>(batchResponse.data));
    } catch (requestError) {
      alertActions.error('Editor gagal dimuat', getErrorMessage(requestError, 'Detail program tidak tersedia.'));
      setDialogOpen(false);
    } finally {
      setFormLoading(false);
    }
  };

  const saveComposition = async (program: Program, payload: ProgramWizardPayload) => {
    const validTagIds = payload.tag_ids.filter((id) => typeof id === 'number' && id > 0);

    const processedComponents = await Promise.all(
      payload.components.map(async (comp) => {
        let configuration = { ...(comp.configuration ?? {}) };
        const pendingFile = (comp as { pendingFile?: File }).pendingFile;
        if (pendingFile) {
          try {
            const uploadRes = await apiClient.admin.mediaAssets.upload(
              program.id,
              pendingFile,
              `Mengunggah materi untuk ${comp.label || 'komponen'}`
            );
            const uploadedAsset = uploadRes.data;
            if (uploadedAsset?.id) {
              configuration = {
                ...configuration,
                media_asset_id: uploadedAsset.id,
                media_name: uploadedAsset.original_name,
                media_size: uploadedAsset.size_bytes,
              };
            }
          } catch (err) {
            console.error('Gagal mengunggah file materi:', err);
          }
        }

        return {
          id: comp.id,
          component_definition_id: comp.component_definition_id,
          is_enabled: comp.is_enabled,
          label: comp.label,
          sort_order: comp.sort_order,
          configuration,
        };
      })
    );

    const [, syncedComponentsRes] = await Promise.all([
      apiClient.admin.programs.syncTags(program.id, validTagIds, payload.reason),
      apiClient.admin.programs.syncComponents(program.id, processedComponents, payload.reason),
      apiClient.admin.programs.syncRelations(program.id, payload.children, payload.reason),
    ]);

    await Promise.all([
      ...payload.batches.map((batch) =>
        batch.id
          ? apiClient.admin.programs.batches.update(program.id, batch.id, batch)
          : apiClient.admin.programs.batches.create(program.id, batch)
      ),
      ...payload.delete_batch_ids.map((batchId) =>
        apiClient.admin.programs.batches.remove(program.id, batchId)
      ),
    ]);

    const syncedComponents = unwrapArray<ProgramComponent>(syncedComponentsRes?.data);
    for (const comp of processedComponents) {
      const config = comp.configuration as Record<string, unknown>;
      if (!config || (!config.title && !config.body && !config.external_url && !config.media_asset_id)) {
        continue;
      }

      const match = syncedComponents.find(
        (c) => (comp.id && c.id === comp.id) || c.component_definition_id === comp.component_definition_id
      );
      if (match?.id && match.handler_template !== 'NATIVE') {
        try {
          const contentsRes = await apiClient.admin.programContents.list(program.id, match.id);
          const existingList = unwrapArray<ProgramComponentContent>(contentsRes.data);
          const first = existingList[0];
          const contentPayload = {
            title: (config.title as string) || comp.label || 'Materi Utama',
            summary: (config.summary as string) || null,
            body: (config.body as string) || null,
            external_url: (config.external_url as string) || null,
            media_asset_id: (config.media_asset_id as number) || null,
            payload: {
              content_type: config.content_type,
              drive_preview_url: config.drive_preview_url,
              is_pdf: config.is_pdf,
            },
            status: config.is_published ? ('PUBLISHED' as const) : ('DRAFT' as const),
            sort_order: comp.sort_order,
            reason: payload.reason || 'Sinkronisasi konten materi dari wizard program',
          };
          if (first?.id) {
            await apiClient.admin.programContents.update(program.id, match.id, first.id, contentPayload);
          } else {
            await apiClient.admin.programContents.create(program.id, match.id, contentPayload);
          }
        } catch {
          // Continue gracefully
        }
      }
    }
  };

  const submit = async (payload: ProgramWizardPayload) => {
    setFormLoading(true);
    try {
      const program = selectedProgram
        ? await updateProgram(selectedProgram.id, payload.basics)
        : await createProgram(payload.basics);
      await saveComposition(program, payload);
      await fetchAdminPrograms({ per_page: 100 });
      alertActions.success('Konfigurasi tersimpan', `${program.name} dan seluruh komposisinya telah diperbarui.`);
      setDialogOpen(false);
      setSelectedProgram(null);
    } catch (requestError) {
      alertActions.error('Program gagal disimpan', getErrorMessage(requestError, 'Periksa kembali konfigurasi program.'));
    } finally {
      setFormLoading(false);
    }
  };

  const executeConfirmAction = async () => {
    if (!confirmAction) return;
    if (confirmAction.type === 'transition') {
      const { program, action } = confirmAction;
      const label =
        action === 'publish'
          ? 'mempublikasikan'
          : action === 'unpublish'
            ? 'menarik publikasi'
            : action === 'archive'
              ? 'mengarsipkan'
              : 'memulihkan';
      try {
        await transitionProgram(program.id, action, `${label} program melalui administrasi`);
        alertActions.success('Status diperbarui', `${program.name} berhasil diperbarui.`);
      } catch (requestError) {
        alertActions.error('Status gagal diperbarui', getErrorMessage(requestError, 'Status program tidak dapat diubah.'));
      }
    } else {
      try {
        await deleteProgram(confirmAction.program.id);
        alertActions.success('Program dihapus', `${confirmAction.program.name} telah dihapus.`);
      } catch (requestError) {
        alertActions.error('Program gagal dihapus', getErrorMessage(requestError, 'Draft program tidak dapat dihapus.'));
      }
    }
    setConfirmAction(null);
  };

  const renderStatusBadge = (status: Program['status']) => {
    if (status === 'PUBLISHED') {
      return (
        <Badge className="bg-chart-3/15 text-chart-3 border-chart-3/30 text-[10px]">
          {statusLabels[status]}
        </Badge>
      );
    }
    if (status === 'DRAFT') {
      return (
        <Badge className="bg-chart-4/15 text-chart-4 border-chart-4/30 text-[10px]">
          {statusLabels[status]}
        </Badge>
      );
    }
    if (status === 'UNPUBLISHED') {
      return (
        <Badge className="bg-chart-2/15 text-chart-2 border-chart-2/30 text-[10px]">
          {statusLabels[status]}
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="text-[10px]">
        {statusLabels[status]}
      </Badge>
    );
  };

  const renderActionsMenu = (program: Program) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Aksi ${program.name}`} className="size-8">
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Aksi program</DropdownMenuLabel>
        {canUpdate && (
          <DropdownMenuItem onClick={() => void openEdit(program)}>
            <Edit3 className="mr-2 size-4" /> Edit konfigurasi
          </DropdownMenuItem>
        )}
        {canManageContent && (
          <DropdownMenuItem
            onClick={() =>
              addTab({
                title: `Isi · ${program.name}`,
                view: 'program-content',
                icon: 'Files',
                data: { programId: program.id, programName: program.name },
              })
            }
          >
            <Files className="mr-2 size-4" /> Kelola isi (Detail)
          </DropdownMenuItem>
        )}
        {canManageSessions && (
          <DropdownMenuItem onClick={() => setDeliveryProgram(program)}>
            <CalendarDays className="mr-2 size-4" /> Kelola Batch &amp; Sesi
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {canPublish && (program.status === 'DRAFT' || program.status === 'UNPUBLISHED') && (
          <DropdownMenuItem onClick={() => setConfirmAction({ type: 'transition', program, action: 'publish' })}>
            Publikasikan
          </DropdownMenuItem>
        )}
        {canPublish && program.status === 'PUBLISHED' && (
          <DropdownMenuItem onClick={() => setConfirmAction({ type: 'transition', program, action: 'unpublish' })}>
            Tarik publikasi
          </DropdownMenuItem>
        )}
        {canArchive && program.status !== 'ARCHIVED' && (
          <DropdownMenuItem onClick={() => setConfirmAction({ type: 'transition', program, action: 'archive' })}>
            <Archive className="mr-2 size-4" /> Arsipkan
          </DropdownMenuItem>
        )}
        {canArchive && program.status === 'ARCHIVED' && (
          <DropdownMenuItem onClick={() => setConfirmAction({ type: 'transition', program, action: 'restore' })}>
            Pulihkan sebagai draft
          </DropdownMenuItem>
        )}
        {canUpdate && program.status === 'DRAFT' && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => setConfirmAction({ type: 'delete', program })}
            >
              Hapus draft
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-chart-3">
            Workspace · Learning Operations
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Master Program
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola katalog, komposisi komponen Layer 3, collection, dan batch pelaksanaan dari satu workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => void loadAll()} disabled={isLoading}>
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          {canCreate && (
            <Button onClick={openCreate} className="bg-chart-3 text-white hover:bg-chart-3/90">
              <Plus className="size-4 mr-1.5" /> Tambah Program
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Clickable Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'ALL' ? 'border-chart-3/60 bg-chart-3/5' : 'border-border hover:border-chart-3/40'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Total Program</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{summary.total}</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('PUBLISHED')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'PUBLISHED' ? 'border-chart-3/60 bg-chart-3/5' : 'border-chart-3/30 hover:border-chart-3/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-3">Published</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{summary.published}</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('DRAFT')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'DRAFT' ? 'border-chart-4/60 bg-chart-4/5' : 'border-chart-4/30 hover:border-chart-4/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-4">Draft</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">{summary.draft}</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('UNPUBLISHED')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'UNPUBLISHED' ? 'border-chart-2/60 bg-chart-2/5' : 'border-chart-2/30 hover:border-chart-2/60'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-chart-2">Unpublished</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-2">{summary.unpublished}</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('ARCHIVED')}
          className={`rounded-xl border bg-card p-4 text-left transition-colors ${
            statusFilter === 'ARCHIVED' ? 'border-foreground/40 bg-muted/60' : 'border-border hover:border-foreground/30'
          }`}
        >
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Archived</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{summary.archived}</p>
        </button>
      </div>

      {/* Content */}
      {viewMode === 'list' ? (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Program</th>
                  <th className="px-4 py-3">Harga Dasar</th>
                  <th className="px-4 py-3">Komponen</th>
                  <th className="px-4 py-3">Tag</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Visibilitas</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading && adminPrograms.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      Memuat daftar program...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                      <BookOpen className="mx-auto mb-2 size-6 opacity-50" />
                      Program tidak ditemukan. Ubah pencarian atau filter.
                    </td>
                  </tr>
                ) : (
                  paginated.map((program) => {
                    const activeComps = (program.components ?? []).filter((c) => c.is_enabled !== false).length;
                    return (
                      <tr key={program.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-chart-3/20 bg-chart-3/10 text-chart-3">
                              <BookOpen className="size-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-foreground truncate max-w-xs">{program.name}</div>
                              <div className="text-[11px] font-mono text-muted-foreground truncate">/{program.slug}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium tabular-nums text-foreground whitespace-nowrap">
                          {currency(program.base_price)}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-muted-foreground whitespace-nowrap">
                          {activeComps} aktif
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {program.tags?.slice(0, 2).map((tag) => (
                              <Badge key={tag.id} variant="outline" className="text-[10px] font-normal py-0 px-1.5">
                                <Tags className="mr-1 size-2.5" />
                                {tag.name}
                              </Badge>
                            ))}
                            {(program.tags?.length ?? 0) > 2 && (
                              <Badge variant="secondary" className="text-[10px] py-0 px-1.5 tabular-nums">
                                +{(program.tags?.length ?? 0) - 2}
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">{renderStatusBadge(program.status)}</td>
                        <td className="px-4 py-3 text-[11px] font-mono uppercase text-muted-foreground whitespace-nowrap">
                          {program.visibility}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {renderActionsMenu(program)}
                        </td>
                      </tr>
                    );
                  })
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
              itemLabel="program"
              isLoading={isLoading}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {isLoading && adminPrograms.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <div key={item} className="h-40 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
              <BookOpen className="mx-auto mb-2 size-7 opacity-50" />
              <p className="text-sm font-medium text-foreground">Program tidak ditemukan</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {paginated.map((program) => {
                const activeComps = (program.components ?? []).filter((c) => c.is_enabled !== false).length;
                return (
                  <div
                    key={program.id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-chart-3/40"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-chart-3/20 bg-chart-3/10 text-chart-3">
                            <BookOpen className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-semibold text-sm text-foreground truncate">{program.name}</h3>
                            <p className="text-[11px] font-mono text-muted-foreground truncate">/{program.slug}</p>
                          </div>
                        </div>
                        {renderActionsMenu(program)}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {renderStatusBadge(program.status)}
                        <Badge variant="outline" className="text-[10px] font-mono uppercase">
                          {program.visibility}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">
                          {activeComps} komponen
                        </Badge>
                      </div>

                      {program.tags && program.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {program.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag.id} variant="outline" className="text-[10px] font-normal py-0 px-1.5">
                              <Tags className="mr-1 size-2.5" />
                              {tag.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {currency(program.base_price)}
                      </span>
                      {canUpdate && (
                        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => void openEdit(program)}>
                          <Edit3 className="mr-1 size-3" /> Edit
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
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
              itemLabel="program"
              isLoading={isLoading}
            />
          </div>
        </div>
      )}

      {/* Floating Control Panel */}
      <ComponentFloatingPanel
        accent="chart-3"
        title="Cari & Filter Program"
        activeFilterCount={activeFilterCount}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => void loadAll()}
        onReset={resetFilters}
        onPrimaryAction={canCreate ? openCreate : undefined}
        primaryLabel="Tambah Program"
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Cari Program</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama, slug, status, tag..."
                className="h-9 pl-8 text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Status</Label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | Program['status'])}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="ALL">Semua Status</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="UNPUBLISHED">Unpublished</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Visibilitas</Label>
            <select
              value={visibilityFilter}
              onChange={(e) => setVisibilityFilter(e.target.value as 'ALL' | Program['visibility'])}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="ALL">Semua Visibilitas</option>
              <option value="PUBLIC">PUBLIC</option>
              <option value="UNLISTED">UNLISTED</option>
              <option value="PRIVATE">PRIVATE</option>
            </select>
          </div>
        </div>
      </ComponentFloatingPanel>

      {/* Wizard Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !formLoading && setDialogOpen(open)}>
        <DialogContent className="max-h-[92dvh] max-w-5xl overflow-y-auto border border-border bg-card">
          <DialogHeader>
            <DialogTitle>{selectedProgram ? `Edit ${selectedProgram.name}` : 'Tambah program baru'}</DialogTitle>
            <DialogDescription className="sr-only">Form wizard konfigurasi program dan silabus</DialogDescription>
          </DialogHeader>
          {formLoading && !selectedProgram && dialogOpen ? (
            <div className="grid min-h-80 place-items-center text-sm text-muted-foreground">Memuat editor…</div>
          ) : (
            <ProgramForm
              initialData={selectedProgram}
              initialBatches={batches}
              tags={tags}
              definitions={definitions}
              programs={adminPrograms}
              onSubmit={submit}
              onCancel={() => setDialogOpen(false)}
              isLoading={formLoading}
            />
          )}
        </DialogContent>
      </Dialog>

      <ProgramDeliveryDialog
        program={deliveryProgram}
        open={deliveryProgram !== null}
        canManageMentors={canManageMentors}
        onOpenChange={(open) => !open && setDeliveryProgram(null)}
      />

      {/* Lifecycle / Delete Confirmation Dialog (no window.confirm) */}
      <Dialog open={Boolean(confirmAction)} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <DialogContent className="max-w-md border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              {confirmAction?.type === 'delete'
                ? 'Hapus Draft Program'
                : confirmAction?.action === 'publish'
                  ? 'Publikasikan Program'
                  : confirmAction?.action === 'unpublish'
                    ? 'Tarik Publikasi Program'
                    : confirmAction?.action === 'archive'
                      ? 'Arsipkan Program'
                      : 'Pulihkan Program'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {confirmAction?.type === 'delete'
                ? `Hapus draft ${confirmAction.program.name} secara permanen?`
                : `Konfirmasi perubahan status untuk program ${confirmAction?.program.name}.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              Batal
            </Button>
            <Button
              variant={confirmAction?.type === 'delete' ? 'destructive' : 'default'}
              onClick={() => void executeConfirmAction()}
            >
              Konfirmasi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
