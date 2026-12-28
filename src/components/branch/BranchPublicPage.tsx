'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Coins,
  CreditCard,
  Edit3,
  ExternalLink,
  GraduationCap,
  History,
  LayoutDashboard,
  Loader2,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserCog,
  UserMinus,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';
import { PageLoader } from '@/components/ui/loaders';
import BranchPhotoField from '@/components/branch/BranchPhotoField';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';
import { cn } from '@/lib/utils';
import {
  BRANCH_TYPE_OPTIONS,
  buildWhatsappUrl,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPoints,
  getBranchTypeBadgeClass,
  getExpiryInfo,
  getSafeExternalUrl,
  isBranchActive,
  isUserAdmin,
  toDateInputValue,
  type BranchDetail,
  type BranchStaffSlot,
  type BranchType,
  type ManagerOption,
  type PublicBranchDetail,
} from '@/components/admin/views/Branches/types';

type ActivityTab = 'all' | 'payment' | 'wallet_point' | 'activity';

interface SectionNavItem {
  id: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DEFAULT_ACTIVITY_PAGE_SIZE = 5;
const ACTIVITY_PAGE_SIZE_OPTIONS = [5, 10, 20];

const STATUS_BADGE_MAP: Record<string, string> = {
  paid: 'border-chart-3/40 bg-chart-3/10 text-chart-3',
  completed: 'border-chart-3/40 bg-chart-3/10 text-chart-3',
  active: 'border-chart-3/40 bg-chart-3/10 text-chart-3',
  pending: 'border-chart-4/40 bg-chart-4/10 text-chart-4',
  overdue: 'border-destructive/40 bg-destructive/10 text-destructive',
  cancelled: 'border-destructive/40 bg-destructive/10 text-destructive',
  info: 'border-chart-2/40 bg-chart-2/10 text-chart-2',
};

const ACTIVITY_TABS: { key: ActivityTab; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'payment', label: 'Pembayaran' },
  { key: 'wallet_point', label: 'Wallet & Point' },
  { key: 'activity', label: 'Aktivitas' },
];

const CATEGORY_LABEL_MAP: Record<string, string> = {
  payment: 'Pembayaran',
  wallet_point: 'Wallet & Point',
  activity: 'Aktivitas',
};

function unwrapUsers(payload: unknown): ManagerOption[] {
  if (Array.isArray(payload)) return payload as ManagerOption[];
  if (payload && typeof payload === 'object') {
    const record = payload as { data?: unknown; items?: unknown };
    if (Array.isArray(record.data)) return record.data as ManagerOption[];
    if (Array.isArray(record.items)) return record.items as ManagerOption[];
  }
  return [];
}

