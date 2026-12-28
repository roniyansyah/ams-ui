'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  Lock,
  LockOpen,
  Mail,
  MoreHorizontal,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User as UserIcon,
  UserCheck,
  UserCog,
  Users,
  X,
  XCircle,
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
import { UserForm } from './form';
import {
  buildWhatsappUrl,
  copyTextToClipboard,
  formatDate,
  formatDateTime,
  formatRoleLabel,
  getInitials,
  getPublicStatsUrl,
  getRoleBadgeClass,
  getRoleNames,
  getStatusMeta,
  isPengelolaRole,
  isSuperAdminUser,
  normalizeUserStatus,
  type AdminUserItem,
  type UserAccountStatus,
  type UserBranchItem,
  type UserRoleItem,
  type UsersStats,
} from './utils';

type SortOption =
  | 'id_asc'
  | 'name_asc'
  | 'name_desc'
  | 'newest'
  | 'last_login_asc'
  | 'last_login_desc';

const PAGE_SIZE_OPTIONS = [5, 10, 15, 25, 50];

const SORT_LABELS: Record<SortOption, string> = {
  id_asc: 'Urutan Bawaan',
  name_asc: 'Nama A–Z',
  name_desc: 'Nama Z–A',
  newest: 'Terbaru Ditambahkan',
  last_login_asc: 'Login Terlama',
  last_login_desc: 'Login Terbaru',
};

const EMPTY_STATS: UsersStats = {
  total_all: 0,
  member: 0,
  student: 0,
  mentor_utama: 0,
  mentor_harian: 0,
  pengelola: 0,
  active: 0,
  suspend: 0,
  non_active: 0,
  verified: 0,
  unverified: 0,
  inactive_6m_warning: 0,
};

