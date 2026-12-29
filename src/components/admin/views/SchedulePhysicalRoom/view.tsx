'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  DoorClosed,
  Edit2,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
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
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';

type BranchType = 'Core' | 'Chapter' | 'Partnership';

interface BranchOption {
  id: number;
  name: string;
  code?: string;
  type?: string;
}

interface PhysicalRoomRecord {
  id: number;
  room_name: string;
  name?: string;
  type: BranchType;
  branch_id: number | null;
  branch?: {
    id: number;
    name: string;
    code?: string;
    type?: BranchType;
  } | null;
  capacity: number;
}

interface RoomStats {
  total_rooms: number;
  total_capacity: number;
  by_type: {
    Core: number;
    Chapter: number;
    Partnership: number;
  };
}

const BRANCH_TYPES: BranchType[] = ['Core', 'Chapter', 'Partnership'];

const TYPE_META: Record<BranchType, { badgeClass: string; textClass: string; activeBorder: string }> = {
  Core: {
    badgeClass: 'bg-chart-5/15 text-chart-5',
    textClass: 'text-chart-5',
    activeBorder: 'border-chart-5 bg-chart-5/10',
  },
  Chapter: {
    badgeClass: 'bg-chart-2/15 text-chart-2',
    textClass: 'text-chart-2',
    activeBorder: 'border-chart-2 bg-chart-2/10',
  },
  Partnership: {
    badgeClass: 'bg-chart-3/15 text-chart-3',
    textClass: 'text-chart-3',
    activeBorder: 'border-chart-3 bg-chart-3/10',
  },
};

const PAGE_SIZES = [6, 12, 24];

function normalizeBranchTypeLocal(raw?: string): BranchType {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'core') return 'Core';
  if (s === 'partnership' || s === 'mitra') return 'Partnership';
  return 'Chapter';
}