export default function BranchPublicPage({ branchId }: { branchId: string }) {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const [hydrated, setHydrated] = useState(false);

  const [publicData, setPublicData] = useState<PublicBranchDetail | null>(null);
  const [adminData, setAdminData] = useState<BranchDetail | null>(null);
  const [allUsers, setAllUsers] = useState<ManagerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Activity table filter + pagination
  const [activityTab, setActivityTab] = useState<ActivityTab>('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [activityPage, setActivityPage] = useState(1);
  const [activityPageSize, setActivityPageSize] = useState(DEFAULT_ACTIVITY_PAGE_SIZE);

  // Active section highlight & collapsible hamburger dock state
  const [activeSection, setActiveSection] = useState<string>('branch-profil');
  const [dockOpen, setDockOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);

  // Admin Edit Cabang Dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<BranchType>('Chapter');
  const [editProvince, setEditProvince] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editMapsUrl, setEditMapsUrl] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editOpsWa, setEditOpsWa] = useState('');
  const [editOpsEmail, setEditOpsEmail] = useState('');
  const [editExpiresAt, setEditExpiresAt] = useState('');
  const [editManagerId, setEditManagerId] = useState<string>('none');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Admin Staff / Personnel Dialog state
  const [staffSlot, setStaffSlot] = useState<BranchStaffSlot | null>(null);
  const [staffMode, setStaffMode] = useState<'existing' | 'new'>('existing');
  const [selectedUserId, setSelectedUserId] = useState<string>('none');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffSaving, setStaffSaving] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [removingKey, setRemovingKey] = useState<string | null>(null);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const numericId = Number(branchId);
  const shouldAttemptAdmin = hydrated && Boolean(token) && isUserAdmin(user);

  const loadAllUsers = useCallback(async () => {
    if (!shouldAttemptAdmin) return;
    try {
      const response = await apiClient.admin.users.list({ per_page: 100 });
      setAllUsers(unwrapUsers(response.data));
    } catch {
      setAllUsers([]);
    }
  }, [shouldAttemptAdmin]);

  const fetchBranch = useCallback(
    async (isRefresh = false) => {
      if (!Number.isFinite(numericId) || numericId <= 0) {
        setError('ID cabang tidak valid.');
        setLoading(false);
        return;
      }

      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        if (shouldAttemptAdmin) {
          try {
            const adminRes = await apiClient.admin.branches.get(numericId);
            const data = adminRes.data as BranchDetail;
            setAdminData(data);
            setPublicData(null);
            return;
          } catch (adminErr: unknown) {
            const status = (adminErr as { response?: { status?: number } })?.response?.status;
            if (status !== 401 && status !== 403) {
              throw adminErr;
            }
          }
        }

        const publicRes = await apiClient.auth.getBranch(numericId);
        setAdminData(null);
        setPublicData(publicRes.data as PublicBranchDetail);
      } catch (err) {
        setAdminData(null);
        setPublicData(null);
        setError(getErrorMessage(err, 'Halaman cabang tidak ditemukan atau sedang nonaktif.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [numericId, shouldAttemptAdmin]
  );

  useEffect(() => {
    if (!hydrated) return;
    void fetchBranch(false);
    void loadAllUsers();
  }, [hydrated, fetchBranch, loadAllUsers]);

  const isAdminView = Boolean(adminData);
  const branch = adminData || publicData;

  const sections: SectionNavItem[] = useMemo(() => {
    if (isAdminView) {
      return [
        { id: 'branch-profil', label: 'Profil Cabang', shortLabel: 'Profil', icon: Building2 },
        { id: 'branch-statistik', label: 'Statistik', shortLabel: 'Statistik', icon: BarChart3 },
        { id: 'branch-lokasi', label: 'Lokasi & Maps', shortLabel: 'Lokasi', icon: MapPin },
        { id: 'branch-kontak', label: 'Kontak Cabang', shortLabel: 'Kontak', icon: Phone },
        { id: 'branch-pengelola', label: 'Pengelola', shortLabel: 'Pengelola', icon: UserCog },
        { id: 'branch-riwayat', label: 'Riwayat', shortLabel: 'Riwayat', icon: History },
      ];
    }
    return [
      { id: 'branch-profil', label: 'Profil Cabang', shortLabel: 'Profil', icon: Building2 },
      { id: 'branch-lokasi', label: 'Lokasi & Maps', shortLabel: 'Lokasi', icon: MapPin },
      { id: 'branch-kontak', label: 'Kontak Cabang', shortLabel: 'Kontak', icon: Phone },
    ];
  }, [isAdminView]);

  // Scroll-spy for active section highlight in right floating dock
  useEffect(() => {
    if (!branch) return;
    const observers: IntersectionObserver[] = [];

    sections.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (!el) return;
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) setActiveSection(sec.id);
          });
        },
        { rootMargin: '-20% 0px -55% 0px', threshold: 0.05 }
      );
      obs.observe(el);
      observers.push(obs);
    });

    return () => {
      observers.forEach((obs) => obs.disconnect());
    };
  }, [branch, sections]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveSection(sectionId);
    }
    setDockOpen(false);
  };

  useEffect(() => {
    if (!dockOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setDockOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDockOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dockOpen]);

  const activeSectionIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSection)
  );

  // Activity table filtering + pagination
  const filteredActivities = useMemo(() => {
    const list = adminData?.activities || [];
    const q = activitySearch.trim().toLocaleLowerCase('id-ID');
    return list.filter((item) => {
      if (activityTab !== 'all' && item.category !== activityTab) return false;
      if (!q) return true;
      return [item.title, item.description, item.status, item.actor_name, CATEGORY_LABEL_MAP[item.category]]
        .filter(Boolean)
        .some((v) => String(v).toLocaleLowerCase('id-ID').includes(q));
    });
  }, [adminData, activityTab, activitySearch]);

  const totalActivities = filteredActivities.length;
  const activityLastPage = Math.max(1, Math.ceil(totalActivities / activityPageSize));
  const safeActivityPage = Math.min(activityPage, activityLastPage);
  const activityStart = (safeActivityPage - 1) * activityPageSize;
  const paginatedActivities = useMemo(
    () => filteredActivities.slice(activityStart, activityStart + activityPageSize),
    [filteredActivities, activityStart, activityPageSize]
  );
  const actFrom = totalActivities === 0 ? 0 : activityStart + 1;
  const actTo = totalActivities === 0 ? 0 : Math.min(activityStart + activityPageSize, totalActivities);

  useEffect(() => {
    setActivityPage(1);
  }, [activityTab, activitySearch, activityPageSize]);

  // Open Edit Cabang dialog prefilled
  const openEditDialog = () => {
    if (!adminData) return;
    setEditCode(adminData.code || '');
    setEditName(adminData.name || '');
    setEditType(adminData.type || 'Chapter');
    setEditProvince(adminData.province || '');
    setEditCity(adminData.city || '');
    setEditAddress(adminData.address || '');
    setEditMapsUrl(adminData.maps_url || '');
    setEditPhotoUrl(adminData.front_photo_url || '');
    setEditPhone(adminData.phone || '');
    setEditOpsWa(adminData.operational_whatsapp || '');
    setEditOpsEmail(adminData.operational_email || '');
    setEditExpiresAt(toDateInputValue(adminData.expires_at));
    setEditManagerId(adminData.manager_id ? String(adminData.manager_id) : 'none');
    setEditIsActive(isBranchActive(adminData));
    setEditError(null);
    setEditOpen(true);
  };

  const handleSaveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adminData) return;
    setEditError(null);

    const normalizedCode = editCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const trimmedName = editName.trim();
    if (normalizedCode.length < 2) {
      setEditError('Kode cabang minimal 2 karakter.');
      return;
    }
    if (trimmedName.length < 3) {
      setEditError('Nama cabang minimal 3 karakter.');
      return;
    }

    setEditSaving(true);
    try {
      await apiClient.admin.branches.update(adminData.id, {
        code: normalizedCode,
        name: trimmedName,
        type: editType,
        province: editProvince.trim() || null,
        city: editCity.trim() || null,
        address: editAddress.trim() || null,
        maps_url: editMapsUrl.trim() || null,
        front_photo_url: editPhotoUrl.trim() || null,
        phone: editPhone.trim() || null,
        operational_whatsapp: editOpsWa.trim() || null,
        operational_email: editOpsEmail.trim() || null,
        expires_at: editExpiresAt ? new Date(`${editExpiresAt}T23:59:59Z`).toISOString() : null,
        manager_id: editManagerId === 'none' ? null : Number(editManagerId),
        is_active: editIsActive,
        row_status: editIsActive ? 1 : 0,
      });
      alertActions.success('Cabang diperbarui', `Perubahan untuk ${trimmedName} berhasil disimpan.`);
      setEditOpen(false);
      await fetchBranch(true);
    } catch (err) {
      setEditError(getErrorMessage(err, 'Gagal menyimpan perubahan cabang.'));
    } finally {
      setEditSaving(false);
    }
  };

  // Staff assignment / creation
  const openStaffDialog = (slot: BranchStaffSlot) => {
    setStaffSlot(slot);
    setStaffMode('existing');
    setSelectedUserId('none');
    setStaffName('');
    setStaffEmail('');
    setStaffPhone('');
    setStaffError(null);
  };

  const handleSaveStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adminData || !staffSlot) return;
    setStaffError(null);

    if (staffMode === 'existing') {
      if (selectedUserId === 'none') {
        setStaffError('Pilih pengguna yang ingin ditugaskan.');
        return;
      }
    } else {
      if (staffName.trim().length < 3) {
        setStaffError('Nama personel minimal 3 karakter.');
        return;
      }
      if (!staffEmail.trim().includes('@')) {
        setStaffError('Masukkan alamat email yang valid.');
        return;
      }
    }

    setStaffSaving(true);
    try {
      const payload =
        staffMode === 'existing'
          ? {
              role: staffSlot.role,
              user_id: Number(selectedUserId),
              phone: staffPhone.trim() || undefined,
            }
          : {
              role: staffSlot.role,
              name: staffName.trim(),
              email: staffEmail.trim(),
              phone: staffPhone.trim() || null,
            };

      const res = await apiClient.admin.branches.assignStaff(adminData.id, payload);
      setAdminData(res.data as BranchDetail);
      alertActions.success(
        'Personel diperbarui',
        `Posisi ${staffSlot.label} berhasil diperbarui.`
      );
      setStaffSlot(null);
      void loadAllUsers();
    } catch (err) {
      setStaffError(getErrorMessage(err, 'Gagal menugaskan personel.'));
    } finally {
      setStaffSaving(false);
    }
  };

  const handleRemoveStaff = async (role: string, userId: number, memberName: string) => {
    if (!adminData) return;
    const key = `${role}-${userId}`;
    setRemovingKey(key);
    try {
      const res = await apiClient.admin.branches.removeStaff(adminData.id, userId, role);
      setAdminData(res.data as BranchDetail);
      alertActions.success('Personel dilepas', `${memberName} telah dilepas dari posisi cabang.`);
      void loadAllUsers();
    } catch (err) {
      alertActions.error(
        'Gagal melepas personel',
        getErrorMessage(err, 'Tidak dapat melepas personel dari posisi ini.')
      );
    } finally {
      setRemovingKey(null);
    }
  };

  if (!hydrated || (loading && !branch)) {
    return (
      <div className="min-h-screen bg-background px-4 py-20">
        <PageLoader text="Memuat halaman cabang..." />
      </div>
    );
  }

  if (error || !branch) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md border-border bg-card">
          <CardContent className="space-y-4 p-8 text-center">
            <XCircle className="mx-auto size-11 text-destructive" />
            <div>
              <h1 className="text-lg font-bold text-foreground">Cabang Tidak Tersedia</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {error || 'Data cabang yang Anda cari tidak ditemukan.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <Button size="sm" onClick={() => void fetchBranch(true)} className="rounded-lg">
                <RefreshCw className="mr-1.5 size-4" />
                Coba Lagi
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const active = isBranchActive(branch as BranchDetail);
  const photoUrl = getSafeExternalUrl(branch.front_photo_url);
  const mapsUrl = getSafeExternalUrl(branch.maps_url);
  const opsWaUrl = buildWhatsappUrl(branch.operational_whatsapp || branch.phone);
  const expiry = adminData
    ? getExpiryInfo(adminData.expires_at, adminData.days_remaining)
    : null;
  const totalStaffAssigned = adminData
    ? (adminData.staff || []).reduce((acc, s) => acc + s.members.length, 0)
    : 0;

  return (
    <div className="min-h-screen bg-background pb-12 text-foreground md:pb-16">
      {/* Clean Sticky Top Bar (NO "Kembali ke Beranda" button) */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-chart-2/30 bg-chart-2/10 text-chart-2">
              <Building2 className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-foreground sm:text-sm">
                {branch.name}
              </p>
              <p className="truncate font-mono text-[10px] text-muted-foreground">
                #{branch.id} · {branch.code}
                {isAdminView ? ' · Mode Admin' : ' · Informasi Publik'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAdminView && (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={openEditDialog}
                  className="h-8 rounded-lg px-3 text-xs font-semibold"
                >
                  <Edit3 className="size-3.5 sm:mr-1.5" />
                  <span className="hidden sm:inline">Edit Cabang</span>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="hidden h-8 rounded-lg sm:inline-flex"
                >
                  <Link href="/admin">
                    <LayoutDashboard className="mr-1.5 size-3.5" />
                    Panel Admin
                  </Link>
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchBranch(true)}
              disabled={refreshing}
              className="h-8 rounded-lg px-2.5 text-xs"
            >
              <RefreshCw className={cn('size-3.5 sm:mr-1.5', refreshing && 'animate-spin')} />
              <span className="hidden sm:inline">Segarkan</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:space-y-6 sm:px-6 sm:pt-6">
        {/* SECTION 1: PROFIL (Public & Admin) */}
        <section id="branch-profil" className="scroll-mt-20">
          <Card className="overflow-hidden border-chart-2/35 bg-card shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="relative h-56 bg-muted sm:h-72 lg:col-span-5 lg:h-auto lg:min-h-[280px]">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={`Foto tampilan depan ${branch.name}`}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="flex size-full flex-col items-center justify-center gap-2 bg-chart-2/10 text-chart-2">
                    <Building2 className="size-10 opacity-70" />
                    <span className="text-xs font-medium opacity-80">Foto depan belum tersedia</span>
                  </div>
                )}
                <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                  <Badge
                    variant="outline"
                    className={cn(
                      'bg-background/90 font-semibold backdrop-blur-sm',
                      getBranchTypeBadgeClass(branch.type)
                    )}
                  >
                    {branch.type}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn(
                      'bg-background/90 font-semibold backdrop-blur-sm',
                      active
                        ? 'border-chart-3/45 text-chart-3'
                        : 'border-chart-4/45 text-chart-4'
                    )}
                  >
                    {active ? (
                      <CheckCircle2 className="mr-1 size-3" />
                    ) : (
                      <XCircle className="mr-1 size-3" />
                    )}
                    {active ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-7">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-chart-2/30 bg-chart-2/10 px-2 py-0.5 font-mono text-xs font-semibold text-chart-2">
                      ID #{branch.id}
                    </span>
                    <span className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
                      {branch.code}
                    </span>
                    {isAdminView && expiry && (
                      <Badge variant="outline" className={cn('text-xs font-semibold', expiry.toneClass)}>
                        <CalendarClock className="mr-1 size-3" />
                        {expiry.label}
                      </Badge>
                    )}
                  </div>

                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                      {branch.name}
                    </h1>
                    <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-chart-2" />
                      <span>
                        {[branch.city, branch.province].filter(Boolean).join(', ') ||
                          'Lokasi belum dilengkapi'}
                      </span>
                    </p>
                  </div>
                </div>

                <div
                  className={cn(
                    'grid gap-3 border-t border-border/70 pt-4 text-xs',
                    isAdminView ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
                  )}
                >
                  <div>
                    <p className="text-muted-foreground">Tipe Cabang</p>
                    <p className="mt-0.5 font-semibold text-foreground">{branch.type}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Berdiri Sejak</p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {formatDate(branch.created_at)}
                    </p>
                  </div>
                  {isAdminView && adminData && (
                    <div>
                      <p className="text-muted-foreground">Masa Berlaku Sampai</p>
                      <p
                        className={cn(
                          'mt-0.5 font-semibold',
                          expiry?.isExpired
                            ? 'text-destructive'
                            : expiry?.isUrgent
                              ? 'text-chart-4'
                              : 'text-foreground'
                        )}
                      >
                        {formatDate(adminData.expires_at)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Card>
        </section>

        {/* SECTION 2 (ADMIN ONLY): STATISTIK */}
        {isAdminView && adminData && (
          <section id="branch-statistik" className="scroll-mt-20 space-y-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="size-4 text-chart-2" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                Statistik Cabang
              </h2>
              <Badge
                variant="outline"
                className="border-chart-2/35 bg-chart-2/10 text-[10px] font-semibold text-chart-2"
              >
                Khusus Admin
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
              <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
                <div className="flex items-center justify-between gap-2 pb-1.5">
                  <span className="text-xs font-medium text-foreground/75">Jumlah Murid</span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Users className="size-4" />
                  </span>
                </div>
                <p className="text-2xl font-bold tabular-nums text-foreground">
                  {adminData.total_students ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Siswa terdaftar</p>
              </div>

              <div className="rounded-xl border border-chart-2/35 bg-chart-2/10 p-4">
                <div className="flex items-center justify-between gap-2 pb-1.5">
                  <span className="text-xs font-medium text-foreground/75">Mentor Utama</span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
                    <GraduationCap className="size-4" />
                  </span>
                </div>
                <p className="text-2xl font-bold tabular-nums text-chart-2">
                  {adminData.total_mentor_utama ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Pengajar inti</p>
              </div>

              <div className="rounded-xl border border-chart-2/30 bg-chart-2/5 p-4">
                <div className="flex items-center justify-between gap-2 pb-1.5">
                  <span className="text-xs font-medium text-foreground/75">Mentor Harian</span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
                    <UserCheck className="size-4" />
                  </span>
                </div>
                <p className="text-2xl font-bold tabular-nums text-foreground">
                  {adminData.total_mentor_harian ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Pendamping harian</p>
              </div>

              <div className="rounded-xl border border-chart-3/35 bg-chart-3/10 p-4">
                <div className="flex items-center justify-between gap-2 pb-1.5">
                  <span className="text-xs font-medium text-foreground/75">Sisa Saldo Wallet</span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
                    <Wallet className="size-4" />
                  </span>
                </div>
                <p className="truncate text-lg font-bold tabular-nums text-chart-3 sm:text-xl">
                  {formatCurrency(Number(adminData.total_wallet_balance || 0))}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Akumulasi cabang</p>
              </div>

              <div className="col-span-2 rounded-xl border border-chart-4/35 bg-chart-4/10 p-4 sm:col-span-1">
                <div className="flex items-center justify-between gap-2 pb-1.5">
                  <span className="text-xs font-medium text-foreground/75">Sisa Point</span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
                    <Coins className="size-4" />
                  </span>
                </div>
                <p className="truncate text-lg font-bold tabular-nums text-chart-4 sm:text-xl">
                  {formatPoints(Number(adminData.total_points_balance || 0))}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Total point cabang</p>
              </div>
            </div>
          </section>
        )}

        {/* SECTION 3 & 4: LOKASI & KONTAK CABANG (NO PJ card) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section id="branch-lokasi" className="scroll-mt-20">
            <Card className="h-full border-chart-2/25 bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <MapPin className="size-4 text-chart-2" />
                  Alamat &amp; Lokasi Cabang
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-border/70 bg-muted/30 p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Provinsi
                    </p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {branch.province || '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-muted/30 p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Kota / Kabupaten
                    </p>
                    <p className="mt-0.5 font-semibold text-foreground">{branch.city || '—'}</p>
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/30 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Alamat Lengkap
                  </p>
                  <p className="mt-1 leading-relaxed text-foreground">
                    {branch.address || 'Alamat lengkap belum diisi.'}
                  </p>
                </div>
                {mapsUrl ? (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-chart-2/40 bg-chart-2/10 px-3 text-xs font-semibold text-chart-2 transition-colors hover:bg-chart-2 hover:text-white"
                  >
                    <ExternalLink className="size-3.5" />
                    Buka Lokasi di Google Maps
                  </a>
                ) : (
                  <p className="rounded-lg border border-dashed border-border p-2.5 text-center text-[11px] text-muted-foreground">
                    Link Google Maps belum ditambahkan.
                  </p>
                )}
              </CardContent>
            </Card>
          </section>

          <section id="branch-kontak" className="scroll-mt-20">
            <Card className="h-full border-chart-3/25 bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Phone className="size-4 text-chart-3" />
                  Kontak Operasional Cabang
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="size-3.5" />
                    Telepon
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {branch.phone || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <MessageCircle className="size-3.5 text-chart-3" />
                    WhatsApp
                  </span>
                  {opsWaUrl ? (
                    <a
                      href={opsWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold tabular-nums text-chart-3 hover:underline"
                    >
                      {branch.operational_whatsapp || branch.phone}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2.5">
                  <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
                    <Mail className="size-3.5 text-chart-2" />
                    Email
                  </span>
                  {branch.operational_email ? (
                    <a
                      href={`mailto:${branch.operational_email}`}
                      className="truncate font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {branch.operational_email}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>

                {isAdminView && adminData && expiry && (
                  <div className="rounded-lg border border-chart-4/30 bg-chart-4/10 p-3 text-[11px] text-foreground/85">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <CalendarClock className="size-3.5 text-chart-4" />
                        Masa Berlaku Cabang
                      </span>
                      <span
                        className={cn(
                          'font-bold',
                          expiry.isExpired
                            ? 'text-destructive'
                            : expiry.isUrgent
                              ? 'text-chart-4'
                              : 'text-chart-3'
                        )}
                      >
                        {expiry.label}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      Berlaku s.d. <strong className="text-foreground">{formatDate(adminData.expires_at)}</strong>
                      {expiry.isExpired && ' — cabang perlu diperpanjang atau disuspend.'}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </div>

        {/* SECTION 5 (ADMIN ONLY): KELOLA PENGELOLA CABANG (6 ROLES) */}
        {isAdminView && adminData && (
          <section id="branch-pengelola" className="scroll-mt-20">
            <Card className="overflow-hidden border-chart-2/35 bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-chart-2/30 bg-chart-2 px-5 py-3.5 text-white dark:text-slate-950">
                <div className="flex items-center gap-2.5">
                  <UserCog className="size-4" />
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider">Pengelola Cabang</h2>
                    <p className="text-[11px] opacity-85">
                      Atur dan tugaskan personel pada 6 peran struktural cabang
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold tabular-nums dark:bg-slate-950/15">
                  {totalStaffAssigned} personel
                </span>
              </div>
              <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
                {(adminData.staff || []).map((slot) => {
                  const hasMember = slot.members.length > 0;
                  return (
                    <div
                      key={slot.role}
                      className={cn(
                        'flex flex-col justify-between rounded-xl border p-3.5 transition-colors',
                        hasMember
                          ? 'border-chart-2/30 bg-chart-2/5'
                          : 'border-dashed border-border bg-muted/20'
                      )}
                    >
                      <div>
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-foreground">{slot.label}</span>
                          <Badge
                            variant="outline"
                            className={cn(
                              'px-2 py-0 text-[10px] font-semibold',
                              hasMember
                                ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                                : 'border-border bg-background text-muted-foreground'
                            )}
                          >
                            {hasMember ? `${slot.members.length} orang` : 'Kosong'}
                          </Badge>
                        </div>

                        {hasMember ? (
                          <div className="space-y-2">
                            {slot.members.map((member) => {
                              const waUrl = buildWhatsappUrl(member.phone);
                              const key = `${slot.role}-${member.id}`;
                              const isRemoving = removingKey === key;
                              return (
                                <div
                                  key={member.id}
                                  className="space-y-1 rounded-lg border border-border/70 bg-background p-2.5 text-xs"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="font-semibold text-foreground">{member.name}</p>
                                    <button
                                      type="button"
                                      disabled={isRemoving}
                                      onClick={() =>
                                        void handleRemoveStaff(slot.role, member.id, member.name)
                                      }
                                      title={`Lepas ${member.name} dari ${slot.label}`}
                                      aria-label={`Lepas ${member.name} dari ${slot.label}`}
                                      className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                                    >
                                      {isRemoving ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                      ) : (
                                        <UserMinus className="size-3.5" />
                                      )}
                                    </button>
                                  </div>
                                  <a
                                    href={`mailto:${member.email}`}
                                    className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground hover:text-primary hover:underline"
                                  >
                                    <Mail className="size-3 shrink-0 text-chart-2" />
                                    <span className="truncate">{member.email}</span>
                                  </a>
                                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                    <MessageCircle className="size-3 shrink-0 text-chart-3" />
                                    {waUrl ? (
                                      <a
                                        href={waUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="tabular-nums text-chart-3 hover:underline"
                                      >
                                        {member.phone}
                                      </a>
                                    ) : (
                                      <span>Belum ada WA</span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="py-3 text-center text-[11px] text-muted-foreground">
                            Belum ada personel ditugaskan.
                          </p>
                        )}
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openStaffDialog(slot)}
                        className="mt-3 h-8 w-full rounded-lg border-chart-2/35 bg-background text-xs font-semibold text-chart-2 hover:bg-chart-2 hover:text-white"
                      >
                        <Plus className="mr-1.5 size-3.5" />
                        Tugaskan / Tambah
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </section>
        )}

        {/* SECTION 6 (ADMIN ONLY): RIWAYAT DALAM BENTUK TABEL + FILTER TAG + PAGINATION */}
        {isAdminView && adminData && (
          <section id="branch-riwayat" className="scroll-mt-20">
            <Card className="overflow-hidden border-chart-2/35 bg-card">
              <CardHeader className="border-b border-border/70 bg-muted/20 pb-3.5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base font-semibold">
                      <History className="size-4 text-chart-2" />
                      Riwayat Transaksi, Pembayaran &amp; Aktivitas
                    </CardTitle>
                    <CardDescription className="mt-0.5 text-xs">
                      Tabel gabungan pembayaran program, penarikan dana, mutasi wallet/point, dan log cabang.
                    </CardDescription>
                  </div>

                  <div className="relative w-full lg:w-64">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={activitySearch}
                      onChange={(e) => setActivitySearch(e.target.value)}
                      placeholder="Cari transaksi / aktor..."
                      className="h-8 bg-background pl-8 pr-7 text-xs"
                    />
                    {activitySearch && (
                      <button
                        type="button"
                        onClick={() => setActivitySearch('')}
                        aria-label="Hapus pencarian riwayat"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter Tags */}
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {ACTIVITY_TABS.map((tab) => {
                    const count =
                      tab.key === 'all'
                        ? (adminData.activities || []).length
                        : (adminData.activities || []).filter((a) => a.category === tab.key)
                            .length;
                    const activeTab = activityTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActivityTab(tab.key)}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                          activeTab
                            ? 'border-chart-2 bg-chart-2 text-white dark:text-slate-950'
                            : 'border-border bg-background text-muted-foreground hover:border-chart-2/50 hover:text-foreground'
                        )}
                      >
                        {tab.label}
                        <span className="ml-1.5 tabular-nums opacity-80">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </CardHeader>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead className="border-b-2 border-chart-2/40 bg-chart-2 text-[11px] font-bold uppercase tracking-wider text-white dark:text-slate-950">
                    <tr>
                      <th className="px-4 py-3">Waktu</th>
                      <th className="px-4 py-3">Aktivitas &amp; Keterangan</th>
                      <th className="px-3 py-3">Kategori</th>
                      <th className="px-3 py-3">Oleh</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {paginatedActivities.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-10 text-center text-sm text-muted-foreground"
                        >
                          Tidak ada riwayat yang cocok dengan filter saat ini.
                        </td>
                      </tr>
                    ) : (
                      paginatedActivities.map((item, idx) => {
                        const Icon =
                          item.category === 'payment'
                            ? CreditCard
                            : item.category === 'wallet_point'
                              ? item.type === 'point'
                                ? Coins
                                : Wallet
                              : Activity;
                        const badgeClass =
                          STATUS_BADGE_MAP[item.status] ||
                          'border-border bg-muted text-muted-foreground';

                        return (
                          <tr
                            key={item.id}
                            className={cn(
                              'transition-colors hover:bg-chart-2/5',
                              idx % 2 === 1 && 'bg-muted/20'
                            )}
                          >
                            <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">
                              {formatDateTime(item.created_at)}
                            </td>
                            <td className="max-w-[300px] px-4 py-3">
                              <div className="flex items-start gap-2">
                                <Icon className="mt-0.5 size-3.5 shrink-0 text-chart-2" />
                                <div className="min-w-0">
                                  <p className="font-semibold text-foreground">{item.title}</p>
                                  {item.description && (
                                    <p className="line-clamp-2 text-[11px] text-muted-foreground">
                                      {item.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              <Badge
                                variant="outline"
                                className="border-chart-2/30 bg-chart-2/10 px-2 py-0 text-[10px] font-medium text-chart-2"
                              >
                                {CATEGORY_LABEL_MAP[item.category] || item.category}
                              </Badge>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-foreground/85">
                              {item.actor_name || '—'}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              <Badge
                                variant="outline"
                                className={cn('px-2 py-0 text-[10px] uppercase', badgeClass)}
                              >
                                {item.status}
                              </Badge>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              {item.amount !== null && item.unit ? (
                                <span
                                  className={cn(
                                    'inline-flex items-center justify-end gap-1 font-bold tabular-nums',
                                    item.direction === 'in' ? 'text-chart-3' : 'text-chart-4'
                                  )}
                                >
                                  {item.direction === 'in' ? (
                                    <ArrowDownLeft className="size-3.5" />
                                  ) : (
                                    <ArrowUpRight className="size-3.5" />
                                  )}
                                  {item.direction === 'in' ? '+' : '-'}
                                  {item.unit === 'PTS'
                                    ? formatPoints(item.amount)
                                    : formatCurrency(item.amount)}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Solid Pagination Footer */}
              <div className="flex flex-col gap-3 border-t-2 border-chart-2/30 bg-chart-2/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-foreground/80 sm:justify-start">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Per hal.</span>
                    <Select
                      value={String(activityPageSize)}
                      onValueChange={(value) => setActivityPageSize(Number(value))}
                    >
                      <SelectTrigger className="h-8 w-[66px] border-chart-2/35 bg-background text-xs font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ACTIVITY_PAGE_SIZE_OPTIONS.map((size) => (
                          <SelectItem key={size} value={String(size)}>
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <span className="tabular-nums text-muted-foreground">
                    Menampilkan <strong className="text-foreground">{actFrom}–{actTo}</strong> dari{' '}
                    <strong className="text-foreground">{totalActivities}</strong> riwayat
                  </span>
                </div>

                <div className="flex items-center justify-between gap-1.5 sm:justify-end">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={safeActivityPage <= 1}
                      onClick={() => setActivityPage(1)}
                      aria-label="Halaman pertama"
                      className="size-8 rounded-lg border-chart-2/30 bg-background hover:bg-chart-2 hover:text-white disabled:opacity-40"
                    >
                      <ChevronsLeft className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={safeActivityPage <= 1}
                      onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                      aria-label="Halaman sebelumnya"
                      className="size-8 rounded-lg border-chart-2/30 bg-background hover:bg-chart-2 hover:text-white disabled:opacity-40"
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                  </div>
                  <span className="min-w-[80px] rounded-lg border border-chart-2/35 bg-background px-2.5 py-1.5 text-center text-xs font-semibold tabular-nums">
                    {safeActivityPage} / {activityLastPage}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={safeActivityPage >= activityLastPage}
                      onClick={() => setActivityPage((p) => Math.min(activityLastPage, p + 1))}
                      aria-label="Halaman berikutnya"
                      className="size-8 rounded-lg border-chart-2/30 bg-background hover:bg-chart-2 hover:text-white disabled:opacity-40"
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={safeActivityPage >= activityLastPage}
                      onClick={() => setActivityPage(activityLastPage)}
                      aria-label="Halaman terakhir"
                      className="size-8 rounded-lg border-chart-2/30 bg-background hover:bg-chart-2 hover:text-white disabled:opacity-40"
                    >
                      <ChevronsRight className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          </section>
        )}
      </main>

      {/* Mobile backdrop when hamburger floating menu is open */}
      <AnimatePresence>
        {dockOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] md:hidden"
            aria-hidden="true"
            onClick={() => setDockOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Right-Bottom Collapsible Hamburger Floating Menu (spaced above BottomNavigation on mobile) */}
      <aside
        ref={dockRef}
        aria-label="Navigasi halaman cabang"
        className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] right-3 z-40 md:bottom-6 md:right-6"
      >
        <AnimatePresence>
          {dockOpen && (
            <motion.div
              key="branch-hamburger-panel"
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-full right-0 mb-3 flex max-h-[60dvh] w-[calc(100vw-24px)] max-w-[300px] flex-col overflow-hidden rounded-2xl border border-border bg-card/98 shadow-2xl backdrop-blur-md"
            >
              {/* Panel Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-chart-2/15 text-chart-2">
                    <Menu className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold leading-tight text-foreground">
                      Navigasi Cabang
                    </h3>
                    <p className="truncate text-[11px] leading-tight text-muted-foreground tabular-nums">
                      {isAdminView ? 'Mode Admin' : 'Informasi Publik'} · {sections.length} bagian
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  aria-label="Tutup menu navigasi"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Section Anchor Buttons */}
              <div className="space-y-1.5 overflow-y-auto p-3">
                {sections.map((sec, idx) => {
                  const Icon = sec.icon;
                  const isActive = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => scrollToSection(sec.id)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors',
                        isActive
                          ? 'border-chart-2/40 bg-chart-2/10 text-foreground'
                          : 'border-border/60 bg-background/60 text-foreground hover:bg-muted/70'
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-7 shrink-0 items-center justify-center rounded-lg',
                          isActive
                            ? 'bg-chart-2 text-white dark:text-slate-950'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <span
                        className={cn(
                          'min-w-0 flex-1 truncate text-xs',
                          isActive ? 'font-semibold text-foreground' : 'font-medium text-foreground/90'
                        )}
                      >
                        {idx + 1}. {sec.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Admin Actions Footer */}
              {isAdminView && (
                <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-muted/20 p-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDockOpen(false);
                      openEditDialog();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                  >
                    <Edit3 className="size-3.5" />
                    Edit Cabang
                  </button>
                  <Link
                    href="/admin"
                    onClick={() => setDockOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <LayoutDashboard className="size-3.5" />
                    Panel Admin
                  </Link>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hamburger Trigger Button */}
        <div className="flex flex-col items-stretch gap-1 rounded-2xl border border-border/90 bg-card/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-expanded={dockOpen}
            aria-label={dockOpen ? 'Tutup menu navigasi cabang' : 'Buka menu navigasi cabang'}
            title={dockOpen ? 'Tutup menu navigasi' : 'Menu navigasi cabang'}
            className={cn(
              'relative flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              dockOpen
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground hover:bg-muted'
            )}
          >
            {dockOpen ? (
              <X className="size-4 shrink-0" />
            ) : (
              <Menu className="size-4 shrink-0" />
            )}
            <span className="text-[11px] font-semibold tabular-nums">
              {dockOpen ? 'Tutup' : `${activeSectionIndex + 1}/${sections.length}`}
            </span>
          </button>
        </div>
      </aside>

      {/* Admin Edit Cabang Dialog (with Folder Photo Upload & NO PJ block) */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="flex max-h-[85dvh] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl sm:rounded-xl">
          <DialogHeader className="shrink-0 border-b border-border/70 px-5 pb-3.5 pt-5 pr-12 text-left">
            <DialogTitle>Edit Data Cabang</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Perbarui profil, foto tampilan depan, alamat, kontak operasional, dan masa berlaku cabang.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {editError && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {editError}
                </div>
              )}

              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-chart-2">
                  Identitas &amp; Tipe Cabang
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-edit-code">Kode Cabang *</Label>
                    <Input
                      id="detail-edit-code"
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                      className="font-mono uppercase"
                      required
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="detail-edit-name">Nama Cabang *</Label>
                    <Input
                      id="detail-edit-name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-edit-type">Tipe Cabang</Label>
                    <Select value={editType} onValueChange={(v) => setEditType(v as BranchType)}>
                      <SelectTrigger id="detail-edit-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {BRANCH_TYPE_OPTIONS.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="detail-edit-manager">Manajer Cabang</Label>
                    <Select value={editManagerId} onValueChange={setEditManagerId}>
                      <SelectTrigger id="detail-edit-manager">
                        <SelectValue placeholder="Pilih manajer" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Belum ditentukan</SelectItem>
                        {allUsers.map((u) => (
                          <SelectItem key={u.id} value={String(u.id)}>
                            {u.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-border/70 pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-chart-2">
                  Lokasi &amp; Foto Cabang
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-edit-province">Provinsi</Label>
                    <Input
                      id="detail-edit-province"
                      value={editProvince}
                      onChange={(e) => setEditProvince(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-edit-city">Kota / Kabupaten</Label>
                    <Input
                      id="detail-edit-city"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="detail-edit-address">Alamat Lengkap</Label>
                  <Textarea
                    id="detail-edit-address"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="detail-edit-maps">Link Google Maps</Label>
                  <Input
                    id="detail-edit-maps"
                    value={editMapsUrl}
                    onChange={(e) => setEditMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/?q=..."
                  />
                </div>
                <BranchPhotoField
                  id="detail-edit-photo"
                  value={editPhotoUrl}
                  onChange={setEditPhotoUrl}
                />
              </div>

              <div className="space-y-3 border-t border-border/70 pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-chart-2">
                  Kontak &amp; Masa Berlaku
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-edit-phone">Telepon Kantor</Label>
                    <Input
                      id="detail-edit-phone"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-edit-wa">WhatsApp Operasional</Label>
                    <Input
                      id="detail-edit-wa"
                      value={editOpsWa}
                      onChange={(e) => setEditOpsWa(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-edit-email">Email Operasional</Label>
                    <Input
                      id="detail-edit-email"
                      type="email"
                      value={editOpsEmail}
                      onChange={(e) => setEditOpsEmail(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-edit-expires">Masa Berlaku Sampai</Label>
                    <Input
                      id="detail-edit-expires"
                      type="date"
                      value={editExpiresAt}
                      onChange={(e) => setEditExpiresAt(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">Status Cabang</p>
                      <p className="text-[11px] text-muted-foreground">
                        {editIsActive ? 'Aktif & tampil publik' : 'Nonaktif / disuspend'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={editIsActive ? 'default' : 'outline'}
                      onClick={() => setEditIsActive((p) => !p)}
                      className={cn(
                        'h-8 shrink-0 text-xs font-semibold',
                        editIsActive && 'bg-chart-3 text-white hover:bg-chart-3/90'
                      )}
                    >
                      {editIsActive ? 'Aktif' : 'Nonaktif'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="shrink-0 gap-2 border-t border-border/70 bg-muted/30 px-5 py-3.5 sm:gap-0">
              <Button
                type="button"
                variant="ghost"
                disabled={editSaving}
                onClick={() => setEditOpen(false)}
                className="w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button type="submit" disabled={editSaving} className="w-full sm:w-auto">
                {editSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Admin Manage Staff / Personnel Dialog */}
      <Dialog open={Boolean(staffSlot)} onOpenChange={(open) => !open && setStaffSlot(null)}>
        <DialogContent className="flex max-h-[85dvh] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-md sm:rounded-xl">
          {staffSlot && (
            <>
              <DialogHeader className="shrink-0 border-b border-border/70 px-5 pb-3.5 pt-5 pr-12 text-left">
                <DialogTitle>Kelola {staffSlot.label}</DialogTitle>
                <DialogDescription className="text-xs">
                  Tugaskan pengguna yang sudah ada atau daftarkan personel baru ke posisi ini.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSaveStaff} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/40 p-1">
                    <button
                      type="button"
                      onClick={() => setStaffMode('existing')}
                      className={cn(
                        'rounded-lg py-1.5 text-xs font-semibold transition-colors',
                        staffMode === 'existing'
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      Pilih Pengguna
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffMode('new')}
                      className={cn(
                        'rounded-lg py-1.5 text-xs font-semibold transition-colors',
                        staffMode === 'new'
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      Personel Baru
                    </button>
                  </div>

                  {staffError && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {staffError}
                    </div>
                  )}

                  {staffMode === 'existing' ? (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="staff-user-select">Pilih Pengguna *</Label>
                        <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                          <SelectTrigger id="staff-user-select">
                            <SelectValue placeholder="Pilih dari daftar pengguna..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">— Pilih pengguna —</SelectItem>
                            {allUsers.map((u) => (
                              <SelectItem key={u.id} value={String(u.id)}>
                                {u.name} ({u.email})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="staff-existing-phone">Perbarui WhatsApp (Opsional)</Label>
                        <Input
                          id="staff-existing-phone"
                          value={staffPhone}
                          onChange={(e) => setStaffPhone(e.target.value)}
                          placeholder="081234567890"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="staff-new-name">Nama Lengkap *</Label>
                        <Input
                          id="staff-new-name"
                          value={staffName}
                          onChange={(e) => setStaffName(e.target.value)}
                          placeholder="Contoh: Budi Santoso"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="staff-new-email">Email *</Label>
                        <Input
                          id="staff-new-email"
                          type="email"
                          value={staffEmail}
                          onChange={(e) => setStaffEmail(e.target.value)}
                          placeholder="nama@arkanin.my.id"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="staff-new-phone">Nomor WhatsApp</Label>
                        <Input
                          id="staff-new-phone"
                          value={staffPhone}
                          onChange={(e) => setStaffPhone(e.target.value)}
                          placeholder="081234567890"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <DialogFooter className="shrink-0 gap-2 border-t border-border/70 bg-muted/30 px-5 py-3.5 sm:gap-0">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={staffSaving}
                    onClick={() => setStaffSlot(null)}
                    className="w-full sm:w-auto"
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={staffSaving} className="w-full sm:w-auto">
                    {staffSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
                    Simpan Personel
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
