'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Coins,
  Edit3,
  ExternalLink,
  Eye,
  GraduationCap,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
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
import { type ViewMode } from '@/components/ui/view-toggle';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { cn } from '@/lib/utils';
import BranchPhotoField from '@/components/branch/BranchPhotoField';
import {
  BRANCH_TYPE_OPTIONS,
  buildWhatsappUrl,
  formatCurrency,
  formatDate,
  formatPoints,
  getBranchTypeBadgeClass,
  getExpiryInfo,
  getSafeExternalUrl,
  isBranchActive,
  toDateInputValue,
  type BranchItem,
  type BranchType,
  type ManagerOption,
} from './types';

type StatusFilter = 'all' | 'active' | 'inactive';
type TypeFilter = 'all' | BranchType;
type SortOption =
  | 'id_asc'
  | 'name_asc'
  | 'name_desc'
  | 'code_asc'
  | 'students_desc'
  | 'wallet_desc'
  | 'points_desc'
  | 'expires_asc'
  | 'newest';

const DEFAULT_PAGE_SIZE = 5;
const PAGE_SIZE_OPTIONS = [5, 10, 20];

const SORT_LABELS: Record<SortOption, string> = {
  id_asc: 'Urutan Bawaan',
  name_asc: 'Nama A–Z',
  name_desc: 'Nama Z–A',
  code_asc: 'Kode Cabang A–Z',
  students_desc: 'Murid Terbanyak',
  wallet_desc: 'Saldo Wallet Tertinggi',
  points_desc: 'Sisa Point Tertinggi',
  expires_asc: 'Masa Berlaku Terdekat',
  newest: 'Terbaru Ditambahkan',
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

export default function BranchesView() {
  const router = useRouter();
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Collapsible KPI stats
  const [statsOpen, setStatsOpen] = useState(true);

  // Filters, pagination & floating control panels
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('id_asc');
  const [view, setView] = useState<ViewMode>('list');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [activeFloatingPanel, setActiveFloatingPanel] = useState<'none' | 'search' | 'filter'>('none');
  const floatingRef = useRef<HTMLDivElement>(null);
  const floatingSearchRef = useRef<HTMLInputElement>(null);

  // Form modal (Create / Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BranchItem | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [branchType, setBranchType] = useState<BranchType>('Chapter');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');
  const [frontPhotoUrl, setFrontPhotoUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [operationalWhatsapp, setOperationalWhatsapp] = useState('');
  const [operationalEmail, setOperationalEmail] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [managerId, setManagerId] = useState<string>('none');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Quick Detail & Stats Modal (opened when clicking the branch card)
  const [quickDetailBranch, setQuickDetailBranch] = useState<BranchItem | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<BranchItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Status toggle pending ID
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const loadBranches = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await apiClient.admin.branches.list();
      setBranches(Array.isArray(response.data) ? (response.data as BranchItem[]) : []);
    } catch (error) {
      alertActions.error(
        'Gagal memuat cabang',
        getErrorMessage(error, 'Daftar cabang tidak tersedia.')
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadManagers = useCallback(async () => {
    try {
      const response = await apiClient.admin.users.list({ per_page: 50 });
      const users = unwrapUsers(response.data);
      const candidates = users.filter((u) => {
        const roles = u.roles || [];
        return (
          roles.length === 0 ||
          roles.some((r) =>
            ['superadmin', 'direktur', 'manajer_cabang', 'admin_operasional', 'admin'].includes(r)
          )
        );
      });
      setManagers(candidates.length > 0 ? candidates : users);
    } catch {
      setManagers([]);
    }
  }, []);

  useEffect(() => {
    void loadBranches();
    void loadManagers();
  }, [loadBranches, loadManagers]);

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

  const stats = useMemo(() => {
    const activeCount = branches.filter(isBranchActive).length;
    const totalStudents = branches.reduce((sum, b) => sum + Number(b.total_students || 0), 0);
    const totalMentorUtama = branches.reduce((sum, b) => sum + Number(b.total_mentor_utama || 0), 0);
    const totalMentorHarian = branches.reduce((sum, b) => sum + Number(b.total_mentor_harian || 0), 0);
    const totalWallet = branches.reduce((sum, b) => sum + Number(b.total_wallet_balance || 0), 0);
    const totalPoints = branches.reduce((sum, b) => sum + Number(b.total_points_balance || 0), 0);
    return {
      total: branches.length,
      active: activeCount,
      inactive: branches.length - activeCount,
      students: totalStudents,
      mentorUtama: totalMentorUtama,
      mentorHarian: totalMentorHarian,
      wallet: totalWallet,
      points: totalPoints,
    };
  }, [branches]);

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('id-ID');
    const filtered = branches.filter((branch) => {
      const active = isBranchActive(branch);
      if (statusFilter === 'active' && !active) return false;
      if (statusFilter === 'inactive' && active) return false;
      if (typeFilter !== 'all' && branch.type !== typeFilter) return false;
      if (!q) return true;
      return [
        branch.name,
        branch.code,
        branch.type,
        branch.province,
        branch.city,
        branch.address,
        branch.phone,
        branch.operational_whatsapp,
        branch.operational_email,
        branch.manager_name,
        branch.manager_email,
        branch.manager_phone,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLocaleLowerCase('id-ID').includes(q));
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.name.localeCompare(b.name, 'id-ID');
        case 'name_desc':
          return b.name.localeCompare(a.name, 'id-ID');
        case 'code_asc':
          return a.code.localeCompare(b.code, 'id-ID');
        case 'students_desc':
          return Number(b.total_students || 0) - Number(a.total_students || 0);
        case 'wallet_desc':
          return Number(b.total_wallet_balance || 0) - Number(a.total_wallet_balance || 0);
        case 'points_desc':
          return Number(b.total_points_balance || 0) - Number(a.total_points_balance || 0);
        case 'expires_asc':
          return Number(a.days_remaining ?? 99999) - Number(b.days_remaining ?? 99999);
        case 'newest':
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        default:
          return a.id - b.id;
      }
    });
  }, [branches, search, statusFilter, typeFilter, sortBy]);

  const filterBadgeCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'id_asc' ? 1 : 0);
  const activeFilterCount = (search.trim() ? 1 : 0) + filterBadgeCount;
  const hasFilters = activeFilterCount > 0;

  // Pagination (default 5 branches per page)
  const totalFiltered = filteredBranches.length;
  const lastPage = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(currentPage, lastPage);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedBranches = useMemo(
    () => filteredBranches.slice(startIndex, startIndex + pageSize),
    [filteredBranches, startIndex, pageSize]
  );
  const rangeFrom = totalFiltered === 0 ? 0 : startIndex + 1;
  const rangeTo = totalFiltered === 0 ? 0 : Math.min(startIndex + pageSize, totalFiltered);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, typeFilter, sortBy, pageSize]);

  useEffect(() => {
    if (currentPage > lastPage) setCurrentPage(lastPage);
  }, [currentPage, lastPage]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setTypeFilter('all');
    setSortBy('id_asc');
    setCurrentPage(1);
  };

  const openCreateDialog = () => {
    setEditing(null);
    setCode('');
    setName('');
    setBranchType('Chapter');
    setProvince('');
    setCity('');
    setAddress('');
    setMapsUrl('');
    setFrontPhotoUrl('/images/branch-modern.jpg');
    setPhone('');
    setOperationalWhatsapp('');
    setOperationalEmail('');
    setExpiresAt('');
    setManagerId('none');
    setIsActive(true);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditDialog = (branch: BranchItem) => {
    setEditing(branch);
    setCode(branch.code || '');
    setName(branch.name || '');
    setBranchType(branch.type || 'Chapter');
    setProvince(branch.province || '');
    setCity(branch.city || '');
    setAddress(branch.address || '');
    setMapsUrl(branch.maps_url || '');
    setFrontPhotoUrl(branch.front_photo_url || '');
    setPhone(branch.phone || '');
    setOperationalWhatsapp(branch.operational_whatsapp || '');
    setOperationalEmail(branch.operational_email || '');
    setExpiresAt(toDateInputValue(branch.expires_at));
    setManagerId(branch.manager_id ? String(branch.manager_id) : 'none');
    setIsActive(isBranchActive(branch));
    setFormError(null);
    setFormOpen(true);
  };

  const openFullDetailPage = (branchId: number) => {
    setQuickDetailBranch(null);
    setActiveFloatingPanel('none');
    router.push(`/branch/${branchId}`);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const normalizedCode = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const trimmedName = name.trim();

    if (normalizedCode.length < 2) {
      setFormError('Kode cabang minimal 2 karakter (huruf kapital, angka, atau tanda hubung).');
      return;
    }
    if (trimmedName.length < 3) {
      setFormError('Nama cabang minimal 3 karakter.');
      return;
    }

    const payload = {
      code: normalizedCode,
      name: trimmedName,
      type: branchType,
      province: province.trim() || null,
      city: city.trim() || null,
      address: address.trim() || null,
      maps_url: mapsUrl.trim() || null,
      front_photo_url: frontPhotoUrl.trim() || null,
      phone: phone.trim() || null,
      operational_whatsapp: operationalWhatsapp.trim() || null,
      operational_email: operationalEmail.trim() || null,
      expires_at: expiresAt ? new Date(`${expiresAt}T23:59:59Z`).toISOString() : null,
      manager_id: managerId === 'none' ? null : Number(managerId),
      is_active: isActive,
      row_status: (isActive ? 1 : 0) as 0 | 1,
    };

    setSaving(true);
    try {
      if (editing) {
        await apiClient.admin.branches.update(editing.id, payload);
        alertActions.success('Cabang diperbarui', `Data ${trimmedName} berhasil disimpan.`);
      } else {
        await apiClient.admin.branches.create(payload);
        alertActions.success('Cabang ditambahkan', `${trimmedName} (${normalizedCode}) siap beroperasi.`);
      }
      setFormOpen(false);
      await loadBranches(true);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Periksa kembali data cabang yang diisi.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (branch: BranchItem) => {
    const nextActive = !isBranchActive(branch);
    setTogglingId(branch.id);
    try {
      await apiClient.admin.branches.update(branch.id, {
        is_active: nextActive,
        row_status: nextActive ? 1 : 0,
      });
      alertActions.success(
        nextActive ? 'Cabang diaktifkan' : 'Cabang dinonaktifkan',
        `${branch.name} kini berstatus ${nextActive ? 'Aktif' : 'Nonaktif'}.`
      );
      await loadBranches(true);
      if (quickDetailBranch?.id === branch.id) {
        setQuickDetailBranch((prev) =>
          prev ? { ...prev, is_active: nextActive, row_status: nextActive ? 1 : 0 } : null
        );
      }
    } catch (error) {
      alertActions.error(
        'Gagal mengubah status',
        getErrorMessage(error, 'Status cabang tidak dapat diperbarui.')
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.admin.branches.remove(deleteTarget.id);
      alertActions.success('Cabang dihapus', `${deleteTarget.name} telah diarsipkan dari daftar aktif.`);
      if (quickDetailBranch?.id === deleteTarget.id) setQuickDetailBranch(null);
      setDeleteTarget(null);
      await loadBranches(true);
    } catch (error) {
      alertActions.error(
        'Gagal menghapus cabang',
        getErrorMessage(error, 'Cabang tidak dapat dihapus.')
      );
    } finally {
      setDeleting(false);
    }
  };

  const renderSharedDialogs = () => (
    <>
      {/* Create / Edit Dialog (mobile-safe margins & internal scroll) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="flex max-h-[85dvh] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl sm:rounded-xl">
          <DialogHeader className="shrink-0 border-b border-border/70 px-5 pb-3.5 pt-5 pr-12 text-left">
            <DialogTitle>{editing ? 'Edit Data Cabang' : 'Tambah Cabang Baru'}</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              {editing
                ? `Perbarui identitas, lokasi, kontak operasional, dan masa berlaku cabang ${editing.name}.`
                : 'Lengkapi identitas cabang, alamat terpisah, foto depan, kontak operasional, dan masa berlaku.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {formError && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {formError}
                </div>
              )}

              {/* Section 1: Identity */}
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-chart-2">
                  Identitas &amp; Tipe Cabang
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-code">Kode Cabang *</Label>
                    <Input
                      id="branch-code"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="JKT-SEL"
                      maxLength={16}
                      className="font-mono uppercase"
                      required
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="branch-name">Nama Cabang *</Label>
                    <Input
                      id="branch-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Cabang Semarang Simpang Lima"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-type">Tipe Cabang</Label>
                    <Select value={branchType} onValueChange={(v) => setBranchType(v as BranchType)}>
                      <SelectTrigger id="branch-type">
                        <SelectValue placeholder="Pilih tipe" />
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
                    <Label htmlFor="branch-manager">Manajer Cabang</Label>
                    <Select value={managerId} onValueChange={setManagerId}>
                      <SelectTrigger id="branch-manager">
                        <SelectValue placeholder="Pilih manajer" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Belum ditentukan</SelectItem>
                        {managers.map((m) => (
                          <SelectItem key={m.id} value={String(m.id)}>
                            {m.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Section 2: Location & Photo */}
              <div className="space-y-3 border-t border-border/70 pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-chart-2">
                  Lokasi &amp; Foto Cabang
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-province">Provinsi</Label>
                    <Input
                      id="branch-province"
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      placeholder="DKI Jakarta"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-city">Kota / Kabupaten</Label>
                    <Input
                      id="branch-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Jakarta Selatan"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="branch-address">Alamat Lengkap</Label>
                  <Textarea
                    id="branch-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jl. Kemang Raya No. 45, Kel. Bangka, Kec. Mampang Prapatan..."
                    rows={2}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="branch-maps-url">Link Google Maps</Label>
                  <Input
                    id="branch-maps-url"
                    value={mapsUrl}
                    onChange={(e) => setMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/?q=..."
                  />
                </div>

                <BranchPhotoField
                  id="branch-photo-url"
                  value={frontPhotoUrl}
                  onChange={setFrontPhotoUrl}
                />
              </div>

              {/* Section 3: Operational Contact */}
              <div className="space-y-3 border-t border-border/70 pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-chart-2">
                  Kontak Operasional Cabang
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-phone">Telepon Kantor</Label>
                    <Input
                      id="branch-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="021-7192831"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-ops-wa">WhatsApp Operasional</Label>
                    <Input
                      id="branch-ops-wa"
                      value={operationalWhatsapp}
                      onChange={(e) => setOperationalWhatsapp(e.target.value)}
                      placeholder="08111001001"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-ops-email">Email Operasional</Label>
                    <Input
                      id="branch-ops-email"
                      type="email"
                      value={operationalEmail}
                      onChange={(e) => setOperationalEmail(e.target.value)}
                      placeholder="ops.cabang@arkanin.my.id"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Expiry & Operational Status */}
              <div className="space-y-3 border-t border-border/70 pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-chart-2">
                  Masa Berlaku &amp; Status Operasional
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-expires-at">Masa Berlaku Cabang Sampai</Label>
                    <Input
                      id="branch-expires-at"
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">Status Operasional</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {isActive ? 'Aktif & tampil publik' : 'Nonaktif / disuspend'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={isActive ? 'default' : 'outline'}
                      onClick={() => setIsActive((prev) => !prev)}
                      className={cn(
                        'h-8 shrink-0 text-xs font-semibold',
                        isActive && 'bg-chart-3 text-white hover:bg-chart-3/90'
                      )}
                    >
                      {isActive ? 'Aktif' : 'Nonaktif'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="shrink-0 gap-2 border-t border-border/70 bg-muted/30 px-5 py-3.5 sm:gap-0">
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                onClick={() => setFormOpen(false)}
                className="w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editing ? 'Simpan Perubahan' : 'Tambah Cabang'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="flex max-h-[85dvh] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-md sm:rounded-xl">
          {deleteTarget && (
            <>
              <DialogHeader className="shrink-0 border-b border-border/70 px-5 pb-3.5 pt-5 pr-12 text-left">
                <DialogTitle>Hapus Cabang?</DialogTitle>
                <DialogDescription className="text-xs sm:text-sm">
                  Cabang <strong>{deleteTarget.name}</strong> ({deleteTarget.code}) akan diarsipkan
                  (soft delete) dari daftar aktif dan pendaftaran publik.
                </DialogDescription>
              </DialogHeader>

              {Number(deleteTarget.total_users || 0) > 0 && (
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                  <div className="rounded-xl border border-chart-4/40 bg-chart-4/10 p-3.5 text-xs leading-relaxed text-foreground">
                    Cabang ini terhubung dengan{' '}
                    <strong>{deleteTarget.total_users ?? 0} pengguna</strong>. Data historis
                    tetap tersimpan aman (soft delete <code>row_status = -1</code>).
                  </div>
                </div>
              )}

              <DialogFooter className="shrink-0 gap-2 border-t border-border/70 bg-muted/30 px-5 py-3.5 sm:gap-0">
                <Button
                  variant="ghost"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="w-full sm:w-auto"
                >
                  Batal
                </Button>
                <Button
                  variant="destructive"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="w-full sm:w-auto"
                >
                  {deleting && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Ya, Hapus Cabang
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );

  if (loading && branches.length === 0) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat daftar cabang Arkanin..." />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5 pb-28 sm:space-y-6"
    >
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Personal · Multi-Cabang
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Branch
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Kelola cabang Core, Chapter, dan Partnership beserta pengelola, murid, mentor, saldo wallet, dan sisa point.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadBranches(true)}
            disabled={refreshing}
            className="h-10 flex-1 rounded-lg sm:flex-none"
          >
            <RefreshCw className={cn('mr-1.5 size-4', refreshing && 'animate-spin')} />
            Segarkan
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={openCreateDialog}
            className="h-10 flex-1 rounded-lg px-4 font-semibold sm:flex-none"
          >
            <Plus className="mr-1.5 size-4" />
            Tambah Cabang
          </Button>
        </div>
      </header>

      {/* Collapsible KPI Summary Strip */}
      <Card className="overflow-hidden border-border bg-card">
        <button
          type="button"
          onClick={() => setStatsOpen((prev) => !prev)}
          aria-expanded={statsOpen}
          aria-controls="branch-kpi-content"
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40 sm:px-5"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/70 text-foreground">
              <Building2 className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Ringkasan Statistik Cabang</p>
              <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                {stats.total} cabang ({stats.active} aktif) · {stats.students} murid · {formatCurrency(stats.wallet)} · {formatPoints(stats.points)}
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
          id="branch-kpi-content"
          aria-hidden={!statsOpen}
          className={cn(
            'grid transition-[grid-template-rows] duration-200 ease-out',
            statsOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <section className="grid grid-cols-2 gap-3 border-t border-border/70 p-3.5 sm:grid-cols-3 sm:gap-3.5 sm:p-4 lg:grid-cols-5 lg:gap-4">
              <div className="rounded-xl border border-chart-2/35 bg-chart-2/10 p-3.5">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <span className="text-[11px] font-medium text-foreground/75">Total Cabang</span>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
                    <Building2 className="size-4" />
                  </span>
                </div>
                <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">
                  {stats.total}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {stats.active} aktif · {stats.inactive} nonaktif
                </p>
              </div>

              <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <span className="text-[11px] font-medium text-foreground/75">Total Murid</span>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Users className="size-4" />
                  </span>
                </div>
                <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">
                  {stats.students.toLocaleString('id-ID')}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Tersebar di semua cabang</p>
              </div>

              <div className="rounded-xl border border-chart-2/30 bg-chart-2/5 p-3.5">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <span className="text-[11px] font-medium text-foreground/75">Mentor</span>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
                    <GraduationCap className="size-4" />
                  </span>
                </div>
                <p className="text-xl font-bold tabular-nums text-chart-2 sm:text-2xl">
                  {stats.mentorUtama + stats.mentorHarian}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  {stats.mentorUtama} utama · {stats.mentorHarian} harian
                </p>
              </div>

              <div className="rounded-xl border border-chart-3/35 bg-chart-3/10 p-3.5">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <span className="text-[11px] font-medium text-foreground/75">Saldo Wallet</span>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
                    <Wallet className="size-4" />
                  </span>
                </div>
                <p className="truncate text-lg font-bold tabular-nums text-chart-3 sm:text-xl">
                  {formatCurrency(stats.wallet)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Sisa wallet gabungan</p>
              </div>

              <div className="col-span-2 rounded-xl border border-chart-4/35 bg-chart-4/10 p-3.5 sm:col-span-1">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <span className="text-[11px] font-medium text-foreground/75">Sisa Point</span>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
                    <Coins className="size-4" />
                  </span>
                </div>
                <p className="truncate text-lg font-bold tabular-nums text-chart-4 sm:text-xl">
                  {formatPoints(stats.points)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Total point cabang</p>
              </div>
            </section>
          </div>
        </div>
      </Card>

      {/* Active Filter Summary Strip */}
      {hasFilters && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs">
          <span className="font-medium text-muted-foreground">Filter aktif:</span>
          {search.trim() && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal">
              Cari: &ldquo;{search.trim()}&rdquo;
              <button
                type="button"
                aria-label="Hapus kata kunci pencarian"
                onClick={() => setSearch('')}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          {typeFilter !== 'all' && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal">
              Tipe: {typeFilter}
              <button
                type="button"
                aria-label="Reset filter tipe"
                onClick={() => setTypeFilter('all')}
                className="rounded-full p-0.5 hover:bg-background/80"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}
          {statusFilter !== 'all' && (
            <Badge variant="secondary" className="gap-1.5 pr-1 font-normal">
              Status: {statusFilter === 'active' ? 'Aktif' : 'Nonaktif'}
              <button
                type="button"
                aria-label="Reset filter status"
                onClick={() => setStatusFilter('all')}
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
                onClick={() => setSortBy('id_asc')}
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
            onClick={resetFilters}
            className="ml-auto h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="mr-1 size-3" />
            Reset Semua
          </Button>
        </div>
      )}

      {/* Branch List / Grid with unified Color Palette Header & Solid Pagination Footer */}
      {filteredBranches.length === 0 ? (
        <Card className="border-border bg-card">
          <CardContent className="grid min-h-60 place-items-center p-8 text-center">
            <div className="space-y-3">
              <Building2 className="mx-auto size-9 text-muted-foreground/70" />
              <div>
                <p className="font-semibold text-foreground">
                  {hasFilters ? 'Tidak ada cabang yang cocok' : 'Belum ada data cabang'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {hasFilters
                    ? 'Ubah kata kunci pencarian atau reset filter di panel kanan bawah.'
                    : 'Tambahkan cabang pertama untuk mulai mengelola operasional multi-cabang.'}
                </p>
              </div>
              {hasFilters ? (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset Filter
                </Button>
              ) : (
                <Button size="sm" onClick={openCreateDialog}>
                  <Plus className="mr-1.5 size-4" /> Tambah Cabang
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden border-chart-2/35 bg-card shadow-sm">
          {/* Unified Color Palette Header Strip */}
          <div
            className={cn(
              'flex items-center justify-between gap-3 border-b border-chart-2/30 bg-chart-2 px-4 py-3 text-white dark:text-slate-950 sm:px-5',
              view === 'list' && 'xl:hidden'
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/15 dark:bg-slate-950/15">
                {view === 'grid' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold uppercase tracking-wider sm:text-[13px]">
                  {view === 'grid' ? 'Grid Cabang' : 'Daftar Cabang'}
                </p>
                <p className="truncate text-[11px] opacity-85 tabular-nums">
                  {rangeFrom}–{rangeTo} dari {totalFiltered} cabang
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide dark:bg-slate-950/15">
              {view === 'grid' ? 'Grid' : 'List'}
            </span>
          </div>

          {view === 'grid' ? (
            /* GRID VIEW: 2-col compact tiles on mobile, full detailed cards on md/xl */
            <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:gap-4 sm:p-5 xl:grid-cols-3">
              {paginatedBranches.map((branch) => {
                const active = isBranchActive(branch);
                const expiry = getExpiryInfo(branch.expires_at, branch.days_remaining);
                const managerWaUrl = buildWhatsappUrl(branch.manager_phone);
                return (
                  <div
                    key={branch.id}
                    className={cn(
                      'flex flex-col overflow-hidden rounded-xl border bg-card shadow-xs transition-all hover:shadow-md',
                      active
                        ? 'border-chart-3/35 hover:border-chart-3/65'
                        : 'border-chart-4/35 hover:border-chart-4/65'
                    )}
                  >
                    {/* Clickable Card Header → Quick Detail & Stats Modal */}
                    <button
                      type="button"
                      onClick={() => setQuickDetailBranch(branch)}
                      className={cn(
                        'flex flex-col gap-2.5 border-b p-3.5 text-left transition-colors sm:p-4',
                        active
                          ? 'border-chart-3/20 bg-chart-3/10 hover:bg-chart-3/15'
                          : 'border-chart-4/20 bg-chart-4/10 hover:bg-chart-4/15'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={cn(
                              'flex size-9 shrink-0 items-center justify-center rounded-xl border bg-background',
                              active
                                ? 'border-chart-3/35 text-chart-3'
                                : 'border-chart-4/35 text-chart-4'
                            )}
                          >
                            <Building2 className="size-4.5" />
                          </div>
                          <div className="min-w-0">
                            <CardTitle className="line-clamp-1 text-sm font-bold text-foreground sm:text-base">
                              {branch.name}
                            </CardTitle>
                            <p className="mt-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                              #{branch.id} · {branch.code}
                            </p>
                          </div>
                        </div>

                        <Badge
                          variant="outline"
                          className={cn(
                            'shrink-0 text-[10px] font-semibold',
                            active
                              ? 'border-chart-3/40 bg-background/85 text-chart-3'
                              : 'border-chart-4/40 bg-background/85 text-chart-4'
                          )}
                        >
                          {active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={cn('px-2 py-0 text-[10px] font-semibold', getBranchTypeBadgeClass(branch.type))}
                        >
                          {branch.type}
                        </Badge>
                        {expiry.isExpired && (
                          <Badge
                            variant="outline"
                            className="border-destructive/40 bg-destructive/10 px-2 py-0 text-[10px] font-semibold text-destructive"
                          >
                            {expiry.shortLabel}
                          </Badge>
                        )}
                      </div>
                    </button>

                    <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
                      {/* Manajer Cabang: Nama, WA, Email */}
                      <button
                        type="button"
                        onClick={() => setQuickDetailBranch(branch)}
                        className="space-y-1 rounded-lg border border-border/70 bg-muted/25 p-2.5 text-left text-xs transition-colors hover:bg-muted/45"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-foreground">
                          <UserCheck className="size-3.5 shrink-0 text-chart-2" />
                          <span className="truncate">
                            {branch.manager_name || 'Belum ada Manajer Cabang'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 pl-5 text-[11px] text-muted-foreground">
                          <MessageCircle className="size-3 shrink-0 text-chart-3" />
                          {managerWaUrl ? (
                            <span className="tabular-nums text-chart-3">
                              {branch.manager_phone}
                            </span>
                          ) : (
                            <span>WA: —</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 pl-5 text-[11px] text-muted-foreground">
                          <Mail className="size-3 shrink-0 text-chart-2" />
                          <span className="truncate">{branch.manager_email || 'Email: —'}</span>
                        </div>
                      </button>

                      {/* Core Metrics: Murid, Mentor Utama, Mentor Harian, Wallet, Point */}
                      <button
                        type="button"
                        onClick={() => setQuickDetailBranch(branch)}
                        className="space-y-2 rounded-xl border border-chart-2/25 bg-chart-2/5 p-2.5 text-left transition-colors hover:bg-chart-2/10"
                      >
                        <div className="grid grid-cols-3 gap-1.5 text-center">
                          <div className="rounded-lg border border-border/60 bg-background/90 px-1.5 py-1.5">
                            <p className="text-[10px] text-muted-foreground">Murid</p>
                            <p className="text-sm font-bold tabular-nums text-foreground">
                              {branch.total_students ?? 0}
                            </p>
                          </div>
                          <div className="rounded-lg border border-border/60 bg-background/90 px-1.5 py-1.5">
                            <p className="text-[10px] text-muted-foreground">M. Utama</p>
                            <p className="text-sm font-bold tabular-nums text-chart-2">
                              {branch.total_mentor_utama ?? 0}
                            </p>
                          </div>
                          <div className="rounded-lg border border-border/60 bg-background/90 px-1.5 py-1.5">
                            <p className="text-[10px] text-muted-foreground">M. Harian</p>
                            <p className="text-sm font-bold tabular-nums text-chart-2">
                              {branch.total_mentor_harian ?? 0}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="rounded-lg border border-chart-3/25 bg-chart-3/10 px-2.5 py-1.5">
                            <p className="text-[10px] text-foreground/75">Sisa Wallet</p>
                            <p className="truncate text-xs font-bold tabular-nums text-chart-3">
                              {formatCurrency(Number(branch.total_wallet_balance || 0))}
                            </p>
                          </div>
                          <div className="rounded-lg border border-chart-4/25 bg-chart-4/10 px-2.5 py-1.5">
                            <p className="text-[10px] text-foreground/75">Sisa Point</p>
                            <p className="truncate text-xs font-bold tabular-nums text-chart-4">
                              {formatPoints(Number(branch.total_points_balance || 0))}
                            </p>
                          </div>
                        </div>
                      </button>

                      {/* Action Bar: Eye → Full Detail Page */}
                      <div className="flex items-center gap-1.5 border-t border-border/70 pt-2.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 flex-1 border-chart-2/35 text-xs font-medium text-chart-2 hover:bg-chart-2 hover:text-white"
                          title="Buka halaman detail lengkap cabang"
                          aria-label={`Halaman detail ${branch.name}`}
                          onClick={() => openFullDetailPage(branch.id)}
                        >
                          <Eye className="mr-1.5 size-3.5" />
                          Detail
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 flex-1 text-xs font-medium"
                          title="Edit cabang"
                          aria-label={`Edit ${branch.name}`}
                          onClick={() => openEditDialog(branch)}
                        >
                          <Edit3 className="mr-1.5 size-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 shrink-0 rounded-lg"
                          title={active ? 'Nonaktifkan cabang' : 'Aktifkan cabang'}
                          aria-label={active ? `Nonaktifkan ${branch.name}` : `Aktifkan ${branch.name}`}
                          disabled={togglingId === branch.id}
                          onClick={() => void handleToggleStatus(branch)}
                        >
                          {togglingId === branch.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Power
                              className={cn(
                                'size-3.5',
                                active ? 'text-chart-3' : 'text-chart-4'
                              )}
                            />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 shrink-0 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                          title="Hapus cabang"
                          aria-label={`Hapus ${branch.name}`}
                          onClick={() => setDeleteTarget(branch)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* Desktop List Table (xl+) with Color Palette header */}
              <div className="hidden overflow-x-auto xl:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b-2 border-chart-2/40 bg-chart-2 text-xs font-bold uppercase tracking-wider text-white dark:text-slate-950">
                    <tr>
                      <th className="px-5 py-3.5">Cabang &amp; Tipe</th>
                      <th className="px-4 py-3.5">Manajer Cabang</th>
                      <th className="px-3 py-3.5 text-center">Murid</th>
                      <th className="px-3 py-3.5 text-center">Mentor U / H</th>
                      <th className="px-4 py-3.5 text-right">Sisa Wallet</th>
                      <th className="px-4 py-3.5 text-right">Sisa Point</th>
                      <th className="px-3 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {paginatedBranches.map((branch, idx) => {
                      const active = isBranchActive(branch);
                      const expiry = getExpiryInfo(branch.expires_at, branch.days_remaining);
                      return (
                        <tr
                          key={branch.id}
                          onClick={() => setQuickDetailBranch(branch)}
                          className={cn(
                            'cursor-pointer transition-colors hover:bg-chart-2/10',
                            idx % 2 === 1 && 'bg-muted/20'
                          )}
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div
                                className={cn(
                                  'flex size-9 shrink-0 items-center justify-center rounded-lg border',
                                  active
                                    ? 'border-chart-3/30 bg-chart-3/10 text-chart-3'
                                    : 'border-chart-4/30 bg-chart-4/10 text-chart-4'
                                )}
                              >
                                <Building2 className="size-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-foreground">
                                  {branch.name}
                                </p>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] text-muted-foreground">
                                    #{branch.id} · {branch.code}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'px-1.5 py-0 text-[10px] font-semibold',
                                      getBranchTypeBadgeClass(branch.type)
                                    )}
                                  >
                                    {branch.type}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {branch.manager_name ? (
                              <div className="space-y-0.5">
                                <p className="font-semibold text-foreground">
                                  {branch.manager_name}
                                </p>
                                <p className="text-[11px] tabular-nums text-chart-3">
                                  WA: {branch.manager_phone || '—'}
                                </p>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {branch.manager_email || '—'}
                                </p>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">Belum ditentukan</span>
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-center font-bold tabular-nums text-foreground">
                            {branch.total_students ?? 0}
                          </td>
                          <td className="px-3 py-3.5 text-center text-xs tabular-nums">
                            <span className="font-bold text-chart-2">
                              {branch.total_mentor_utama ?? 0}
                            </span>
                            <span className="mx-1 text-muted-foreground">/</span>
                            <span className="font-semibold text-foreground">
                              {branch.total_mentor_harian ?? 0}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-chart-3">
                            {formatCurrency(Number(branch.total_wallet_balance || 0))}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-chart-4">
                            {formatPoints(Number(branch.total_points_balance || 0))}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              <Badge
                                variant="outline"
                                className={
                                  active
                                    ? 'border-chart-3/35 bg-chart-3/10 text-chart-3'
                                    : 'border-chart-4/35 bg-chart-4/10 text-chart-4'
                                }
                              >
                                {active ? (
                                  <CheckCircle2 className="mr-1 size-3" />
                                ) : (
                                  <XCircle className="mr-1 size-3" />
                                )}
                                {active ? 'Aktif' : 'Nonaktif'}
                              </Badge>
                              {expiry.isExpired && (
                                <span className="text-[10px] font-semibold text-destructive">
                                  {expiry.shortLabel}
                                </span>
                              )}
                            </div>
                          </td>
                          <td
                            className="whitespace-nowrap px-5 py-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8 text-chart-2 hover:bg-chart-2/15"
                                title="Buka halaman detail lengkap cabang"
                                aria-label={`Halaman detail ${branch.name}`}
                                onClick={() => openFullDetailPage(branch.id)}
                              >
                                <Eye className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                title="Edit cabang"
                                aria-label={`Edit ${branch.name}`}
                                onClick={() => openEditDialog(branch)}
                              >
                                <Edit3 className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                title={active ? 'Nonaktifkan cabang' : 'Aktifkan cabang'}
                                aria-label={active ? `Nonaktifkan ${branch.name}` : `Aktifkan ${branch.name}`}
                                disabled={togglingId === branch.id}
                                onClick={() => void handleToggleStatus(branch)}
                              >
                                {togglingId === branch.id ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <Power
                                    className={cn(
                                      'size-4',
                                      active ? 'text-chart-3' : 'text-chart-4'
                                    )}
                                  />
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                title="Hapus cabang"
                                aria-label={`Hapus ${branch.name}`}
                                onClick={() => setDeleteTarget(branch)}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile & Tablet Compact List Rows (< xl) */}
              <div className="divide-y divide-border/75 xl:hidden">
                {paginatedBranches.map((branch, idx) => {
                  const active = isBranchActive(branch);
                  return (
                    <div
                      key={branch.id}
                      className={cn(
                        'flex flex-col gap-2.5 border-l-4 px-3.5 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between',
                        active ? 'border-l-chart-3' : 'border-l-chart-4',
                        idx % 2 === 1 ? 'bg-muted/20' : 'bg-card'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setQuickDetailBranch(branch)}
                        className="min-w-0 flex-1 space-y-1.5 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-foreground">
                            {branch.name}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              'px-1.5 py-0 text-[10px] font-semibold',
                              getBranchTypeBadgeClass(branch.type)
                            )}
                          >
                            {branch.type}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={cn(
                              'px-1.5 py-0 text-[10px] font-semibold',
                              active
                                ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                                : 'border-chart-4/40 bg-chart-4/10 text-chart-4'
                            )}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </div>

                        <p className="text-[11px] text-muted-foreground">
                          <span className="font-mono font-medium text-foreground/80">
                            #{branch.id} · {branch.code}
                          </span>
                          {branch.manager_name ? (
                            <>
                              {' '}
                              · Manajer: <strong className="text-foreground/85">{branch.manager_name}</strong>
                              {branch.manager_phone ? ` (${branch.manager_phone})` : ''}
                            </>
                          ) : (
                            ' · Belum ada manajer'
                          )}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
                          <span>
                            Murid: <strong className="text-foreground">{branch.total_students ?? 0}</strong>
                          </span>
                          <span>
                            Mentor U/H:{' '}
                            <strong className="text-chart-2">
                              {branch.total_mentor_utama ?? 0}/{branch.total_mentor_harian ?? 0}
                            </strong>
                          </span>
                          <span className="font-semibold text-chart-3">
                            {formatCurrency(Number(branch.total_wallet_balance || 0))}
                          </span>
                          <span className="font-semibold text-chart-4">
                            {formatPoints(Number(branch.total_points_balance || 0))}
                          </span>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center justify-end gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg border-chart-2/35 text-chart-2 hover:bg-chart-2 hover:text-white"
                          title="Buka halaman detail lengkap cabang"
                          aria-label={`Halaman detail ${branch.name}`}
                          onClick={() => openFullDetailPage(branch.id)}
                        >
                          <Eye className="size-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg"
                          title="Edit cabang"
                          aria-label={`Edit ${branch.name}`}
                          onClick={() => openEditDialog(branch)}
                        >
                          <Edit3 className="size-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg"
                          title={active ? 'Nonaktifkan cabang' : 'Aktifkan cabang'}
                          aria-label={active ? `Nonaktifkan ${branch.name}` : `Aktifkan ${branch.name}`}
                          disabled={togglingId === branch.id}
                          onClick={() => void handleToggleStatus(branch)}
                        >
                          {togglingId === branch.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Power
                              className={cn(
                                'size-3.5',
                                active ? 'text-chart-3' : 'text-chart-4'
                              )}
                            />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                          title="Hapus cabang"
                          aria-label={`Hapus ${branch.name}`}
                          onClick={() => setDeleteTarget(branch)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Unified Solid Pagination Footer */}
          <div className="flex flex-col gap-3 border-t-2 border-chart-2/30 bg-chart-2/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-foreground/80 sm:justify-start">
              <div className="flex items-center gap-2">
                <span className="font-medium">Per hal.</span>
                <Select value={String(pageSize)} onValueChange={(value) => setPageSize(Number(value))}>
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
                <strong className="text-foreground">{totalFiltered}</strong> cabang
              </span>
            </div>

            <div className="flex items-center justify-between gap-1.5 sm:justify-end">
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(1)}
                  aria-label="Halaman pertama"
                  className="size-8 rounded-lg border-chart-2/30 bg-background text-foreground hover:bg-chart-2 hover:text-white disabled:opacity-40"
                >
                  <ChevronsLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Halaman sebelumnya"
                  className="size-8 rounded-lg border-chart-2/30 bg-background text-foreground hover:bg-chart-2 hover:text-white disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" />
                </Button>
              </div>

              <span className="min-w-[84px] rounded-lg border border-chart-2/35 bg-background px-2.5 py-1.5 text-center text-xs font-semibold tabular-nums text-foreground">
                {safePage} / {lastPage}
              </span>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={safePage >= lastPage}
                  onClick={() => setCurrentPage((p) => Math.min(lastPage, p + 1))}
                  aria-label="Halaman berikutnya"
                  className="size-8 rounded-lg border-chart-2/30 bg-background text-foreground hover:bg-chart-2 hover:text-white disabled:opacity-40"
                >
                  <ChevronRight className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={safePage >= lastPage}
                  onClick={() => setCurrentPage(lastPage)}
                  aria-label="Halaman terakhir"
                  className="size-8 rounded-lg border-chart-2/30 bg-background text-foreground hover:bg-chart-2 hover:text-white disabled:opacity-40"
                >
                  <ChevronsRight className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Quick Detail & Statistics Modal (triggered by clicking a Branch Card / Row) */}
      <Dialog
        open={Boolean(quickDetailBranch)}
        onOpenChange={(open) => !open && setQuickDetailBranch(null)}
      >
        <DialogContent className="flex max-h-[85dvh] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl sm:rounded-xl">
          {quickDetailBranch && (() => {
            const active = isBranchActive(quickDetailBranch);
            const expiry = getExpiryInfo(
              quickDetailBranch.expires_at,
              quickDetailBranch.days_remaining
            );
            const photoUrl = getSafeExternalUrl(quickDetailBranch.front_photo_url);
            const mapsUrl = getSafeExternalUrl(quickDetailBranch.maps_url);
            const opsWaUrl = buildWhatsappUrl(
              quickDetailBranch.operational_whatsapp || quickDetailBranch.phone
            );
            const managerWaUrl = buildWhatsappUrl(quickDetailBranch.manager_phone);

            return (
              <>
                <DialogHeader className="shrink-0 border-b border-border/70 px-5 pb-3.5 pt-5 pr-12 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-chart-2/30 bg-chart-2/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-chart-2">
                      ID #{quickDetailBranch.id} · {quickDetailBranch.code}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] font-semibold',
                        getBranchTypeBadgeClass(quickDetailBranch.type)
                      )}
                    >
                      {quickDetailBranch.type}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] font-semibold',
                        active
                          ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                          : 'border-chart-4/40 bg-chart-4/10 text-chart-4'
                      )}
                    >
                      {active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>
                  <DialogTitle className="mt-1.5 text-lg">{quickDetailBranch.name}</DialogTitle>
                  <DialogDescription className="text-xs">
                    Dibuat {formatDate(quickDetailBranch.created_at)} · Diperbarui{' '}
                    {formatDate(quickDetailBranch.updated_at)}
                  </DialogDescription>
                </DialogHeader>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                  {/* Front Photo */}
                  <div className="relative h-44 overflow-hidden rounded-xl border border-border bg-muted sm:h-52">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={`Foto depan ${quickDetailBranch.name}`}
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full flex-col items-center justify-center gap-1.5 bg-chart-2/10 text-chart-2">
                        <Building2 className="size-8 opacity-75" />
                        <span className="text-xs">Foto depan cabang belum tersedia</span>
                      </div>
                    )}
                    <div className="absolute bottom-2.5 right-2.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          'bg-background/90 text-[11px] font-semibold backdrop-blur-sm',
                          expiry.toneClass
                        )}
                      >
                        <CalendarClock className="mr-1 size-3" />
                        {expiry.label}
                      </Badge>
                    </div>
                  </div>

                  {/* Stats (Murid, Mentor Utama, Mentor Harian, Sisa Wallet, Sisa Point) */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-2.5 text-center">
                      <p className="text-lg font-bold tabular-nums text-foreground">
                        {quickDetailBranch.total_students ?? 0}
                      </p>
                      <p className="text-[10px] text-muted-foreground">Murid</p>
                    </div>
                    <div className="rounded-xl border border-chart-2/25 bg-chart-2/10 p-2.5 text-center">
                      <p className="text-lg font-bold tabular-nums text-chart-2">
                        {quickDetailBranch.total_mentor_utama ?? 0}
                      </p>
                      <p className="text-[10px] text-muted-foreground">Mentor Utama</p>
                    </div>
                    <div className="rounded-xl border border-chart-2/25 bg-chart-2/5 p-2.5 text-center">
                      <p className="text-lg font-bold tabular-nums text-foreground">
                        {quickDetailBranch.total_mentor_harian ?? 0}
                      </p>
                      <p className="text-[10px] text-muted-foreground">Mentor Harian</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-chart-3/30 bg-chart-3/10 p-3">
                      <p className="text-[11px] text-foreground/75">Sisa Saldo Wallet</p>
                      <p className="mt-0.5 text-base font-bold tabular-nums text-chart-3">
                        {formatCurrency(Number(quickDetailBranch.total_wallet_balance || 0))}
                      </p>
                    </div>
                    <div className="rounded-xl border border-chart-4/30 bg-chart-4/10 p-3">
                      <p className="text-[11px] text-foreground/75">Sisa Point</p>
                      <p className="mt-0.5 text-base font-bold tabular-nums text-chart-4">
                        {formatPoints(Number(quickDetailBranch.total_points_balance || 0))}
                      </p>
                    </div>
                  </div>

                  {/* Separated Address + Google Maps */}
                  <div className="space-y-2.5 rounded-xl border border-border bg-card p-3.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-foreground">
                      <MapPin className="size-3.5 text-chart-2" />
                      Alamat Cabang
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-muted/40 p-2">
                        <p className="text-[10px] text-muted-foreground">Provinsi</p>
                        <p className="font-semibold text-foreground">
                          {quickDetailBranch.province || '—'}
                        </p>
                      </div>
                      <div className="rounded-lg bg-muted/40 p-2">
                        <p className="text-[10px] text-muted-foreground">Kota / Kabupaten</p>
                        <p className="font-semibold text-foreground">
                          {quickDetailBranch.city || '—'}
                        </p>
                      </div>
                    </div>
                    <p className="leading-relaxed text-muted-foreground">
                      {quickDetailBranch.address || 'Alamat lengkap belum diatur.'}
                    </p>
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-chart-2/35 bg-chart-2/10 text-xs font-semibold text-chart-2 hover:bg-chart-2 hover:text-white"
                      >
                        <ExternalLink className="size-3.5" />
                        Buka di Google Maps
                      </a>
                    )}
                  </div>

                  {/* Manajer Cabang & Kontak Cabang (tanpa PJ di modal cepat) */}
                  <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                    <div className="space-y-1.5 rounded-xl border border-border bg-card p-3.5">
                      <p className="flex items-center gap-1.5 font-semibold text-foreground">
                        <UserCheck className="size-3.5 text-chart-2" /> Manajer Cabang
                      </p>
                      <p className="font-medium text-foreground">
                        {quickDetailBranch.manager_name || 'Belum ditentukan'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        WA:{' '}
                        {managerWaUrl ? (
                          <a
                            href={managerWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tabular-nums text-chart-3 hover:underline"
                          >
                            {quickDetailBranch.manager_phone}
                          </a>
                        ) : (
                          '—'
                        )}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        Email: {quickDetailBranch.manager_email || '—'}
                      </p>
                    </div>

                    <div className="space-y-1.5 rounded-xl border border-border bg-card p-3.5">
                      <p className="flex items-center gap-1.5 font-semibold text-foreground">
                        <Phone className="size-3.5 text-chart-3" /> Kontak Cabang
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Telp:{' '}
                        <span className="tabular-nums text-foreground">
                          {quickDetailBranch.phone || '—'}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        WA:{' '}
                        {opsWaUrl ? (
                          <a
                            href={opsWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tabular-nums text-chart-3 hover:underline"
                          >
                            {quickDetailBranch.operational_whatsapp || quickDetailBranch.phone}
                          </a>
                        ) : (
                          '—'
                        )}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        Email: {quickDetailBranch.operational_email || '—'}
                      </p>
                    </div>
                  </div>

                  {/* Masa Berlaku Cabang */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-xs">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1.5 font-semibold text-foreground">
                        <CalendarClock className="size-3.5 text-chart-4" /> Masa Berlaku
                      </span>
                      <span>
                        Dibuat:{' '}
                        <strong className="text-foreground">
                          {formatDate(quickDetailBranch.created_at)}
                        </strong>
                      </span>
                      <span>
                        Berlaku s.d.:{' '}
                        <strong className="text-foreground">
                          {formatDate(quickDetailBranch.expires_at)}
                        </strong>
                      </span>
                    </div>
                    <span
                      className={cn(
                        'text-[11px] font-semibold',
                        expiry.isExpired
                          ? 'text-destructive'
                          : expiry.isUrgent
                            ? 'text-chart-4'
                            : 'text-chart-3'
                      )}
                    >
                      Sisa: {expiry.label}
                    </span>
                  </div>
                </div>

                <DialogFooter className="shrink-0 flex-wrap gap-2 border-t border-border/70 bg-muted/30 px-5 py-3.5 sm:gap-2">
                  <Button
                    variant="outline"
                    onClick={() => void handleToggleStatus(quickDetailBranch)}
                    disabled={togglingId === quickDetailBranch.id}
                    className="w-full sm:w-auto"
                  >
                    <Power className="mr-1.5 size-4" />
                    {active ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={() => {
                      const target = quickDetailBranch;
                      setQuickDetailBranch(null);
                      openEditDialog(target);
                    }}
                  >
                    <Edit3 className="mr-1.5 size-4" />
                    Edit
                  </Button>
                  <Button
                    className="w-full bg-chart-2 text-white hover:bg-chart-2/90 sm:w-auto"
                    onClick={() => openFullDetailPage(quickDetailBranch.id)}
                  >
                    <Eye className="mr-1.5 size-4" />
                    Lihat Halaman Detail
                  </Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Floating Bottom-Right Individual Action Buttons */}
      <div
        ref={floatingRef}
        className="fixed bottom-4 right-4 z-40 flex items-end gap-2.5 sm:bottom-6 sm:right-6"
      >
        <AnimatePresence mode="wait">
          {activeFloatingPanel === 'search' && (
            <motion.div
              key="floating-search-panel"
              initial={{ opacity: 0, x: 10, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 10, scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              role="dialog"
              aria-label="Panel pencarian cabang"
              className="w-[calc(100vw-6.5rem)] max-w-xs overflow-hidden rounded-2xl border border-primary/25 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border/70 bg-primary/5 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Search className="size-3.5 text-primary" />
                  <h2 className="text-xs font-semibold text-foreground">Cari Cabang</h2>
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
                    id="branch-floating-search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Nama, kode, tipe, kota, manajer..."
                    className="h-9 bg-background pl-9 pr-8 text-sm"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Hapus kata kunci"
                      onClick={() => setSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
                  <span>
                    <strong className="text-foreground">{totalFiltered}</strong> hasil dari{' '}
                    {branches.length}
                  </span>
                  {search.trim() && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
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
              key="floating-filter-panel"
              initial={{ opacity: 0, x: 10, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 10, scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              role="dialog"
              aria-label="Panel filter dan urutan cabang"
              className="w-[calc(100vw-6.5rem)] max-w-xs overflow-hidden rounded-2xl border border-chart-2/35 bg-card shadow-2xl"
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
                  <Label className="text-xs font-medium">Tipe Cabang</Label>
                  <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as TypeFilter)}>
                    <SelectTrigger className="h-9 w-full bg-background text-xs">
                      <SelectValue placeholder="Tipe cabang" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Tipe</SelectItem>
                      {BRANCH_TYPE_OPTIONS.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Status Cabang</Label>
                  <Select
                    value={statusFilter}
                    onValueChange={(v) => setStatusFilter(v as StatusFilter)}
                  >
                    <SelectTrigger className="h-9 w-full bg-background text-xs">
                      <SelectValue placeholder="Status cabang" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Status</SelectItem>
                      <SelectItem value="active">Aktif</SelectItem>
                      <SelectItem value="inactive">Nonaktif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Urutkan</Label>
                  <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                    <SelectTrigger className="h-9 w-full bg-background text-xs">
                      <SelectValue placeholder="Urutkan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="id_asc">Urutan Bawaan</SelectItem>
                      <SelectItem value="name_asc">Nama A–Z</SelectItem>
                      <SelectItem value="name_desc">Nama Z–A</SelectItem>
                      <SelectItem value="code_asc">Kode Cabang A–Z</SelectItem>
                      <SelectItem value="students_desc">Murid Terbanyak</SelectItem>
                      <SelectItem value="wallet_desc">Saldo Wallet Tertinggi</SelectItem>
                      <SelectItem value="points_desc">Sisa Point Tertinggi</SelectItem>
                      <SelectItem value="expires_asc">Masa Berlaku Terdekat</SelectItem>
                      <SelectItem value="newest">Terbaru Ditambahkan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between border-t border-border/70 pt-2.5">
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    <strong className="text-foreground">{totalFiltered}</strong> dari{' '}
                    {branches.length} cabang
                  </span>

                  <div className="flex items-center gap-1.5">
                    {filterBadgeCount > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setStatusFilter('all');
                          setTypeFilter('all');
                          setSortBy('id_asc');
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
          {hasFilters && (
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={resetFilters}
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
            onClick={() => setView((prev) => (prev === 'list' ? 'grid' : 'list'))}
            title={view === 'list' ? 'Beralih ke tampilan Grid' : 'Beralih ke tampilan List'}
            aria-label={view === 'list' ? 'Beralih ke tampilan Grid' : 'Beralih ke tampilan List'}
            className="size-11 rounded-full border-chart-4/45 bg-card text-chart-4 shadow-md transition-transform hover:scale-105 hover:border-chart-4 hover:bg-chart-4/10 active:scale-95"
          >
            {view === 'list' ? <LayoutGrid className="size-4.5" /> : <List className="size-4.5" />}
          </Button>

          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-expanded={activeFloatingPanel === 'filter'}
            onClick={() =>
              setActiveFloatingPanel((prev) => (prev === 'filter' ? 'none' : 'filter'))
            }
            title="Filter & urutkan cabang"
            aria-label="Filter dan urutkan cabang"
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
            title="Cari cabang"
            aria-label="Cari cabang"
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

      {renderSharedDialogs()}
    </motion.div>
  );
}