export default function SchedulePhysicalRoomView() {
  const [rooms, setRooms] = useState<PhysicalRoomRecord[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [stats, setStats] = useState<RoomStats>({
    total_rooms: 0,
    total_capacity: 0,
    by_type: { Core: 0, Chapter: 0, Partnership: 0 },
  });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // View / Filter / Pagination
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | BranchType>('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(12);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Floating bottom-right panel
  const [panelOpen, setPanelOpen] = useState(false);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<PhysicalRoomRecord | null>(null);
  const [formBranchId, setFormBranchId] = useState('');
  const [formRoomName, setFormRoomName] = useState('');
  const [formCapacity, setFormCapacity] = useState(20);
  const [isSaving, setIsSaving] = useState(false);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState<PhysicalRoomRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadBranches = useCallback(async () => {
    try {
      const res = await apiService.auth.getBranches();
      setBranches(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setBranches([]);
    }
  }, []);

  const loadRooms = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.physicalRooms.list({
        search: search.trim() || undefined,
        branch_id: branchFilter !== 'all' ? branchFilter : undefined,
        type: typeFilter !== 'all' ? typeFilter : undefined,
        page,
        per_page: perPage,
      });
      setRooms(Array.isArray(res?.data) ? res.data : []);
      if (res?.stats) {
        setStats({
          total_rooms: Number(res.stats.total_rooms || 0),
          total_capacity: Number(res.stats.total_capacity || 0),
          by_type: {
            Core: Number(res.stats.by_type?.Core || 0),
            Chapter: Number(res.stats.by_type?.Chapter || 0),
            Partnership: Number(res.stats.by_type?.Partnership || 0),
          },
        });
      }
      if (res?.meta) {
        setTotalPages(Number(res.meta.last_page || 1));
        setTotalItems(Number(res.meta.total || 0));
      }
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Gagal memuat daftar Physical Room.'));
      setRooms([]);
    } finally {
      setIsLoading(false);
    }
  }, [search, branchFilter, typeFilter, page, perPage]);

  useEffect(() => {
    void loadBranches();
  }, [loadBranches]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  const selectedFormBranch = useMemo(
    () => branches.find((b) => String(b.id) === String(formBranchId)) || null,
    [branches, formBranchId]
  );
  const derivedFormType: BranchType | null = selectedFormBranch
    ? normalizeBranchTypeLocal(selectedFormBranch.type)
    : null;

  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (branchFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setSearchDraft('');
    setBranchFilter('all');
    setTypeFilter('all');
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingRoom(null);
    setFormBranchId(branches[0] ? String(branches[0].id) : '');
    setFormRoomName('');
    setFormCapacity(20);
    setFormOpen(true);
  };

  const openEditModal = (room: PhysicalRoomRecord) => {
    setEditingRoom(room);
    setFormBranchId(room.branch_id ? String(room.branch_id) : '');
    setFormRoomName(room.room_name || room.name || '');
    setFormCapacity(Number(room.capacity || 20));
    setFormOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formBranchId) {
      alertActions.error('Pilih Branch terlebih dahulu.');
      return;
    }
    if (!formRoomName.trim()) {
      alertActions.error('Nama ruangan wajib diisi.');
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        branch_id: Number(formBranchId),
        room_name: formRoomName.trim(),
        capacity: Math.max(1, Number(formCapacity) || 1),
      };
      if (editingRoom) {
        await apiService.physicalRooms.update(editingRoom.id, payload);
        alertActions.success('Ruangan berhasil diperbarui.');
      } else {
        await apiService.physicalRooms.create(payload);
        alertActions.success('Ruangan baru berhasil ditambahkan.');
      }
      setFormOpen(false);
      await loadRooms();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menyimpan data ruangan.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await apiService.physicalRooms.delete(deleteTarget.id);
      alertActions.success('Ruangan berhasil dihapus.');
      setDeleteTarget(null);
      await loadRooms();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menghapus ruangan.'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Header Card */}
      <Card className="border-border bg-card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-chart-5/15 text-chart-5">
              <DoorClosed className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">Physical Room</h1>
              <p className="text-xs text-muted-foreground">
                Pengelolaan ruangan fisik cabang. Kolom Type otomatis mengikuti tipe Branch (Core, Chapter, Partnership).
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={openCreateModal}
            className="gap-1.5 bg-chart-5 text-white hover:bg-chart-5/90"
          >
            <Plus className="size-4" />
            Tambah Ruangan
          </Button>
        </div>
      </Card>

      {/* Stats Strip (Type counts clickable to filter) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => { setTypeFilter('all'); setPage(1); }}
          className={cn(
            'rounded-lg border px-4 py-3 text-left transition-colors',
            typeFilter === 'all' ? 'border-chart-5 bg-chart-5/10' : 'border-border bg-card hover:bg-muted/40'
          )}
        >
          <p className="text-[11px] font-medium text-muted-foreground">Total Ruangan</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{stats.total_rooms}</p>
        </button>

        <div className="rounded-lg border border-border bg-card px-4 py-3 text-left">
          <p className="text-[11px] font-medium text-muted-foreground">Total Kapasitas</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
            {stats.total_capacity}{' '}
            <span className="text-xs font-normal text-muted-foreground">org</span>
          </p>
        </div>

        {BRANCH_TYPES.map((t) => {
          const isActive = typeFilter === t;
          const meta = TYPE_META[t];
          return (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTypeFilter((prev) => (prev === t ? 'all' : t));
                setPage(1);
              }}
              className={cn(
                'rounded-lg border px-4 py-3 text-left transition-colors',
                isActive ? meta.activeBorder : 'border-border bg-card hover:bg-muted/40'
              )}
            >
              <p className={cn('text-[11px] font-semibold', meta.textClass)}>{t}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {stats.by_type[t]}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Content Card */}
      <Card className="overflow-hidden border-border bg-card">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-chart-5" />
            <span>Memuat daftar ruangan...</span>
          </div>
        ) : errorMsg ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <p className="text-sm text-destructive">{errorMsg}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadRooms()}>
              Coba Lagi
            </Button>
          </div>
        ) : rooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <DoorClosed className="size-8 text-muted-foreground/50" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Belum ada ruangan yang sesuai</p>
              <p className="text-xs text-muted-foreground">
                Tambahkan ruangan baru atau ubah filter pencarian Anda.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={openCreateModal}
              className="gap-1.5 bg-chart-5 text-white hover:bg-chart-5/90"
            >
              <Plus className="size-4" />
              Tambah Ruangan Pertama
            </Button>
          </div>
        ) : viewMode === 'list' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Room Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Capacity</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rooms.map((room) => {
                  const typeMeta = TYPE_META[room.type] || TYPE_META.Chapter;
                  return (
                    <tr key={room.id} className="transition-colors hover:bg-muted/30">
                      <td className="px-4 py-3 font-semibold text-foreground">{room.room_name}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'inline-flex rounded px-2 py-0.5 text-[11px] font-semibold',
                            typeMeta.badgeClass
                          )}
                        >
                          {room.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-foreground">
                        <span>{room.branch?.name || '-'}</span>
                        {room.branch?.code && (
                          <span className="ml-1.5 text-[11px] text-muted-foreground">
                            · {room.branch.code}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-foreground">
                        {room.capacity} <span className="text-muted-foreground">orang</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditModal(room)}
                            className="size-7 text-muted-foreground hover:text-foreground"
                            title="Edit Ruangan"
                          >
                            <Edit2 className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteTarget(room)}
                            className="size-7 text-muted-foreground hover:text-destructive"
                            title="Hapus Ruangan"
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
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => {
              const typeMeta = TYPE_META[room.type] || TYPE_META.Chapter;
              return (
                <div
                  key={room.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-chart-5/40"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-foreground">{room.room_name}</h3>
                      <span
                        className={cn(
                          'shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold',
                          typeMeta.badgeClass
                        )}
                      >
                        {room.type}
                      </span>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Building2 className="size-3.5 shrink-0" />
                      <span>
                        {room.branch?.name || '-'}
                        {room.branch?.code ? ` · ${room.branch.code}` : ''}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-2.5">
                    <span className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-foreground">
                      <Users className="size-3.5 text-chart-5" />
                      {room.capacity} orang
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(room)}
                        className="size-7 text-muted-foreground hover:text-foreground"
                        title="Edit Ruangan"
                      >
                        <Edit2 className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(room)}
                        className="size-7 text-muted-foreground hover:text-destructive"
                        title="Hapus Ruangan"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>
              Total <strong className="tabular-nums text-foreground">{totalItems}</strong> ruangan · Hal{' '}
              <strong className="tabular-nums text-foreground">{page}</strong> /{' '}
              <strong className="tabular-nums text-foreground">{totalPages}</strong>
            </span>
            <Select
              value={String(perPage)}
              onValueChange={(v) => {
                setPerPage(Number(v));
                setPage(1);
              }}
            >
              <SelectTrigger className="h-7 w-[78px] text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map((sz) => (
                  <SelectItem key={sz} value={String(sz)}>
                    {sz} / hal
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="size-7"
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="size-7"
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Floating Bottom-Right Control Panel */}
      <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-2">
        <AnimatePresence>
          {panelOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-[290px] space-y-3 rounded-xl border border-chart-5/40 bg-card p-3.5 shadow-xl sm:w-[310px]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Filter & Tampilan Ruangan</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  onClick={() => setPanelOpen(false)}
                >
                  <X className="size-3.5" />
                </Button>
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
                  placeholder="Cari nama ruangan / cabang..."
                  className="h-8 text-xs"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="size-8 shrink-0 bg-chart-5 text-white hover:bg-chart-5/90"
                >
                  <Search className="size-3.5" />
                </Button>
              </form>

              <div className="space-y-2">
                <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v as 'all' | BranchType); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Filter Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Type</SelectItem>
                    {BRANCH_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={branchFilter} onValueChange={(v) => { setBranchFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Filter Branch" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Branch</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name} {b.type ? `(${normalizeBranchTypeLocal(b.type)})` : ''}
                      </SelectItem>
                    ))}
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
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={() => void loadRooms()}
                    title="Muat ulang"
                  >
                    <RefreshCw className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={resetFilters}
                    title="Reset filter"
                  >
                    <RotateCcw className="size-3.5" />
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2 rounded-full border border-chart-5/40 bg-card p-1.5 shadow-lg">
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
            className={cn(
              'relative size-9 rounded-full',
              panelOpen ? 'bg-chart-5/15 text-chart-5' : 'text-muted-foreground'
            )}
            title="Cari & Filter"
          >
            <SlidersHorizontal className="size-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-chart-5 text-[9px] font-bold tabular-nums text-white">
                {activeFilterCount}
              </span>
            )}
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={openCreateModal}
            className="size-9 rounded-full bg-chart-5 text-white hover:bg-chart-5/90"
            title="Tambah Ruangan Baru"
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>

      {/* Add / Edit Room Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingRoom ? 'Edit Physical Room' : 'Tambah Physical Room'}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Type ruangan otomatis mengikuti tipe Branch yang dipilih (Core, Chapter, atau Partnership).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveRoom} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Branch</Label>
              <Select value={formBranchId} onValueChange={setFormBranchId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Pilih Branch..." />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name} ({normalizeBranchTypeLocal(b.type)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {derivedFormType && (
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
                <span className="text-muted-foreground">Type Ruangan (Otomatis dari Branch)</span>
                <span
                  className={cn(
                    'rounded px-2 py-0.5 text-[11px] font-semibold',
                    TYPE_META[derivedFormType].badgeClass
                  )}
                >
                  {derivedFormType}
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="room-name" className="text-xs font-semibold">Room Name</Label>
              <Input
                id="room-name"
                value={formRoomName}
                onChange={(e) => setFormRoomName(e.target.value)}
                placeholder="Contoh: Ruang Alpha Lantai 2"
                className="h-9 text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="room-capacity" className="text-xs font-semibold">Capacity</Label>
              <Input
                id="room-capacity"
                type="number"
                min={1}
                max={2000}
                value={formCapacity}
                onChange={(e) => setFormCapacity(Number(e.target.value))}
                className="h-9 text-xs tabular-nums"
                required
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-chart-5 text-white hover:bg-chart-5/90"
              >
                {isSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editingRoom ? 'Simpan Perubahan' : 'Simpan Ruangan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Ruangan?</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Ruangan <strong>{deleteTarget?.room_name}</strong> ({deleteTarget?.branch?.name || '-'}) akan dihapus. Slot jadwal yang menggunakan ruangan ini akan dilepaskan relasi ruangannya secara aman.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void handleDeleteRoom()}
            >
              {isDeleting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
