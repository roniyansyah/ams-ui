'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Edit3,
  Eye,
  GraduationCap,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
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
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';
import { MentorForm, type MentorFormPayload } from './form';
import {
  buildWhatsappUrl,
  getEmploymentTypeLabel,
  getInitials,
  getMentorStatusMeta,
  isSuperAdminUser,
  type AdminMentorItem,
  type LearningTopicItem,
  type MentorBranchItem,
} from './utils';

type SortOption = 'id_asc' | 'name_asc' | 'name_desc' | 'newest' | 'experience_desc';

const PAGE_SIZE_OPTIONS = [5, 10, 15, 25, 50];

const SORT_LABELS: Record<SortOption, string> = {
  id_asc: 'Urutan Bawaan',
  name_asc: 'Nama A–Z',
  name_desc: 'Nama Z–A',
  newest: 'Terbaru Ditambahkan',
  experience_desc: 'Pengalaman Terlama',
};

export default function MentorsView() {
  const router = useRouter();
  const authUser = useAuthStore((state) => state.user);
  const canManageMentors = useAuthStore(
    (state) =>
      state.hasPermission('manage_learning_content') ||
      state.hasPermission('manage_students') ||
      isSuperAdminUser(state.user?.roles)
  );

  const clientIsBranchScoped = Boolean(
    authUser && !isSuperAdminUser(authUser.roles) && authUser.branch_id
  );

  const [mentors, setMentors] = useState<AdminMentorItem[]>([]);
  const [topicOptions, setTopicOptions] = useState<LearningTopicItem[]>([]);
  const [branchOptions, setBranchOptions] = useState<MentorBranchItem[]>([]);
  const [serverScopedBranchId, setServerScopedBranchId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Floating bottom-right panel (matching Users & Branches)
  const [activeFloatingPanel, setActiveFloatingPanel] = useState<'none' | 'search' | 'filter'>(
    'none'
  );
  const floatingSearchRef = useRef<HTMLInputElement>(null);

  // Filters, sorting, pagination, view mode
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('id_asc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalMentors, setTotalMentors] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const latestRequestId = useRef(0);

  // Dialogs
  const [formOpen, setFormOpen] = useState(false);
  const [selectedMentor, setSelectedMentor] = useState<AdminMentorItem | null>(null);
  const [quickMentor, setQuickMentor] = useState<AdminMentorItem | null>(null);
  const [statusTarget, setStatusTarget] = useState<AdminMentorItem | null>(null);
  const [pendingActive, setPendingActive] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminMentorItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isBranchScoped = clientIsBranchScoped || Boolean(serverScopedBranchId);
  const activeBranchId =
    serverScopedBranchId ?? (clientIsBranchScoped ? authUser?.branch_id ?? null : null);
  const activeBranchName = useMemo(() => {
    if (!activeBranchId) return null;
    return (
      authUser?.branch?.name ||
      branchOptions.find((b) => b.id === activeBranchId)?.name ||
      `Cabang #${activeBranchId}`
    );
  }, [activeBranchId, authUser?.branch?.name, branchOptions]);

  // Load metadata: Learning Topics (Materials -> Learning Topic) & Branches
  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.learning.topics.list({ include_inactive: false }).catch(() => null),
      apiClient.admin.branches.list().catch(() => null),
    ]).then(([topicsRes, branchesRes]) => {
      if (!active) return;
      if (topicsRes?.data && Array.isArray(topicsRes.data)) {
        setTopicOptions(topicsRes.data);
      }
      if (branchesRes?.data && Array.isArray(branchesRes.data)) {
        setBranchOptions(branchesRes.data as MentorBranchItem[]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activeFloatingPanel === 'none') return;
    if (activeFloatingPanel === 'search') {
      window.requestAnimationFrame(() => floatingSearchRef.current?.focus());
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveFloatingPanel('none');
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [activeFloatingPanel]);

  const fetchMentors = useCallback(
    async (opts?: { isRefresh?: boolean }) => {
      const requestId = ++latestRequestId.current;
      try {
        if (opts?.isRefresh) setIsRefreshing(true);
        else setIsLoading(true);
        setError(null);

        const params: {
          page: number;
          per_page: number;
          limit: number;
          search?: string;
          status?: string;
          topic_id?: number;
          branch_id?: number;
          sort?: string;
        } = {
          page,
          per_page: perPage,
          limit: perPage,
          sort: sortBy,
        };
        if (search.trim()) params.search = search.trim();
        if (statusFilter !== 'all') params.status = statusFilter;
        if (topicFilter !== 'all') params.topic_id = Number(topicFilter);
        if (!isBranchScoped && branchFilter !== 'all') params.branch_id = Number(branchFilter);

        const res = await apiClient.learning.mentors.list(params);
        if (requestId !== latestRequestId.current) return;

        const payload = res.data;
        if (payload && Array.isArray(payload.data)) {
          setMentors(payload.data as AdminMentorItem[]);
          setTotalPages(Math.max(1, Number(payload.last_page) || 1));
          setTotalMentors(typeof payload.total === 'number' ? payload.total : payload.data.length);
          if (payload.scope?.is_branch_scoped && payload.scope?.branch_id) {
            setServerScopedBranchId(Number(payload.scope.branch_id));
          } else if (payload.scope && !payload.scope.is_branch_scoped) {
            setServerScopedBranchId(null);
          }
        } else if (Array.isArray(payload)) {
          setMentors(payload as AdminMentorItem[]);
          setTotalPages(1);
          setTotalMentors(payload.length);
        }
      } catch (err: any) {
        if (requestId !== latestRequestId.current) return;
        setError(getErrorMessage(err, 'Gagal memuat daftar mentor.'));
      } finally {
        if (requestId === latestRequestId.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [page, perPage, search, statusFilter, topicFilter, branchFilter, sortBy, isBranchScoped]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchMentors();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchMentors]);

  const activeFilters = useMemo(() => {
    const list: Array<{ key: string; label: string; clear: () => void }> = [];
    if (search.trim()) {
      list.push({ key: 'search', label: `Cari: "${search.trim()}"`, clear: () => setSearch('') });
    }
    if (topicFilter !== 'all') {
      const topicName =
        topicOptions.find((t) => String(t.id) === topicFilter)?.name || `Topik #${topicFilter}`;
      list.push({
        key: 'topic',
        label: `Topik: ${topicName}`,
        clear: () => setTopicFilter('all'),
      });
    }
    if (!isBranchScoped && branchFilter !== 'all') {
      const branchName =
        branchOptions.find((b) => String(b.id) === branchFilter)?.name || `Cabang #${branchFilter}`;
      list.push({
        key: 'branch',
        label: `Cabang: ${branchName}`,
        clear: () => setBranchFilter('all'),
      });
    }
    if (statusFilter !== 'all') {
      list.push({
        key: 'status',
        label: `Status: ${statusFilter === 'active' ? 'Aktif' : 'Tidak Aktif'}`,
        clear: () => setStatusFilter('all'),
      });
    }
    if (sortBy !== 'id_asc') {
      list.push({
        key: 'sort',
        label: `Urut: ${SORT_LABELS[sortBy]}`,
        clear: () => setSortBy('id_asc'),
      });
    }
    return list;
  }, [search, topicFilter, topicOptions, isBranchScoped, branchFilter, branchOptions, statusFilter, sortBy]);

  const filterBadgeCount =
    (topicFilter !== 'all' ? 1 : 0) +
    (!isBranchScoped && branchFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'id_asc' ? 1 : 0);

  const resetAllFilters = () => {
    setSearch('');
    setTopicFilter('all');
    if (!isBranchScoped) setBranchFilter('all');
    setStatusFilter('all');
    setSortBy('id_asc');
    setPage(1);
  };

  const handleOpenAdd = () => {
    setSelectedMentor(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (mentor: AdminMentorItem) => {
    setSelectedMentor(mentor);
    setFormOpen(true);
  };

  const handleOpenProfile = (mentor: AdminMentorItem) => {
    router.push(`/admin/mentors/${mentor.id}`);
  };

  const handleSubmitForm = async (payload: MentorFormPayload) => {
    try {
      setIsSaving(true);
      if (selectedMentor) {
        await apiClient.learning.mentors.update(selectedMentor.id, payload);
        alertActions.success(
          'Mentor diperbarui',
          `Data dan Learning Topic ${selectedMentor.name} berhasil disimpan.`
        );
      } else {
        if (!payload.user_id) return;
        await apiClient.learning.mentors.create({
          user_id: payload.user_id,
          branch_id: payload.branch_id,
          topic_ids: payload.topic_ids,
          bio: payload.bio,
          experience_years: payload.experience_years,
          cv_url: payload.cv_url,
          employment_type: payload.employment_type,
          is_active: payload.is_active,
        });
        alertActions.success('Mentor ditambahkan', 'Akun mentor baru berhasil didaftarkan.');
      }
      setFormOpen(false);
      setSelectedMentor(null);
      await fetchMentors({ isRefresh: true });
    } catch (err: any) {
      alertActions.error('Gagal menyimpan mentor', getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenStatus = (mentor: AdminMentorItem) => {
    setStatusTarget(mentor);
    setPendingActive(!mentor.is_active);
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    try {
      setUpdatingStatus(true);
      const res = await apiClient.learning.mentors.updateStatus(statusTarget.id, pendingActive);
      alertActions.success(
        pendingActive ? 'Mentor diaktifkan' : 'Mentor dinonaktifkan',
        res?.message ||
          (pendingActive
            ? `${statusTarget.name} kembali tampil di pencarian mentor.`
            : `${statusTarget.name} tidak lagi muncul di pencarian mentor.`)
      );
      setStatusTarget(null);
      await fetchMentors({ isRefresh: true });
    } catch (err: any) {
      alertActions.error('Gagal mengubah status', getErrorMessage(err));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await apiClient.learning.mentors.remove(deleteTarget.id);
      if (quickMentor?.id === deleteTarget.id) setQuickMentor(null);
      setDeleteTarget(null);
      await fetchMentors({ isRefresh: true });
      alertActions.success(
        'Mentor diarsipkan',
        `${deleteTarget.name} dinonaktifkan dan diarsipkan dari daftar mentor aktif.`
      );
    } catch (err: any) {
      alertActions.error('Gagal menghapus mentor', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const safePage = Math.min(page, totalPages);
  const rangeFrom = totalMentors > 0 ? (safePage - 1) * perPage + 1 : 0;
  const rangeTo = totalMentors > 0 ? Math.min(safePage * perPage, totalMentors) : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-5 pb-24"
    >
      {/* Clean Page Header (matching Users — NO KPI stats) */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Personal · Pengajar
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Manajemen Mentor
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isBranchScoped
              ? `Daftar mentor terdaftar di ${activeBranchName || 'cabang Anda'}.`
              : 'Kelola profil mentor, Learning Topic, cabang, serta status aktif mengajar.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchMentors({ isRefresh: true })}
            disabled={isRefreshing}
            className="h-10 border-border"
          >
            <RefreshCw className={cn('mr-2 size-4', isRefreshing && 'animate-spin')} />
            Muat Ulang
          </Button>
          {canManageMentors && (
            <Button
              type="button"
              onClick={handleOpenAdd}
              className="h-10 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="mr-2 size-4" />
              Tambah Mentor
            </Button>
          )}
        </div>
      </header>

      {/* Active filter chips */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Filter aktif:</span>
          {activeFilters.map((f) => (
            <Badge
              key={f.key}
              variant="outline"
              className="gap-1.5 border-primary/35 bg-primary/10 py-1 text-xs text-primary"
            >
              {f.label}
              <button
                type="button"
                onClick={() => {
                  f.clear();
                  setPage(1);
                }}
                className="rounded-full hover:bg-primary/20"
                aria-label={`Hapus filter ${f.label}`}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetAllFilters}
            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="mr-1 size-3" />
            Reset Semua
          </Button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Main List / Grid Container (matching Users & Branches chart-2 palette) */}
      <Card className="overflow-hidden border-chart-2/35 bg-card shadow-sm">
        {/* Solid chart-2 Header Strip */}
        <div className="flex items-center justify-between gap-3 border-b border-chart-2/30 bg-chart-2 px-4 py-3 text-white dark:text-slate-950 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/15 dark:bg-slate-950/15">
              {viewMode === 'grid' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold uppercase tracking-wider sm:text-[13px]">
                {viewMode === 'grid' ? 'Grid Mentor' : 'Daftar Mentor'}
              </p>
              <p className="truncate text-[11px] tabular-nums opacity-85">
                {rangeFrom}–{rangeTo} dari {totalMentors} mentor
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide dark:bg-slate-950/15">
            {viewMode === 'grid' ? 'Grid' : 'List'}
          </span>
        </div>

        {isLoading && mentors.length === 0 ? (
          <div className="flex min-h-56 items-center justify-center p-8">
            <Spinner className="mr-2 size-5 text-primary" />
            <span className="text-sm text-muted-foreground">Memuat daftar mentor...</span>
          </div>
        ) : mentors.length === 0 ? (
          <div className="grid min-h-56 place-items-center p-8 text-center">
            <div>
              <GraduationCap className="mx-auto mb-3 size-9 text-muted-foreground" />
              <p className="text-sm font-semibold text-foreground">Mentor tidak ditemukan</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Coba ubah filter atau kata kunci pencarian, atau tambahkan mentor baru.
              </p>
              {activeFilters.length > 0 && (
                <Button variant="outline" size="sm" onClick={resetAllFilters} className="mt-4">
                  Reset Filter
                </Button>
              )}
            </div>
          </div>
        ) : viewMode === 'list' ? (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b-2 border-chart-2/30 bg-chart-2/10 text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                  <tr>
                    <th className="px-4 py-3 sm:px-5">Nama</th>
                    <th className="px-4 py-3">Learning Topic</th>
                    <th className="px-4 py-3">Whatsapp</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3 text-right sm:px-5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {mentors.map((mentor) => {
                    const statusMeta = getMentorStatusMeta(mentor.is_active);
                    const waUrl = buildWhatsappUrl(mentor.phone);
                    const topics = mentor.learning_topics || [];
                    return (
                      <tr
                        key={mentor.id}
                        onClick={() => setQuickMentor(mentor)}
                        className="cursor-pointer transition-colors hover:bg-chart-2/5"
                      >
                        <td className="px-4 py-3.5 sm:px-5">
                          <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-chart-2/30 bg-chart-2/10 text-xs font-bold text-chart-2">
                              {getInitials(mentor.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-foreground">{mentor.name}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {mentor.email || '-'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex max-w-xs flex-wrap gap-1.5">
                            {topics.length === 0 ? (
                              <span className="text-xs text-muted-foreground">Belum dipilih</span>
                            ) : (
                              <>
                                {topics.slice(0, 3).map((t) => (
                                  <Badge
                                    key={`${mentor.id}-topic-${t.id}`}
                                    variant="outline"
                                    className="border-chart-2/35 bg-chart-2/10 text-[11px] font-medium text-chart-2"
                                  >
                                    {t.name}
                                  </Badge>
                                ))}
                                {topics.length > 3 && (
                                  <Badge variant="outline" className="text-[11px] text-muted-foreground">
                                    +{topics.length - 3}
                                  </Badge>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-chart-3/30 bg-chart-3/10 px-2.5 py-1 text-xs font-medium text-chart-3 transition-colors hover:bg-chart-3/20"
                            >
                              <MessageCircle className="size-3.5" />
                              {mentor.phone}
                            </a>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant="outline" className={cn('text-xs font-medium', statusMeta.badgeClass)}>
                            {statusMeta.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 text-xs text-foreground">
                            <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate max-w-[150px]">
                              {mentor.branch?.name || '-'}
                            </span>
                          </div>
                        </td>
                        <td
                          className="px-4 py-3.5 text-right sm:px-5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 text-muted-foreground hover:text-foreground"
                                aria-label={`Aksi untuk ${mentor.name}`}
                              >
                                <MoreHorizontal className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52 border-border bg-card">
                              <DropdownMenuLabel>Aksi Mentor</DropdownMenuLabel>
                              <DropdownMenuItem
                                onClick={() => handleOpenProfile(mentor)}
                                className="cursor-pointer"
                              >
                                <Eye className="mr-2 size-4" />
                                Lihat Profil Mentor
                              </DropdownMenuItem>
                              {canManageMentors && (
                                <DropdownMenuItem
                                  onClick={() => handleOpenEdit(mentor)}
                                  className="cursor-pointer"
                                >
                                  <Edit3 className="mr-2 size-4" />
                                  Edit Mentor
                                </DropdownMenuItem>
                              )}
                              {canManageMentors && (
                                <DropdownMenuItem
                                  onClick={() => handleOpenStatus(mentor)}
                                  className="cursor-pointer"
                                >
                                  <Power className="mr-2 size-4" />
                                  {mentor.is_active ? 'Nonaktifkan Mentor' : 'Aktifkan Mentor'}
                                </DropdownMenuItem>
                              )}
                              {canManageMentors && (
                                <>
                                  <DropdownMenuSeparator className="bg-border/60" />
                                  <DropdownMenuItem
                                    onClick={() => setDeleteTarget(mentor)}
                                    className="cursor-pointer text-destructive focus:text-destructive"
                                  >
                                    <Trash2 className="mr-2 size-4" />
                                    Hapus / Arsipkan
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-border/60 md:hidden">
              {mentors.map((mentor) => {
                const statusMeta = getMentorStatusMeta(mentor.is_active);
                const waUrl = buildWhatsappUrl(mentor.phone);
                const topics = mentor.learning_topics || [];
                return (
                  <article
                    key={mentor.id}
                    onClick={() => setQuickMentor(mentor)}
                    className="cursor-pointer space-y-3 p-4 transition-colors active:bg-muted/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-chart-2/30 bg-chart-2/10 text-xs font-bold text-chart-2">
                          {getInitials(mentor.name)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-foreground">
                            {mentor.name}
                          </h3>
                          <p className="truncate text-xs text-muted-foreground">
                            {mentor.branch?.name || '-'}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              aria-label={`Aksi untuk ${mentor.name}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52 border-border bg-card">
                            <DropdownMenuItem onClick={() => handleOpenProfile(mentor)}>
                              <Eye className="mr-2 size-4" />
                              Lihat Profil Mentor
                            </DropdownMenuItem>
                            {canManageMentors && (
                              <DropdownMenuItem onClick={() => handleOpenEdit(mentor)}>
                                <Edit3 className="mr-2 size-4" />
                                Edit Mentor
                              </DropdownMenuItem>
                            )}
                            {canManageMentors && (
                              <DropdownMenuItem onClick={() => handleOpenStatus(mentor)}>
                                <Power className="mr-2 size-4" />
                                {mentor.is_active ? 'Nonaktifkan Mentor' : 'Aktifkan Mentor'}
                              </DropdownMenuItem>
                            )}
                            {canManageMentors && (
                              <>
                                <DropdownMenuSeparator className="bg-border/60" />
                                <DropdownMenuItem
                                  onClick={() => setDeleteTarget(mentor)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="mr-2 size-4" />
                                  Hapus / Arsipkan
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {topics.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Belum ada Learning Topic</span>
                      ) : (
                        topics.map((t) => (
                          <Badge
                            key={`${mentor.id}-m-topic-${t.id}`}
                            variant="outline"
                            className="border-chart-2/35 bg-chart-2/10 text-[11px] text-chart-2"
                          >
                            {t.name}
                          </Badge>
                        ))
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-chart-3"
                        >
                          <MessageCircle className="size-3.5" />
                          {mentor.phone}
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">WA belum diisi</span>
                      )}
                      <Badge variant="outline" className={cn('text-[11px]', statusMeta.badgeClass)}>
                        {statusMeta.label}
                      </Badge>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          /* Grid View */
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
            {mentors.map((mentor) => {
              const statusMeta = getMentorStatusMeta(mentor.is_active);
              const waUrl = buildWhatsappUrl(mentor.phone);
              const topics = mentor.learning_topics || [];
              return (
                <article
                  key={mentor.id}
                  onClick={() => setQuickMentor(mentor)}
                  className="flex cursor-pointer flex-col rounded-2xl border border-border bg-card p-4 transition-colors hover:border-chart-2/45 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-chart-2/30 bg-chart-2/10 text-xs font-bold text-chart-2">
                        {getInitials(mentor.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {mentor.name}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground">
                          {getEmploymentTypeLabel(mentor.employment_type)}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className={cn('shrink-0 text-[11px]', statusMeta.badgeClass)}>
                      {statusMeta.label}
                    </Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {topics.length === 0 ? (
                      <span className="text-xs text-muted-foreground">Belum ada topik</span>
                    ) : (
                      <>
                        {topics.slice(0, 3).map((t) => (
                          <Badge
                            key={`${mentor.id}-g-topic-${t.id}`}
                            variant="outline"
                            className="border-chart-2/35 bg-chart-2/10 text-[11px] text-chart-2"
                          >
                            {t.name}
                          </Badge>
                        ))}
                        {topics.length > 3 && (
                          <Badge variant="outline" className="text-[11px] text-muted-foreground">
                            +{topics.length - 3}
                          </Badge>
                        )}
                      </>
                    )}
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="size-3.5 shrink-0" />
                      <span className="truncate">{mentor.branch?.name || '-'}</span>
                    </div>
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 font-medium text-chart-3 hover:underline"
                      >
                        <MessageCircle className="size-3.5 shrink-0" />
                        {mentor.phone}
                      </a>
                    ) : (
                      <span className="block">WhatsApp: -</span>
                    )}
                  </div>

                  <div
                    className="mt-4 flex items-center justify-end border-t border-border/60 pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 text-xs"
                          aria-label={`Aksi untuk ${mentor.name}`}
                        >
                          <MoreHorizontal className="size-4" />
                          Actions
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52 border-border bg-card">
                        <DropdownMenuItem onClick={() => handleOpenProfile(mentor)}>
                          <Eye className="mr-2 size-4" />
                          Lihat Profil Mentor
                        </DropdownMenuItem>
                        {canManageMentors && (
                          <DropdownMenuItem onClick={() => handleOpenEdit(mentor)}>
                            <Edit3 className="mr-2 size-4" />
                            Edit Mentor
                          </DropdownMenuItem>
                        )}
                        {canManageMentors && (
                          <DropdownMenuItem onClick={() => handleOpenStatus(mentor)}>
                            <Power className="mr-2 size-4" />
                            {mentor.is_active ? 'Nonaktifkan Mentor' : 'Aktifkan Mentor'}
                          </DropdownMenuItem>
                        )}
                        {canManageMentors && (
                          <>
                            <DropdownMenuSeparator className="bg-border/60" />
                            <DropdownMenuItem
                              onClick={() => setDeleteTarget(mentor)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 size-4" />
                              Hapus / Arsipkan
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Unified Solid Pagination Footer */}
        <div className="flex flex-col gap-3 border-t-2 border-chart-2/30 bg-chart-2/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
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
                <SelectTrigger className="h-8 w-[66px] border-chart-2/35 bg-background text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover text-popover-foreground">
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
              <strong className="text-foreground">{totalMentors}</strong> mentor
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
                className="size-8 rounded-lg border-chart-2/30 bg-background text-foreground hover:bg-chart-2 hover:text-white disabled:opacity-40"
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
                className="size-8 rounded-lg border-chart-2/30 bg-background text-foreground hover:bg-chart-2 hover:text-white disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </Button>
            </div>

            <span className="min-w-[84px] rounded-lg border border-chart-2/35 bg-background px-2.5 py-1.5 text-center text-xs font-semibold tabular-nums text-foreground">
              {safePage} / {totalPages}
            </span>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={safePage >= totalPages || isLoading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="size-8 rounded-lg border-chart-2/30 bg-background text-foreground hover:bg-chart-2 hover:text-white disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={safePage >= totalPages || isLoading}
                onClick={() => setPage(totalPages)}
                aria-label="Halaman terakhir"
                className="size-8 rounded-lg border-chart-2/30 bg-background text-foreground hover:bg-chart-2 hover:text-white disabled:opacity-40"
              >
                <ChevronsRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Floating Bottom-Right Panel (matching Users & Branches) */}
      <div className="fixed bottom-4 right-4 z-40 flex items-end gap-2.5 sm:bottom-6 sm:right-6">
        <AnimatePresence>
          {activeFloatingPanel === 'search' && (
            <motion.div
              key="mentor-search-panel"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-[calc(100vw-6.5rem)] max-w-xs overflow-hidden rounded-2xl border border-primary/25 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                <h2 className="text-xs font-semibold text-foreground">Cari Mentor</h2>
                <button
                  type="button"
                  onClick={() => setActiveFloatingPanel('none')}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="space-y-2.5 p-3.5">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={floatingSearchRef}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Nama, email, WA, topik..."
                    className="h-10 bg-background pl-9 pr-8 text-xs"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setPage(1);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeFloatingPanel === 'filter' && (
            <motion.div
              key="mentor-filter-panel"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="max-h-[75dvh] w-[calc(100vw-6.5rem)] max-w-xs overflow-y-auto rounded-2xl border border-chart-2/35 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                <h2 className="text-xs font-semibold text-foreground">Filter &amp; Urutkan</h2>
                <button
                  type="button"
                  onClick={() => setActiveFloatingPanel('none')}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="space-y-3.5 p-3.5 text-xs">
                <div className="space-y-1.5">
                  <Label className="text-xs">Learning Topic</Label>
                  <Select
                    value={topicFilter}
                    onValueChange={(val) => {
                      setTopicFilter(val);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-9 bg-background text-xs">
                      <SelectValue placeholder="Semua topik" />
                    </SelectTrigger>
                    <SelectContent className="border-border bg-popover text-popover-foreground">
                      <SelectItem value="all">Semua Topik</SelectItem>
                      {topicOptions.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {!isBranchScoped && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Cabang / Branch</Label>
                    <Select
                      value={branchFilter}
                      onValueChange={(val) => {
                        setBranchFilter(val);
                        setPage(1);
                      }}
                    >
                      <SelectTrigger className="h-9 bg-background text-xs">
                        <SelectValue placeholder="Semua cabang" />
                      </SelectTrigger>
                      <SelectContent className="border-border bg-popover text-popover-foreground">
                        <SelectItem value="all">Semua Cabang</SelectItem>
                        {branchOptions.map((b) => (
                          <SelectItem key={b.id} value={String(b.id)}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Status Mengajar</Label>
                  <Select
                    value={statusFilter}
                    onValueChange={(val) => {
                      setStatusFilter(val);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-9 bg-background text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-border bg-popover text-popover-foreground">
                      <SelectItem value="all">Semua Status</SelectItem>
                      <SelectItem value="active">Aktif</SelectItem>
                      <SelectItem value="inactive">Tidak Aktif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Urutkan</Label>
                  <Select
                    value={sortBy}
                    onValueChange={(val) => {
                      setSortBy(val as SortOption);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-9 bg-background text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-border bg-popover text-popover-foreground">
                      {Object.entries(SORT_LABELS).map(([k, lbl]) => (
                        <SelectItem key={k} value={k}>
                          {lbl}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {activeFilters.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetAllFilters}
                    className="w-full text-xs"
                  >
                    <RotateCcw className="mr-1.5 size-3.5" />
                    Reset Semua Filter
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Vertical floating buttons */}
        <div className="flex flex-col gap-2">
          {activeFilters.length > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="flex size-11 items-center justify-center rounded-full border border-destructive/35 bg-card text-destructive shadow-lg transition-transform hover:scale-105"
              title="Reset semua filter"
              aria-label="Reset semua filter"
            >
              <RotateCcw className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'list' ? 'grid' : 'list'))}
            className="flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-lg transition-transform hover:scale-105"
            title={viewMode === 'list' ? 'Tampilan Grid' : 'Tampilan Tabel'}
            aria-label="Ganti tampilan list atau grid"
          >
            {viewMode === 'list' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
          </button>
          <button
            type="button"
            aria-expanded={activeFloatingPanel === 'filter'}
            onClick={() =>
              setActiveFloatingPanel((p) => (p === 'filter' ? 'none' : 'filter'))
            }
            className={cn(
              'relative flex size-11 items-center justify-center rounded-full border shadow-lg transition-transform hover:scale-105',
              activeFloatingPanel === 'filter' || filterBadgeCount > 0
                ? 'border-chart-2/50 bg-chart-2 text-primary-foreground'
                : 'border-border bg-card text-foreground'
            )}
            title="Filter & Urutkan"
            aria-label="Filter dan urutkan mentor"
          >
            {activeFloatingPanel === 'filter' ? (
              <X className="size-4" />
            ) : (
              <SlidersHorizontal className="size-4" />
            )}
            {filterBadgeCount > 0 && activeFloatingPanel !== 'filter' && (
              <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                {filterBadgeCount}
              </span>
            )}
          </button>
          <button
            type="button"
            aria-expanded={activeFloatingPanel === 'search'}
            onClick={() =>
              setActiveFloatingPanel((p) => (p === 'search' ? 'none' : 'search'))
            }
            className={cn(
              'relative flex size-12 items-center justify-center rounded-full border shadow-xl transition-transform hover:scale-105',
              activeFloatingPanel === 'search' || search.trim()
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-primary/40 bg-primary text-primary-foreground'
            )}
            title="Cari Mentor"
            aria-label="Cari mentor"
          >
            {activeFloatingPanel === 'search' ? (
              <X className="size-5" />
            ) : (
              <Search className="size-5" />
            )}
          </button>
        </div>
      </div>

      {/* Quick Info Modal (click row/card) */}
      <Dialog open={Boolean(quickMentor)} onOpenChange={(open) => !open && setQuickMentor(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          {quickMentor && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-chart-2/30 bg-chart-2/10 text-base font-bold text-chart-2">
                    {getInitials(quickMentor.name)}
                  </div>
                  <div className="min-w-0 text-left">
                    <DialogTitle className="truncate text-base text-foreground">
                      {quickMentor.name}
                    </DialogTitle>
                    <DialogDescription className="truncate text-xs">
                      {getEmploymentTypeLabel(quickMentor.employment_type)} ·{' '}
                      {quickMentor.branch?.name || '-'}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-3 py-2 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2">
                  <span className="text-muted-foreground">Status Mengajar</span>
                  <Badge
                    variant="outline"
                    className={getMentorStatusMeta(quickMentor.is_active).badgeClass}
                  >
                    {getMentorStatusMeta(quickMentor.is_active).label}
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  <span className="font-medium text-muted-foreground">Learning Topic</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(quickMentor.learning_topics || []).length === 0 ? (
                      <span className="text-muted-foreground">Belum dipilih</span>
                    ) : (
                      quickMentor.learning_topics.map((t) => (
                        <Badge
                          key={t.id}
                          variant="outline"
                          className="border-chart-2/35 bg-chart-2/10 text-[11px] text-chart-2"
                        >
                          {t.name}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/20 p-3">
                  <div className="flex items-center gap-2 text-foreground">
                    <Mail className="size-3.5 text-muted-foreground" />
                    <span className="truncate">{quickMentor.email || '-'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-foreground">
                    <MessageCircle className="size-3.5 text-chart-3" />
                    <span>{quickMentor.phone || 'Belum ada nomor WhatsApp'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-foreground">
                    <Clock className="size-3.5 text-muted-foreground" />
                    <span>Pengalaman {quickMentor.experience_years || 0} tahun</span>
                  </div>
                </div>
              </div>

              <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setQuickMentor(null)}>
                  Tutup
                </Button>
                <Button
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={() => {
                    const m = quickMentor;
                    setQuickMentor(null);
                    handleOpenProfile(m);
                  }}
                >
                  <Eye className="mr-2 size-4" />
                  Lihat Profil Mentor
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add / Edit Mentor Dialog */}
      <Dialog open={formOpen} onOpenChange={(open) => !isSaving && setFormOpen(open)}>
        <DialogContent className="max-h-[88dvh] w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-border bg-card p-5 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {selectedMentor ? `Edit Mentor: ${selectedMentor.name}` : 'Tambah Mentor Baru'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Pilih Learning Topic menggunakan checkbox dari daftar Materials → Learning Topic.
            </DialogDescription>
          </DialogHeader>
          <MentorForm
            initialData={selectedMentor}
            topics={topicOptions}
            branches={branchOptions}
            isBranchScoped={isBranchScoped}
            lockedBranchId={activeBranchId}
            onSubmit={handleSubmitForm}
            onCancel={() => {
              setFormOpen(false);
              setSelectedMentor(null);
            }}
            isLoading={isSaving}
          />
        </DialogContent>
      </Dialog>

      {/* Status Confirmation Dialog */}
      <Dialog open={Boolean(statusTarget)} onOpenChange={(open) => !updatingStatus && !open && setStatusTarget(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">Ubah Status Mentor</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {pendingActive
                ? `${statusTarget?.name} akan diaktifkan kembali dan tampil pada pencarian mentor.`
                : `${statusTarget?.name} akan ditandai Tidak Aktif, tidak lagi mengajar, dan disembunyikan dari pencarian mentor.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setStatusTarget(null)} disabled={updatingStatus}>
              Batal
            </Button>
            <Button
              onClick={() => void handleConfirmStatus()}
              disabled={updatingStatus}
              className={
                pendingActive
                  ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                  : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
              }
            >
              {updatingStatus ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Menyimpan...
                </>
              ) : pendingActive ? (
                'Aktifkan Mentor'
              ) : (
                'Nonaktifkan Mentor'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Soft Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !deleting && !open && setDeleteTarget(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">Arsipkan Mentor?</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Mentor <strong className="text-foreground">{deleteTarget?.name}</strong> akan
              dinonaktifkan dan dihapus dari daftar aktif. Riwayat sesi mengajar dan transaksi honor
              tetap tersimpan aman.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                'Ya, Arsipkan'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