export default function UsersView() {
  const router = useRouter();
  const authUser = useAuthStore((state) => state.user);

  const clientIsBranchScoped = Boolean(
    authUser && !isSuperAdminUser(authUser.roles) && authUser.branch_id
  );

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [serverStats, setServerStats] = useState<UsersStats | null>(null);
  const [serverScopedBranchId, setServerScopedBranchId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Metadata for filter dropdowns
  const [roleOptions, setRoleOptions] = useState<UserRoleItem[]>([]);
  const [branchOptions, setBranchOptions] = useState<UserBranchItem[]>([]);

  // Collapsible KPI summary state
  const [statsOpen, setStatsOpen] = useState(true);

  // Floating bottom-right panel (matching Branches view)
  const [activeFloatingPanel, setActiveFloatingPanel] = useState<'none' | 'search' | 'filter'>(
    'none'
  );
  const floatingRef = useRef<HTMLDivElement>(null);
  const floatingSearchRef = useRef<HTMLInputElement>(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);
  const [quickUser, setQuickUser] = useState<AdminUserItem | null>(null);
  const [statusTarget, setStatusTarget] = useState<AdminUserItem | null>(null);
  const [pendingStatus, setPendingStatus] = useState<UserAccountStatus>('active');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<AdminUserItem | null>(null);
  const [isUpdatingVerify, setIsUpdatingVerify] = useState(false);
  const [resetPasswordTarget, setResetPasswordTarget] = useState<AdminUserItem | null>(null);
  const [resetUseDefault, setResetUseDefault] = useState(true);
  const [resetNewPassword, setResetNewPassword] = useState('12345678');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedUserId, setCopiedUserId] = useState<number | null>(null);

  // Pagination, filter and search state
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [verifiedFilter, setVerifiedFilter] = useState<string>('all');
  const [inactive6mOnly, setInactive6mOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('id_asc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [perPage, setPerPage] = useState(15);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const latestUsersRequestId = useRef(0);

  const isBranchScoped = clientIsBranchScoped || Boolean(serverScopedBranchId);
  const activeBranchId = serverScopedBranchId ?? (clientIsBranchScoped ? authUser?.branch_id ?? null : null);
  const activeBranchName = useMemo(() => {
    if (!activeBranchId) return null;
    return (
      authUser?.branch?.name ||
      branchOptions.find((b) => b.id === activeBranchId)?.name ||
      `Cabang #${activeBranchId}`
    );
  }, [activeBranchId, authUser?.branch?.name, branchOptions]);

  // Load role & branch metadata for filters
  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.admin.roles.list({ guard_name: 'web' }).catch(() => null),
      apiClient.admin.branches.list().catch(() => null),
    ]).then(([rolesRes, branchesRes]) => {
      if (!active) return;
      if (rolesRes?.data && Array.isArray(rolesRes.data)) {
        const uniqueRoles = Array.from(
          new Map(
            (rolesRes.data as UserRoleItem[])
              .filter((r) => (r.guard_name || 'web') === 'web')
              .map((r) => [r.name, r])
          ).values()
        );
        setRoleOptions(uniqueRoles);
      }
      if (branchesRes?.data && Array.isArray(branchesRes.data)) {
        setBranchOptions(branchesRes.data as UserBranchItem[]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Close floating panel on Escape, focus search input when search panel opens
  useEffect(() => {
    if (activeFloatingPanel === 'none') return;
    if (activeFloatingPanel === 'search') {
      window.requestAnimationFrame(() => floatingSearchRef.current?.focus());
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveFloatingPanel('none');
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeFloatingPanel]);

  const fetchUsers = useCallback(
    async (opts?: { isRefresh?: boolean }) => {
      const requestId = ++latestUsersRequestId.current;
      try {
        if (opts?.isRefresh) setIsRefreshing(true);
        else setIsLoading(true);
        setError(null);

        const params: {
          page: number;
          per_page: number;
          limit: number;
          search?: string;
          role?: string;
          branch_id?: number;
          status?: string;
          verified?: string;
          inactive_6m?: string;
          sort?: string;
        } = {
          page,
          per_page: perPage,
          limit: perPage,
          sort: sortBy,
        };
        if (search.trim()) params.search = search.trim();
        if (roleFilter !== 'all') params.role = roleFilter;
        if (!isBranchScoped && branchFilter !== 'all') params.branch_id = Number(branchFilter);
        if (statusFilter !== 'all') params.status = statusFilter;
        if (verifiedFilter !== 'all') params.verified = verifiedFilter;
        if (inactive6mOnly) params.inactive_6m = '1';

        const response = await apiClient.admin.users.list(params);
        if (requestId !== latestUsersRequestId.current) return;

        const payload = response.data;
        if (payload) {
          const items = Array.isArray(payload.data)
            ? (payload.data as AdminUserItem[])
            : Array.isArray(payload)
              ? (payload as AdminUserItem[])
              : [];
          setUsers(items);
          setTotalPages(Math.max(1, Number(payload.last_page) || 1));
          setTotalUsers(typeof payload.total === 'number' ? payload.total : items.length);
          if (payload.stats && typeof payload.stats === 'object') {
            setServerStats(payload.stats as UsersStats);
          }
          if (payload.scope?.is_branch_scoped && payload.scope?.branch_id) {
            setServerScopedBranchId(Number(payload.scope.branch_id));
          } else if (payload.scope && !payload.scope.is_branch_scoped) {
            setServerScopedBranchId(null);
          }
        }
      } catch (err: any) {
        if (requestId !== latestUsersRequestId.current) return;
        console.error(err);
        setError(getErrorMessage(err, 'Gagal memuat data pengguna.'));
      } finally {
        if (requestId === latestUsersRequestId.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [
      page,
      perPage,
      search,
      roleFilter,
      branchFilter,
      statusFilter,
      verifiedFilter,
      inactive6mOnly,
      sortBy,
      isBranchScoped,
    ]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchUsers();
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  // Fallback client calculation if a Laravel endpoint hasn't added `stats` yet
  const stats = useMemo<UsersStats>(() => {
    if (serverStats) return serverStats;
    if (users.length === 0) return EMPTY_STATS;
    return {
      total_all: totalUsers,
      member: users.filter((u) => getRoleNames(u).includes('member')).length,
      student: users.filter((u) => getRoleNames(u).includes('student')).length,
      mentor_utama: users.filter((u) => getRoleNames(u).includes('mentor_utama')).length,
      mentor_harian: users.filter((u) => getRoleNames(u).includes('mentor_harian')).length,
      pengelola: users.filter((u) => getRoleNames(u).some(isPengelolaRole)).length,
      active: users.filter((u) => normalizeUserStatus(u.status) === 'active').length,
      suspend: users.filter((u) => normalizeUserStatus(u.status) === 'suspend').length,
      non_active: users.filter((u) => normalizeUserStatus(u.status) === 'non_active').length,
      verified: users.filter((u) => Boolean(u.is_verified || u.profile_verified_at)).length,
      unverified: users.filter((u) => !Boolean(u.is_verified || u.profile_verified_at)).length,
      inactive_6m_warning: users.filter(
        (u) => normalizeUserStatus(u.status) === 'active' && Boolean(u.inactive_over_6_months)
      ).length,
    };
  }, [serverStats, users, totalUsers]);

  const filterBadgeCount =
    (roleFilter !== 'all' ? 1 : 0) +
    (!isBranchScoped && branchFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (verifiedFilter !== 'all' ? 1 : 0) +
    (inactive6mOnly ? 1 : 0) +
    (sortBy !== 'id_asc' ? 1 : 0);

  const hasActiveFilter = Boolean(search.trim()) || filterBadgeCount > 0;

  const handleResetFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setBranchFilter('all');
    setStatusFilter('all');
    setVerifiedFilter('all');
    setInactive6mOnly(false);
    setSortBy('id_asc');
    setPage(1);
  };

  const toggleRoleKpiFilter = (nextRole: string) => {
    setRoleFilter((prev) => (prev === nextRole ? 'all' : nextRole));
    setPage(1);
  };

  const handleOpenAdd = () => {
    setSelectedUser(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: AdminUserItem) => {
    setQuickUser(null);
    setSelectedUser(user);
    setIsModalOpen(true);
  };

  const handleOpenDetailPage = (userId: number) => {
    setQuickUser(null);
    setActiveFloatingPanel('none');
    router.push(`/admin/users/${userId}`);
  };

  const handleCopyStatsLink = async (user: AdminUserItem) => {
    const url = getPublicStatsUrl(user.id);
    const copied = await copyTextToClipboard(url);
    if (copied) {
      setCopiedUserId(user.id);
      window.setTimeout(() => {
        setCopiedUserId((prev) => (prev === user.id ? null : prev));
      }, 2000);
      alertActions.success(
        'Link statistik disalin',
        `Tautan progres publik ${user.name} siap dibagikan ke orang tua: ${url}`
      );
    } else {
      alertActions.error(
        'Gagal menyalin link',
        `Salin manual tautan berikut: ${url}`
      );
    }
  };

  const handleOpenStatusDialog = (user: AdminUserItem) => {
    setQuickUser(null);
    setStatusTarget(user);
    setPendingStatus(normalizeUserStatus(user.status));
  };

  const handleOpenVerifyDialog = (user: AdminUserItem) => {
    setQuickUser(null);
    setVerifyTarget(user);
  };

  const handleOpenResetPasswordDialog = (user: AdminUserItem) => {
    setQuickUser(null);
    setResetPasswordTarget(user);
    setResetUseDefault(true);
    setResetNewPassword('12345678');
    setShowResetPassword(false);
  };

  const handleSubmitForm = async (data: any) => {
    try {
      setIsSaving(true);
      if (selectedUser) {
        await apiClient.admin.users.update(selectedUser.id, data);
        alertActions.success(
          'User berhasil diperbarui',
          `${data.name || selectedUser.name} berhasil disimpan.`
        );
      } else {
        await apiClient.admin.users.create(data);
        alertActions.success(
          'User berhasil ditambahkan',
          `${data.name || data.email || 'User baru'} berhasil dibuat.`
        );
      }
      setIsModalOpen(false);
      setSelectedUser(null);
      await fetchUsers({ isRefresh: true });
    } catch (err: any) {
      alertActions.error(
        'Gagal menyimpan user',
        getErrorMessage(err, 'Data user gagal disimpan.')
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    try {
      setIsUpdatingStatus(true);
      const res = await apiClient.admin.users.updateStatus(statusTarget.id, pendingStatus);
      alertActions.success(
        'Status diperbarui',
        res?.message || `Status ${statusTarget.name} diubah menjadi ${getStatusMeta(pendingStatus).label}.`
      );
      setStatusTarget(null);
      await fetchUsers({ isRefresh: true });
    } catch (err: any) {
      alertActions.error(
        'Gagal mengubah status',
        getErrorMessage(err, 'Status user tidak dapat diperbarui.')
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleConfirmVerifyToggle = async () => {
    if (!verifyTarget) return;
    const currentlyVerified = Boolean(verifyTarget.is_verified || verifyTarget.profile_verified_at);
    const nextVerified = !currentlyVerified;
    try {
      setIsUpdatingVerify(true);
      const res = await apiClient.admin.users.updateVerify(verifyTarget.id, nextVerified);
      alertActions.success(
        nextVerified ? 'Profil diverifikasi' : 'Kunci verifikasi dibuka',
        res?.message ||
          (nextVerified
            ? `Data tambahan ${verifyTarget.name} telah dikunci.`
            : `User ${verifyTarget.name} dapat kembali memperbarui data tambahan.`)
      );
      setVerifyTarget(null);
      await fetchUsers({ isRefresh: true });
    } catch (err: any) {
      alertActions.error(
        'Gagal memperbarui verifikasi',
        getErrorMessage(err, 'Status verifikasi tidak dapat diperbarui.')
      );
    } finally {
      setIsUpdatingVerify(false);
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordTarget) return;
    if (!resetUseDefault && resetNewPassword.length < 8) {
      alertActions.error('Kata sandi terlalu pendek', 'Kata sandi baru minimal 8 karakter.');
      return;
    }
    try {
      setIsResettingPassword(true);
      const res = await apiClient.admin.users.resetPassword(resetPasswordTarget.id, {
        use_default: resetUseDefault,
        password: resetUseDefault ? '12345678' : resetNewPassword,
      });
      alertActions.success(
        'Kata sandi direset',
        res?.message || `Kata sandi ${resetPasswordTarget.name} berhasil diperbarui.`
      );
      setResetPasswordTarget(null);
    } catch (err: any) {
      alertActions.error(
        'Gagal mereset kata sandi',
        getErrorMessage(err, 'Kata sandi gagal direset.')
      );
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await apiClient.admin.users.remove(deleteTarget.id);
      if (quickUser?.id === deleteTarget.id) setQuickUser(null);
      setDeleteTarget(null);
      await fetchUsers({ isRefresh: true });
      alertActions.success(
        'User diarsipkan (soft delete)',
        `${deleteTarget.name} dinonaktifkan dari daftar aktif. Riwayat program tetap aman tersimpan.`
      );
    } catch (err: any) {
      alertActions.error(
        'Gagal menghapus user',
        getErrorMessage(err, `${deleteTarget.name} gagal dihapus.`)
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const safePage = Math.min(page, totalPages);
  const rangeFrom = totalUsers > 0 ? (safePage - 1) * perPage + 1 : 0;
  const rangeTo = totalUsers > 0 ? Math.min(safePage * perPage, totalUsers) : 0;

  const kpiCards = useMemo(() => {
    const base = [
      {
        key: 'member',
        label: 'Total Member',
        value: stats.member,
        hint: 'Role member',
        icon: UserIcon,
        cardClass: 'border-border bg-muted/35',
        iconWrapClass: 'bg-background text-foreground border border-border',
        valueClass: 'text-foreground',
        roleValue: 'member',
      },
      {
        key: 'student',
        label: 'Total Student',
        value: stats.student,
        hint: 'Siswa terdaftar',
        icon: GraduationCap,
        cardClass: 'border-chart-3/35 bg-chart-3/10',
        iconWrapClass: 'bg-chart-3/15 text-chart-3',
        valueClass: 'text-chart-3',
        roleValue: 'student',
      },
      {
        key: 'mentor_utama',
        label: 'Mentor Utama',
        value: stats.mentor_utama,
        hint: 'Pengajar utama',
        icon: UserCheck,
        cardClass: 'border-chart-2/35 bg-chart-2/10',
        iconWrapClass: 'bg-chart-2/15 text-chart-2',
        valueClass: 'text-chart-2',
        roleValue: 'mentor_utama',
      },
      {
        key: 'mentor_harian',
        label: 'Mentor Harian',
        value: stats.mentor_harian,
        hint: 'Pengajar harian',
        icon: UserCog,
        cardClass: 'border-chart-4/35 bg-chart-4/10',
        iconWrapClass: 'bg-chart-4/15 text-chart-4',
        valueClass: 'text-chart-4',
        roleValue: 'mentor_harian',
      },
      {
        key: 'pengelola',
        label: 'Total Pengelola',
        value: stats.pengelola,
        hint: 'Admin & manajemen',
        icon: Shield,
        cardClass: 'border-primary/30 bg-primary/8',
        iconWrapClass: 'bg-primary/15 text-primary',
        valueClass: 'text-primary',
        roleValue: 'pengelola',
      },
    ];

    if (isBranchScoped) {
      // Branch manager/staff view excludes "Total Seluruh Pengguna"
      return base;
    }

    return [
      {
        key: 'total_all',
        label: 'Total Pengguna',
        value: stats.total_all,
        hint: `${stats.active} aktif · ${stats.suspend} suspend`,
        icon: Users,
        cardClass: 'border-chart-2/40 bg-chart-2/12',
        iconWrapClass: 'bg-chart-2/20 text-chart-2',
        valueClass: 'text-foreground',
        roleValue: 'all',
      },
      ...base,
    ];
  }, [stats, isBranchScoped]);

  const renderUserActionsMenu = (user: AdminUserItem, compact = false) => {
    const isVerified = Boolean(user.is_verified || user.profile_verified_at);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant={compact ? 'outline' : 'ghost'}
            size="icon"
            aria-label={`Aksi untuk ${user.name}`}
            className={cn(
              'shrink-0 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground',
              compact ? 'size-8' : 'size-8'
            )}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 border-border bg-card">
          <DropdownMenuLabel className="truncate text-xs">{user.name}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => handleOpenDetailPage(user.id)}
            className="cursor-pointer text-xs"
          >
            <Eye className="mr-2 size-4 text-chart-2" />
            Lihat Detail &amp; Profil
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => void handleCopyStatsLink(user)}
            className="cursor-pointer text-xs"
          >
            {copiedUserId === user.id ? (
              <Check className="mr-2 size-4 text-chart-3" />
            ) : (
              <Link2 className="mr-2 size-4 text-chart-3" />
            )}
            Salin Link Statistik
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleOpenEdit(user)}
            className="cursor-pointer text-xs"
          >
            <Edit3 className="mr-2 size-4" />
            Edit User
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => handleOpenStatusDialog(user)}
            className="cursor-pointer text-xs"
          >
            <ShieldAlert className="mr-2 size-4 text-chart-4" />
            Ubah Status
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleOpenVerifyDialog(user)}
            className="cursor-pointer text-xs"
          >
            {isVerified ? (
              <LockOpen className="mr-2 size-4 text-muted-foreground" />
            ) : (
              <Lock className="mr-2 size-4 text-chart-3" />
            )}
            {isVerified ? 'Buka Verifikasi' : 'Verificate Profil'}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleOpenResetPasswordDialog(user)}
            className="cursor-pointer text-xs"
          >
            <KeyRound className="mr-2 size-4 text-primary" />
            Reset Password
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setDeleteTarget(user)}
            className="cursor-pointer text-xs text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 size-4" />
            Hapus (Soft Delete)
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 pb-28 sm:space-y-6"
    >
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Personal · User
            </p>
            {isBranchScoped && activeBranchName && (
              <Badge
                variant="outline"
                className="border-chart-2/40 bg-chart-2/10 px-2 py-0 text-[10px] font-semibold text-chart-2"
              >
                <Building2 className="mr-1 size-3" />
                {activeBranchName}
              </Badge>
            )}
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Manajemen Pengguna
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            {isBranchScoped
              ? `Daftar pengguna dan statistik khusus cabang ${activeBranchName || 'Anda'}.`
              : 'Kelola akun pengguna, status akses belajar, verifikasi profil, role, dan cabang.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchUsers({ isRefresh: true })}
            disabled={isRefreshing || isLoading}
            className="h-10 shrink-0 rounded-lg border-border bg-card px-3 text-xs font-medium"
          >
            <RefreshCw className={cn('mr-1.5 size-3.5', isRefreshing && 'animate-spin')} />
            <span className="hidden sm:inline">Segarkan</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleOpenAdd}
            className="h-10 flex-1 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 sm:flex-none"
          >
            <Plus className="mr-1.5 size-4" />
            <span>Tambah User Baru</span>
          </Button>
        </div>
      </header>

      {/* Collapsible KPI Summary Strip (6 cards global / 5 cards branch-scoped) */}
      <Card className="overflow-hidden border-border bg-card">
        <button
          type="button"
          onClick={() => setStatsOpen((prev) => !prev)}
          aria-expanded={statsOpen}
          aria-controls="users-kpi-content"
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40 sm:px-5"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/70 text-foreground">
              <Users className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                {isBranchScoped
                  ? `Ringkasan Pengguna — ${activeBranchName || 'Cabang'}`
                  : 'Ringkasan Statistik Pengguna'}
              </p>
              <p className="truncate text-[11px] tabular-nums text-muted-foreground">
                {stats.member} member · {stats.student} student · {stats.mentor_utama} mentor utama ·{' '}
                {stats.mentor_harian} mentor harian · {stats.pengelola} pengelola
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            <span className="hidden sm:inline">{statsOpen ? 'Sembunyikan' : 'Tampilkan'}</span>
            <ChevronDown
              className={cn(
                'size-3.5 transition-transform duration-200',
                statsOpen && 'rotate-180'
              )}
            />
          </span>
        </button>

        <div
          id="users-kpi-content"
          aria-hidden={!statsOpen}
          className={cn(
            'grid transition-[grid-template-rows] duration-200 ease-out',
            statsOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="space-y-3 border-t border-border/70 p-3.5 sm:p-4">
              <section
                className={cn(
                  'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5',
                  isBranchScoped ? 'lg:grid-cols-5' : 'lg:grid-cols-6'
                )}
              >
                {kpiCards.map((item) => {
                  const Icon = item.icon;
                  const isActiveFilter =
                    item.roleValue === 'all'
                      ? roleFilter === 'all' && !inactive6mOnly && statusFilter === 'all'
                      : roleFilter === item.roleValue;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        if (item.roleValue === 'all') {
                          handleResetFilters();
                        } else {
                          toggleRoleKpiFilter(item.roleValue);
                        }
                      }}
                      className={cn(
                        'rounded-xl border p-3.5 text-left transition-all hover:shadow-sm',
                        item.cardClass,
                        isActiveFilter && item.roleValue !== 'all' && 'ring-2 ring-chart-2/60'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1">
                        <span className="truncate text-[11px] font-medium text-foreground/80">
                          {item.label}
                        </span>
                        <span
                          className={cn(
                            'flex size-7 shrink-0 items-center justify-center rounded-lg',
                            item.iconWrapClass
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                      </div>
                      <p
                        className={cn(
                          'text-xl font-bold tabular-nums sm:text-2xl',
                          item.valueClass
                        )}
                      >
                        {item.value.toLocaleString('id-ID')}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                        {item.hint}
                      </p>
                    </button>
                  );
                })}
              </section>

              {stats.inactive_6m_warning > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-chart-4/45 bg-chart-4/10 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-foreground">
                    <AlertTriangle className="size-4 shrink-0 text-chart-4" />
                    <span>
                      <strong>{stats.inactive_6m_warning} pengguna aktif</strong> tercatat tidak
                      login lebih dari 6 bulan. Status <em>Non Active</em> tidak otomatis — tinjau
                      secara manual.
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setInactive6mOnly((prev) => !prev);
                      setPage(1);
                    }}
                    className={cn(
                      'h-7 rounded-lg border-chart-4/50 bg-background px-2.5 text-[11px] font-semibold',
                      inactive6mOnly && 'bg-chart-4 text-white hover:bg-chart-4/90'
                    )}
                  >
                    {inactive6mOnly ? 'Tampilkan Semua' : 'Tinjau >6 Bulan'}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Active Filter Summary Strip (like Branches view) */}
      {hasActiveFilter && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs">
          <span className="font-medium text-muted-foreground">Filter aktif:</span>
          {search.trim() && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal">
              Cari: &ldquo;{search.trim()}&rdquo;
              <button
                type="button"
                aria-label="Hapus kata kunci pencarian"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          {roleFilter !== 'all' && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal capitalize">
              Role: {formatRoleLabel(roleFilter)}
              <button
                type="button"
                aria-label="Reset filter role"
                onClick={() => {
                  setRoleFilter('all');
                  setPage(1);
                }}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          {!isBranchScoped && branchFilter !== 'all' && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal">
              Cabang:{' '}
              {branchOptions.find((b) => String(b.id) === branchFilter)?.name || `#${branchFilter}`}
              <button
                type="button"
                aria-label="Reset filter cabang"
                onClick={() => {
                  setBranchFilter('all');
                  setPage(1);
                }}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          {statusFilter !== 'all' && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal">
              Status: {getStatusMeta(statusFilter).label}
              <button
                type="button"
                aria-label="Reset filter status"
                onClick={() => {
                  setStatusFilter('all');
                  setPage(1);
                }}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          {verifiedFilter !== 'all' && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal">
              Verifikasi: {verifiedFilter === 'verified' ? 'Verificated' : 'Unverificate'}
              <button
                type="button"
                aria-label="Reset filter verifikasi"
                onClick={() => {
                  setVerifiedFilter('all');
                  setPage(1);
                }}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          {inactive6mOnly && (
            <Badge
              variant="outline"
              className="gap-1.5 border-chart-4/50 bg-chart-4/10 pr-1 font-medium text-chart-4"
            >
              <AlertTriangle className="size-3" />
              Tidak login &gt;6 bulan
              <button
                type="button"
                aria-label="Reset filter 6 bulan"
                onClick={() => {
                  setInactive6mOnly(false);
                  setPage(1);
                }}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          {sortBy !== 'id_asc' && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal">
              Urut: {SORT_LABELS[sortBy]}
              <button
                type="button"
                aria-label="Reset urutan"
                onClick={() => {
                  setSortBy('id_asc');
                  setPage(1);
                }}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetFilters}
            className="ml-auto h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="mr-1 size-3" />
            Reset Semua
          </Button>
        </div>
      )}

      {/* Main Directory Card (clean header, floating control panel below) */}
      <Card className="overflow-hidden border-chart-2/35 bg-card shadow-sm">
        {/* Solid chart-2 Header Strip */}
        <div className="flex items-center justify-between gap-3 border-b border-chart-2/30 bg-chart-2 px-4 py-3 text-white dark:text-slate-950 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/15 dark:bg-slate-950/15">
              {viewMode === 'grid' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold uppercase tracking-wider sm:text-[13px]">
                {viewMode === 'grid' ? 'Grid Pengguna' : 'Daftar Pengguna'}
              </p>
              <p className="truncate text-[11px] opacity-85 tabular-nums">
                {rangeFrom}–{rangeTo} dari {totalUsers} pengguna
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide dark:bg-slate-950/15">
            {viewMode === 'grid' ? 'Grid' : 'List'}
          </span>
        </div>

        {/* Content Body */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-muted-foreground">
            <Spinner />
            <p className="text-xs">Memuat data pengguna...</p>
          </div>
        ) : error ? (
          <div className="space-y-3 px-4 py-12 text-center">
            <XCircle className="mx-auto size-8 text-destructive/70" />
            <p className="text-sm font-medium text-destructive">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void fetchUsers()}>
              Coba Lagi
            </Button>
          </div>
        ) : users.length === 0 ? (
          <div className="space-y-2.5 px-4 py-14 text-center">
            <Users className="mx-auto size-10 text-muted-foreground/35" />
            <p className="text-sm font-semibold text-foreground">Pengguna tidak ditemukan</p>
            <p className="text-xs text-muted-foreground">
              {hasActiveFilter
                ? 'Ubah kata kunci pencarian atau reset filter di panel kanan bawah.'
                : 'Belum ada data pengguna yang terdaftar pada cakupan ini.'}
            </p>
            {hasActiveFilter && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className="mt-1"
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Reset Filter
              </Button>
            )}
          </div>
        ) : viewMode === 'list' ? (
          <>
            {/* Mobile Structured Card List (< md) */}
            <div className="divide-y divide-border/70 md:hidden">
              {users.map((user) => {
                const roleNames = getRoleNames(user);
                const statusMeta = getStatusMeta(user.status);
                const isVerified = Boolean(user.is_verified || user.profile_verified_at);
                const branchName = user.branch?.name || 'Global / Tanpa Cabang';

                return (
                  <div key={user.id} className="space-y-2.5 p-3.5 transition-colors hover:bg-muted/20">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setQuickUser(user)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-xs font-bold text-primary">
                          {getInitials(user.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {user.name}
                            </p>
                            <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                              #{user.id}
                            </span>
                          </div>
                          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          title="Salin Link Statistik Publik"
                          aria-label={`Salin link statistik ${user.name}`}
                          onClick={() => void handleCopyStatsLink(user)}
                          className={cn(
                            'size-8 shrink-0 rounded-lg',
                            copiedUserId === user.id
                              ? 'border-chart-3 bg-chart-3/15 text-chart-3'
                              : 'border-chart-3/35 text-chart-3 hover:bg-chart-3/10'
                          )}
                        >
                          {copiedUserId === user.id ? (
                            <Check className="size-3.5" />
                          ) : (
                            <Link2 className="size-3.5" />
                          )}
                        </Button>
                        {renderUserActionsMenu(user, true)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={cn('px-2 py-0 text-[10px] font-semibold', statusMeta.badgeClass)}
                      >
                        {statusMeta.label}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0 text-[10px] font-semibold',
                          isVerified
                            ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                            : 'border-border bg-muted/50 text-muted-foreground'
                        )}
                      >
                        {isVerified ? <Lock className="size-2.5" /> : <LockOpen className="size-2.5" />}
                        {isVerified ? 'Verificated' : 'Unverificate'}
                      </Badge>
                      {user.inactive_over_6_months && (
                        <Badge
                          variant="outline"
                          className="inline-flex items-center gap-1 border-chart-4/50 bg-chart-4/10 px-2 py-0 text-[10px] font-semibold text-chart-4"
                        >
                          <AlertTriangle className="size-2.5" />
                          &gt;6 Bln Tidak Login
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {roleNames.map((roleName) => (
                        <Badge
                          key={roleName}
                          variant="outline"
                          className={cn(
                            'inline-flex items-center gap-1 text-[10px] font-medium capitalize',
                            getRoleBadgeClass(roleName)
                          )}
                        >
                          {isPengelolaRole(roleName) ? (
                            <Shield className="size-3 shrink-0" />
                          ) : (
                            <UserIcon className="size-3 shrink-0" />
                          )}
                          {formatRoleLabel(roleName)}
                        </Badge>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      <span className="inline-flex min-w-0 items-center gap-1">
                        <Building2 className="size-3 shrink-0 text-chart-2" />
                        <span className="truncate">{branchName}</span>
                      </span>
                      {user.phone && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="size-3 shrink-0" />
                          {user.phone}
                        </span>
                      )}
                      {Number(user.active_programs_count || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-chart-3">
                          <GraduationCap className="size-3 shrink-0" />
                          {user.active_programs_count} program aktif
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b-2 border-chart-2/30 bg-chart-2/10 text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                  <tr>
                    <th className="px-4 py-3 sm:px-5">Pengguna</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Cabang</th>
                    <th className="px-4 py-3">Status &amp; Verifikasi</th>
                    <th className="px-4 py-3">Login Terakhir</th>
                    <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {users.map((user) => {
                    const roleNames = getRoleNames(user);
                    const statusMeta = getStatusMeta(user.status);
                    const isVerified = Boolean(user.is_verified || user.profile_verified_at);
                    const branchName = user.branch?.name || '-';

                    return (
                      <motion.tr
                        key={user.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.18 }}
                        onClick={() => setQuickUser(user)}
                        className="cursor-pointer transition-colors hover:bg-chart-2/5"
                      >
                        <td className="px-4 py-3 sm:px-5">
                          <div className="flex items-center gap-3">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-xs font-bold text-primary">
                              {getInitials(user.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-semibold text-foreground">
                                  {user.name}
                                </span>
                                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                                  #{user.id}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                                <span className="truncate">{user.email}</span>
                                {user.phone && (
                                  <span className="tabular-nums">· {user.phone}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {roleNames.map((roleName) => (
                              <Badge
                                key={roleName}
                                variant="outline"
                                className={cn(
                                  'inline-flex items-center gap-1 text-[11px] font-medium capitalize',
                                  getRoleBadgeClass(roleName)
                                )}
                              >
                                {isPengelolaRole(roleName) ? (
                                  <Shield className="size-3 shrink-0" />
                                ) : (
                                  <UserIcon className="size-3 shrink-0" />
                                )}
                                {formatRoleLabel(roleName)}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            {branchName !== '-' && (
                              <Building2 className="size-3.5 shrink-0 text-chart-2" />
                            )}
                            <span>{branchName}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                'inline-flex items-center gap-1 text-[11px] font-semibold',
                                statusMeta.badgeClass
                              )}
                            >
                              {statusMeta.key === 'active' ? (
                                <CheckCircle2 className="size-3 shrink-0" />
                              ) : statusMeta.key === 'suspend' ? (
                                <ShieldAlert className="size-3 shrink-0" />
                              ) : (
                                <Clock className="size-3 shrink-0" />
                              )}
                              {statusMeta.label}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={cn(
                                'inline-flex items-center gap-1 text-[10px] font-semibold',
                                isVerified
                                  ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                                  : 'border-border bg-muted/50 text-muted-foreground'
                              )}
                            >
                              {isVerified ? (
                                <Lock className="size-2.5 shrink-0" />
                              ) : (
                                <LockOpen className="size-2.5 shrink-0" />
                              )}
                              {isVerified ? 'Verificated' : 'Unverificate'}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="space-y-0.5">
                            <p className="tabular-nums text-foreground">
                              {user.last_login_at ? formatDate(user.last_login_at) : 'Belum pernah'}
                            </p>
                            {user.inactive_over_6_months && (
                              <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-chart-4">
                                <AlertTriangle className="size-3 shrink-0" />
                                &gt;6 bln tidak login
                              </p>
                            )}
                          </div>
                        </td>
                        <td
                          className="px-4 py-3 text-right sm:px-5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              title="Salin Link Statistik Publik (untuk Orang Tua)"
                              aria-label={`Salin link statistik ${user.name}`}
                              onClick={() => void handleCopyStatsLink(user)}
                              className={cn(
                                'size-8 rounded-lg',
                                copiedUserId === user.id
                                  ? 'bg-chart-3/15 text-chart-3'
                                  : 'text-chart-3 hover:bg-chart-3/15 hover:text-chart-3'
                              )}
                            >
                              {copiedUserId === user.id ? (
                                <Check className="size-4" />
                              ) : (
                                <Link2 className="size-4" />
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              title="Lihat Detail & Profil"
                              aria-label={`Lihat detail ${user.name}`}
                              onClick={() => handleOpenDetailPage(user.id)}
                              className="size-8 rounded-lg text-chart-2 hover:bg-chart-2/15 hover:text-chart-2"
                            >
                              <Eye className="size-4" />
                            </Button>
                            {renderUserActionsMenu(user)}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          /* Grid View */
          <div className="grid grid-cols-1 gap-3.5 p-3.5 sm:grid-cols-2 sm:p-4 xl:grid-cols-3">
            {users.map((user) => {
              const roleNames = getRoleNames(user);
              const statusMeta = getStatusMeta(user.status);
              const isVerified = Boolean(user.is_verified || user.profile_verified_at);
              const branchName = user.branch?.name || 'Global / Tanpa Cabang';

              return (
                <motion.div
                  key={user.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-chart-2/45 hover:shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setQuickUser(user)}
                    className="flex flex-1 flex-col gap-3 p-4 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-sm font-bold text-primary">
                          {getInitials(user.name)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-foreground">
                            {user.name}
                          </h3>
                          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          'shrink-0 px-2 py-0.5 text-[10px] font-semibold',
                          statusMeta.badgeClass
                        )}
                      >
                        {statusMeta.label}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0 text-[10px] font-semibold',
                          isVerified
                            ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                            : 'border-border bg-muted/50 text-muted-foreground'
                        )}
                      >
                        {isVerified ? <Lock className="size-2.5" /> : <LockOpen className="size-2.5" />}
                        {isVerified ? 'Verificated' : 'Unverificate'}
                      </Badge>
                      {user.inactive_over_6_months && (
                        <Badge
                          variant="outline"
                          className="inline-flex items-center gap-1 border-chart-4/50 bg-chart-4/10 px-2 py-0 text-[10px] font-semibold text-chart-4"
                        >
                          <AlertTriangle className="size-2.5" />
                          &gt;6 Bln Tidak Login
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {roleNames.map((roleName) => (
                        <Badge
                          key={roleName}
                          variant="outline"
                          className={cn(
                            'inline-flex items-center gap-1 text-[10px] font-medium capitalize',
                            getRoleBadgeClass(roleName)
                          )}
                        >
                          {isPengelolaRole(roleName) ? (
                            <Shield className="size-3 shrink-0" />
                          ) : (
                            <UserIcon className="size-3 shrink-0" />
                          )}
                          {formatRoleLabel(roleName)}
                        </Badge>
                      ))}
                    </div>

                    <div className="mt-auto space-y-1 text-[11px] text-muted-foreground">
                      <p className="flex items-center gap-1.5">
                        <Building2 className="size-3.5 shrink-0 text-chart-2" />
                        <span className="truncate">{branchName}</span>
                      </p>
                      {user.phone && (
                        <p className="flex items-center gap-1.5 tabular-nums">
                          <Phone className="size-3.5 shrink-0" />
                          <span>{user.phone}</span>
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-muted/20 px-4 py-2.5">
                    <span className="font-mono text-[11px] text-muted-foreground">#{user.id}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Salin Link Statistik Publik"
                        aria-label={`Salin link statistik ${user.name}`}
                        onClick={() => void handleCopyStatsLink(user)}
                        className={cn(
                          'size-8 rounded-lg',
                          copiedUserId === user.id
                            ? 'bg-chart-3/15 text-chart-3'
                            : 'text-chart-3 hover:bg-chart-3/15 hover:text-chart-3'
                        )}
                      >
                        {copiedUserId === user.id ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Link2 className="size-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Lihat Detail & Profil"
                        aria-label={`Lihat detail ${user.name}`}
                        onClick={() => handleOpenDetailPage(user.id)}
                        className="size-8 rounded-lg text-chart-2 hover:bg-chart-2/15 hover:text-chart-2"
                      >
                        <Eye className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Edit User"
                        aria-label={`Edit ${user.name}`}
                        onClick={() => handleOpenEdit(user)}
                        className="size-8 rounded-lg text-foreground hover:bg-muted"
                      >
                        <Edit3 className="size-3.5" />
                      </Button>
                      {renderUserActionsMenu(user)}
                    </div>
                  </div>
                </motion.div>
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
              <strong className="text-foreground">{totalUsers}</strong> pengguna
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

      {/* Floating Bottom-Right Individual Action Buttons (matching Branches view) */}
      <div
        ref={floatingRef}
        className="fixed bottom-4 right-4 z-40 flex items-end gap-2.5 sm:bottom-6 sm:right-6"
      >
        <AnimatePresence mode="wait">
          {activeFloatingPanel === 'search' && (
            <motion.div
              key="users-floating-search"
              initial={{ opacity: 0, x: 10, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 10, scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              role="dialog"
              aria-label="Panel pencarian pengguna"
              className="w-[calc(100vw-6.5rem)] max-w-xs overflow-hidden rounded-2xl border border-primary/25 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border/70 bg-primary/5 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Search className="size-3.5 text-primary" />
                  <h2 className="text-xs font-semibold text-foreground">Cari Pengguna</h2>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6 rounded-md"
                  aria-label="Tutup panel pencarian"
                  onClick={() => setActiveFloatingPanel('none')}
                >
                  <X className="size-3.5" />
                </Button>
              </div>

              <div className="space-y-2.5 p-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={floatingSearchRef}
                    id="users-floating-search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Nama, email, atau WhatsApp..."
                    className="h-9 bg-background pl-9 pr-8 text-sm"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Hapus kata kunci"
                      onClick={() => {
                        setSearch('');
                        setPage(1);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
                  <span>
                    <strong className="text-foreground">{totalUsers}</strong> hasil ditemukan
                  </span>
                  {search.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setPage(1);
                      }}
                      className="font-medium text-primary hover:underline"
                    >
                      Bersihkan
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeFloatingPanel === 'filter' && (
            <motion.div
              key="users-floating-filter"
              initial={{ opacity: 0, x: 10, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 10, scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              role="dialog"
              aria-label="Panel filter dan urutan pengguna"
              className="max-h-[75dvh] w-[calc(100vw-6.5rem)] max-w-xs overflow-y-auto rounded-2xl border border-chart-2/35 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-chart-2/20 bg-chart-2/10 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-3.5 text-chart-2" />
                  <h2 className="text-xs font-semibold text-foreground">Filter &amp; Urutan</h2>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6 rounded-md"
                  aria-label="Tutup panel filter"
                  onClick={() => setActiveFloatingPanel('none')}
                >
                  <X className="size-3.5" />
                </Button>
              </div>

              <div className="space-y-3 p-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Role</Label>
                  <Select
                    value={roleFilter}
                    onValueChange={(value) => {
                      setRoleFilter(value);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-9 w-full bg-background text-xs">
                      <SelectValue placeholder="Semua Role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Role</SelectItem>
                      <SelectItem value="pengelola">Semua Pengelola (Admin)</SelectItem>
                      {roleOptions.map((r) => (
                        <SelectItem key={r.name} value={r.name} className="capitalize">
                          {formatRoleLabel(r.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {!isBranchScoped && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Cabang</Label>
                    <Select
                      value={branchFilter}
                      onValueChange={(value) => {
                        setBranchFilter(value);
                        setPage(1);
                      }}
                    >
                      <SelectTrigger className="h-9 w-full bg-background text-xs">
                        <SelectValue placeholder="Semua Cabang" />
                      </SelectTrigger>
                      <SelectContent>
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

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Status</Label>
                    <Select
                      value={statusFilter}
                      onValueChange={(value) => {
                        setStatusFilter(value);
                        setPage(1);
                      }}
                    >
                      <SelectTrigger className="h-9 w-full bg-background text-xs">
                        <SelectValue placeholder="Semua" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Semua</SelectItem>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="suspend">Suspend</SelectItem>
                        <SelectItem value="non_active">Non Active</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Verifikasi</Label>
                    <Select
                      value={verifiedFilter}
                      onValueChange={(value) => {
                        setVerifiedFilter(value);
                        setPage(1);
                      }}
                    >
                      <SelectTrigger className="h-9 w-full bg-background text-xs">
                        <SelectValue placeholder="Semua" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Semua</SelectItem>
                        <SelectItem value="verified">Verificated</SelectItem>
                        <SelectItem value="unverified">Unverificate</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Urutkan</Label>
                  <Select
                    value={sortBy}
                    onValueChange={(v) => {
                      setSortBy(v as SortOption);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-9 w-full bg-background text-xs">
                      <SelectValue placeholder="Urutkan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="id_asc">Urutan Bawaan</SelectItem>
                      <SelectItem value="name_asc">Nama A–Z</SelectItem>
                      <SelectItem value="name_desc">Nama Z–A</SelectItem>
                      <SelectItem value="newest">Terbaru Ditambahkan</SelectItem>
                      <SelectItem value="last_login_asc">Login Terlama</SelectItem>
                      <SelectItem value="last_login_desc">Login Terbaru</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setInactive6mOnly((prev) => !prev);
                    setPage(1);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors',
                    inactive6mOnly
                      ? 'border-chart-4 bg-chart-4/15 text-foreground'
                      : 'border-border bg-muted/30 text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <AlertTriangle className="size-3.5 text-chart-4" />
                    Tidak login &gt;6 bulan
                  </span>
                  <span className="rounded-full bg-background px-2 py-0.5 text-[10px] font-bold tabular-nums text-foreground">
                    {stats.inactive_6m_warning}
                  </span>
                </button>

                <div className="flex items-center justify-between border-t border-border/70 pt-2.5">
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    <strong className="text-foreground">{totalUsers}</strong> hasil
                  </span>

                  <div className="flex items-center gap-1.5">
                    {filterBadgeCount > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRoleFilter('all');
                          setBranchFilter('all');
                          setStatusFilter('all');
                          setVerifiedFilter('all');
                          setInactive6mOnly(false);
                          setSortBy('id_asc');
                          setPage(1);
                        }}
                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                      >
                        Reset
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 rounded-lg bg-chart-2 px-3 text-xs text-white hover:bg-chart-2/90"
                      onClick={() => setActiveFloatingPanel('none')}
                    >
                      Selesai
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Vertical stack of separate floating buttons */}
        <div className="flex flex-col items-end gap-2">
          {hasActiveFilter && (
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={handleResetFilters}
              title="Reset semua pencarian & filter"
              aria-label="Reset semua pencarian dan filter"
              className="size-10 rounded-full border-destructive/35 bg-card text-destructive shadow-md transition-transform hover:scale-105 hover:bg-destructive/10 hover:text-destructive active:scale-95"
            >
              <RotateCcw className="size-4" />
            </Button>
          )}

          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => setViewMode((prev) => (prev === 'list' ? 'grid' : 'list'))}
            title={viewMode === 'list' ? 'Beralih ke tampilan Grid' : 'Beralih ke tampilan List'}
            aria-label={viewMode === 'list' ? 'Beralih ke tampilan Grid' : 'Beralih ke tampilan List'}
            className="size-11 rounded-full border-chart-4/45 bg-card text-chart-4 shadow-md transition-transform hover:scale-105 hover:border-chart-4 hover:bg-chart-4/10 active:scale-95"
          >
            {viewMode === 'list' ? <LayoutGrid className="size-4.5" /> : <List className="size-4.5" />}
          </Button>

          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-expanded={activeFloatingPanel === 'filter'}
            onClick={() =>
              setActiveFloatingPanel((prev) => (prev === 'filter' ? 'none' : 'filter'))
            }
            title="Filter & urutkan pengguna"
            aria-label="Filter dan urutkan pengguna"
            className={cn(
              'relative size-11 rounded-full shadow-md transition-transform hover:scale-105 active:scale-95',
              activeFloatingPanel === 'filter' || filterBadgeCount > 0
                ? 'border-chart-2 bg-chart-2 text-white hover:bg-chart-2/90 hover:text-white'
                : 'border-chart-2/45 bg-card text-chart-2 hover:border-chart-2 hover:bg-chart-2/10'
            )}
          >
            {activeFloatingPanel === 'filter' ? (
              <X className="size-4.5" />
            ) : (
              <SlidersHorizontal className="size-4.5" />
            )}
            {filterBadgeCount > 0 && activeFloatingPanel !== 'filter' && (
              <span className="absolute -right-1 -top-1 inline-flex size-4.5 items-center justify-center rounded-full border border-chart-2 bg-background text-[10px] font-bold text-chart-2">
                {filterBadgeCount}
              </span>
            )}
          </Button>

          <Button
            type="button"
            size="icon"
            aria-expanded={activeFloatingPanel === 'search'}
            onClick={() =>
              setActiveFloatingPanel((prev) => (prev === 'search' ? 'none' : 'search'))
            }
            title="Cari pengguna"
            aria-label="Cari pengguna"
            className="relative size-12 rounded-full border border-primary/20 bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary/95 active:scale-95"
          >
            {activeFloatingPanel === 'search' ? (
              <X className="size-5" />
            ) : (
              <Search className="size-5" />
            )}
            {search.trim() && activeFloatingPanel !== 'search' && (
              <span
                className="absolute right-1 top-1 size-2.5 rounded-full border-2 border-primary bg-chart-3"
                aria-hidden="true"
              />
            )}
          </Button>
        </div>
      </div>

      {/* Simple Quick Info Modal (clicking the card/row shows concise info only) */}
      <Dialog open={Boolean(quickUser)} onOpenChange={(open) => !open && setQuickUser(null)}>
        <DialogContent className="max-h-[85dvh] w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-border bg-card p-0 sm:max-w-md">
          {quickUser && (() => {
            const statusMeta = getStatusMeta(quickUser.status);
            const isVerified = Boolean(quickUser.is_verified || quickUser.profile_verified_at);
            const waUrl = buildWhatsappUrl(quickUser.phone);
            return (
              <>
                <DialogHeader className="border-b border-border bg-chart-2/10 px-5 pb-4 pt-5 pr-12 text-left">
                  <div className="flex items-center gap-3">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/15 text-base font-bold text-primary">
                      {getInitials(quickUser.name)}
                    </div>
                    <div className="min-w-0">
                      <DialogTitle className="truncate text-base font-bold text-foreground">
                        {quickUser.name}
                      </DialogTitle>
                      <DialogDescription className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-mono">#{quickUser.id}</span>
                        <Badge
                          variant="outline"
                          className={cn('px-1.5 py-0 text-[10px] font-semibold', statusMeta.badgeClass)}
                        >
                          {statusMeta.label}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            'px-1.5 py-0 text-[10px] font-semibold',
                            isVerified
                              ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                              : 'border-border bg-background text-muted-foreground'
                          )}
                        >
                          {isVerified ? 'Verificated' : 'Unverificate'}
                        </Badge>
                      </DialogDescription>
                    </div>
                  </div>
                </DialogHeader>

                <div className="space-y-3.5 p-5">
                  {quickUser.inactive_over_6_months && (
                    <div className="flex items-start gap-2 rounded-xl border border-chart-4/45 bg-chart-4/10 p-3 text-xs text-foreground">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-chart-4" />
                      <span>
                        Pengguna ini sudah tidak login selama{' '}
                        <strong>{quickUser.days_since_last_login ?? '>180'} hari</strong> (&gt;6 bulan).
                      </span>
                    </div>
                  )}

                  <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <Mail className="size-4 shrink-0 text-chart-2" />
                      <span className="break-all text-foreground">{quickUser.email}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Phone className="size-4 shrink-0 text-chart-2" />
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tabular-nums text-chart-3 hover:underline"
                        >
                          {quickUser.phone}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Belum diisi</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Building2 className="size-4 shrink-0 text-chart-2" />
                      <span className="text-foreground">
                        {quickUser.branch?.name || 'Global / Tanpa Cabang'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Clock className="size-4 shrink-0 text-chart-2" />
                      <span className="text-muted-foreground">
                        Login terakhir:{' '}
                        <strong className="text-foreground">
                          {formatDateTime(quickUser.last_login_at)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {getRoleNames(quickUser).map((roleName) => (
                      <Badge
                        key={roleName}
                        variant="outline"
                        className={cn(
                          'inline-flex items-center gap-1 text-[11px] font-medium capitalize',
                          getRoleBadgeClass(roleName)
                        )}
                      >
                        {isPengelolaRole(roleName) ? (
                          <Shield className="size-3 shrink-0" />
                        ) : (
                          <UserIcon className="size-3 shrink-0" />
                        )}
                        {formatRoleLabel(roleName)}
                      </Badge>
                    ))}
                  </div>

                  {Number(quickUser.total_programs_count || 0) > 0 && (
                    <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs">
                      <span className="text-muted-foreground">Program terdaftar</span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {quickUser.active_programs_count ?? 0} aktif ·{' '}
                        {quickUser.total_programs_count} total
                      </span>
                    </div>
                  )}
                </div>

                <DialogFooter className="flex flex-col-reverse gap-2 border-t border-border bg-muted/20 px-5 py-3.5 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setQuickUser(null)}
                    className="min-h-10 text-xs"
                  >
                    Tutup
                  </Button>
                  <Button
                    type="button"
                    onClick={() => handleOpenDetailPage(quickUser.id)}
                    className="min-h-10 bg-chart-2 text-xs font-semibold text-white hover:bg-chart-2/90"
                  >
                    <Eye className="mr-1.5 size-3.5" />
                    Lihat Detail &amp; Profil
                  </Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Create / Edit User Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-h-[85dvh] w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-border bg-card p-5 sm:max-w-xl">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="text-foreground">
              {selectedUser ? 'Edit User' : 'Tambah User Baru'}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              {selectedUser
                ? 'Perbarui data akun, role, cabang, kata sandi, status, dan verifikasi profil.'
                : 'Buat akun baru lengkap dengan pilihan kata sandi default 12345678, role, cabang, dan status.'}
            </DialogDescription>
          </DialogHeader>
          <UserForm
            key={selectedUser?.id ?? 'new'}
            initialData={selectedUser}
            onSubmit={handleSubmitForm}
            onCancel={() => setIsModalOpen(false)}
            isLoading={isSaving}
            scopedBranchId={isBranchScoped ? activeBranchId : null}
            scopedBranchName={isBranchScoped ? activeBranchName : null}
          />
        </DialogContent>
      </Dialog>

      {/* Status Action Dialog */}
      <Dialog open={Boolean(statusTarget)} onOpenChange={(open) => !open && setStatusTarget(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>Ubah Status Pengguna</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Atur status akun untuk <strong className="text-foreground">{statusTarget?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 py-2">
            {(['active', 'suspend', 'non_active'] as UserAccountStatus[]).map((option) => {
              const meta = getStatusMeta(option);
              const selected = pendingStatus === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setPendingStatus(option)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                    selected
                      ? 'border-chart-2 bg-chart-2/10'
                      : 'border-border bg-background hover:bg-muted/35'
                  )}
                >
                  <Badge variant="outline" className={cn('mt-0.5 shrink-0 text-[10px]', meta.badgeClass)}>
                    {meta.label}
                  </Badge>
                  <div className="min-w-0 text-xs">
                    <p className="font-semibold text-foreground">{meta.label}</p>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">
                      {meta.description}
                    </p>
                  </div>
                </button>
              );
            })}

            {pendingStatus === 'suspend' && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  Perhatian: Status <strong>Suspend</strong> akan memaksa mencabut sementara{' '}
                  <strong>{statusTarget?.active_programs_count ?? 0} akses belajar program aktif</strong>{' '}
                  milik pengguna ini dan mengakhiri sesi login aktifnya.
                </span>
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isUpdatingStatus}
              onClick={() => setStatusTarget(null)}
              className="min-h-10 text-xs"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant={pendingStatus === 'suspend' ? 'destructive' : 'default'}
              disabled={isUpdatingStatus}
              onClick={() => void handleConfirmStatusChange()}
              className="min-h-10 text-xs font-semibold"
            >
              {isUpdatingStatus && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Simpan Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Verify / Unverify Action Dialog */}
      <Dialog open={Boolean(verifyTarget)} onOpenChange={(open) => !open && setVerifyTarget(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          {verifyTarget && (() => {
            const currentlyVerified = Boolean(
              verifyTarget.is_verified || verifyTarget.profile_verified_at
            );
            return (
              <>
                <DialogHeader className="text-left">
                  <DialogTitle className="flex items-center gap-2">
                    <ShieldCheck className="size-5 text-chart-3" />
                    {currentlyVerified ? 'Buka Kunci Verifikasi?' : 'Verificate Profil User?'}
                  </DialogTitle>
                  <DialogDescription className="text-xs sm:text-sm">
                    {currentlyVerified
                      ? `Status ${verifyTarget.name} akan diubah ke Unverificate sehingga user dapat kembali mengubah data tambahan di profilnya.`
                      : `Status ${verifyTarget.name} akan diubah ke Verificated dan seluruh isian data tambahan di halaman profilnya akan dikunci.`}
                  </DialogDescription>
                </DialogHeader>

                {!currentlyVerified && !verifyTarget.profile_complete && (
                  <div className="flex items-start gap-2 rounded-xl border border-chart-4/45 bg-chart-4/10 p-3 text-xs text-foreground">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-chart-4" />
                    <span>
                      Data tambahan profil user ini belum terisi 100%. Anda tetap dapat memverifikasi secara manual jika data dianggap cukup.
                    </span>
                  </div>
                )}

                <DialogFooter className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUpdatingVerify}
                    onClick={() => setVerifyTarget(null)}
                    className="min-h-10 text-xs"
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    disabled={isUpdatingVerify}
                    onClick={() => void handleConfirmVerifyToggle()}
                    className={cn(
                      'min-h-10 text-xs font-semibold',
                      !currentlyVerified && 'bg-chart-3 text-white hover:bg-chart-3/90'
                    )}
                  >
                    {isUpdatingVerify && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                    {currentlyVerified ? 'Ubah ke Unverificate' : 'Ya, Verificate & Kunci'}
                  </Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog
        open={Boolean(resetPasswordTarget)}
        onOpenChange={(open) => !open && setResetPasswordTarget(null)}
      >
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="size-5 text-primary" />
              Reset Password Pengguna
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Atur ulang kata sandi untuk{' '}
              <strong className="text-foreground">{resetPasswordTarget?.name}</strong>. Seluruh sesi
              login aktif user akan diakhiri.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmResetPassword} className="space-y-4 pt-1">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => {
                  setResetUseDefault(true);
                  setResetNewPassword('12345678');
                }}
                className={cn(
                  'rounded-lg py-2 text-xs font-semibold transition-colors',
                  resetUseDefault ? 'bg-chart-2 text-white shadow-xs' : 'text-muted-foreground'
                )}
              >
                Default 12345678
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetUseDefault(false);
                  setResetNewPassword('');
                }}
                className={cn(
                  'rounded-lg py-2 text-xs font-semibold transition-colors',
                  !resetUseDefault ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground'
                )}
              >
                Kata Sandi Kustom
              </button>
            </div>

            {resetUseDefault ? (
              <div className="flex items-center justify-between rounded-xl border border-chart-2/30 bg-chart-2/10 px-3.5 py-3 text-xs">
                <span>Kata sandi akan direset ke:</span>
                <code className="rounded bg-background px-2 py-0.5 font-mono font-bold text-chart-2">
                  12345678
                </code>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="reset-password-input" className="text-xs font-medium">
                  Kata Sandi Baru
                </Label>
                <div className="relative">
                  <Input
                    id="reset-password-input"
                    type={showResetPassword ? 'text' : 'password'}
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    minLength={8}
                    required
                    placeholder="Minimal 8 karakter"
                    className="h-10 pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showResetPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showResetPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
            )}

            <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={isResettingPassword}
                onClick={() => setResetPasswordTarget(null)}
                className="min-h-10 text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isResettingPassword}
                className="min-h-10 text-xs font-semibold"
              >
                {isResettingPassword && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                Reset Password
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Soft Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="text-foreground">Hapus Pengguna (Soft Delete)?</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Pengguna <strong className="text-foreground">{deleteTarget?.name}</strong> (
              {deleteTarget?.email}) akan diarsipkan dari daftar aktif.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-chart-2/35 bg-chart-2/10 p-3 text-xs leading-relaxed text-foreground">
            Penghapusan menggunakan metode <strong>soft delete</strong> (<code>row_status = -1</code> /{' '}
            <code>deleted_at</code>). Seluruh data siswa yang pernah mengikuti program, riwayat
            transaksi, dan sertifikat <strong>tetap tersimpan aman</strong>.
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
              className="min-h-10 text-xs"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="min-h-10 text-xs font-semibold"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Mengarsipkan...
                </>
              ) : (
                <>
                  <Trash2 className="mr-1.5 size-3.5" />
                  Ya, Soft Delete
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
