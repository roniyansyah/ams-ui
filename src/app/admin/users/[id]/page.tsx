'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  LockOpen,
  Mail,
  MapPin,
  Phone,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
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
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';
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
} from '@/components/admin/views/Users/utils';

function formatRoleOption(name: string): string {
  return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function AdminUserProfileContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const authUser = useAuthStore((state) => state.user);
  const userId = Number(params?.id);

  const isBranchScoped = Boolean(
    authUser && !isSuperAdminUser(authUser.roles) && authUser.branch_id
  );

  const [userData, setUserData] = useState<AdminUserItem | null>(null);
  const [roles, setRoles] = useState<UserRoleItem[]>([]);
  const [branches, setBranches] = useState<UserBranchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit Mode (exclusive to this user profile page)
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Editable form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('member');
  const [branchId, setBranchId] = useState('none');
  const [status, setStatus] = useState<UserAccountStatus>('active');
  const [isVerified, setIsVerified] = useState(false);

  // Additional profile fields
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [schoolLevel, setSchoolLevel] = useState('SMA');
  const [schoolMajor, setSchoolMajor] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');

  // Action dialogs
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<UserAccountStatus>('active');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [updatingVerify, setUpdatingVerify] = useState(false);

  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetUseDefault, setResetUseDefault] = useState(true);
  const [resetPassword, setResetPassword] = useState('12345678');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedStats, setCopiedStats] = useState(false);

  const handleCopyStatsLink = async () => {
    if (!userData) return;
    const url = getPublicStatsUrl(userData.id);
    const copied = await copyTextToClipboard(url);
    if (copied) {
      setCopiedStats(true);
      window.setTimeout(() => setCopiedStats(false), 2000);
      alertActions.success(
        'Link statistik disalin',
        `Bagikan tautan ini ke orang tua: ${url}`
      );
    } else {
      alertActions.error('Gagal menyalin link', `Salin manual: ${url}`);
    }
  };

  const hydrateForm = useCallback((u: AdminUserItem) => {
    setName(u.name || '');
    setEmail(u.email || '');
    setPhone(u.phone || u.profile?.phone || '');
    const firstRole = u.roles?.[0];
    setRole(typeof firstRole === 'string' ? firstRole : firstRole?.name || 'member');
    setBranchId(u.branch?.id ? String(u.branch.id) : u.branch_id ? String(u.branch_id) : 'none');
    setStatus(normalizeUserStatus(u.status));
    setPendingStatus(normalizeUserStatus(u.status));
    setIsVerified(Boolean(u.is_verified || u.profile_verified_at));

    const p = u.profile || {};
    setBirthPlace(p.birth_place || '');
    setBirthDate(p.birth_date || '');
    setParentName(p.parent_name || '');
    setParentPhone(p.parent_phone || '');
    setSchoolName(p.school_name || '');
    setSchoolLevel(p.school_level || 'SMA');
    setSchoolMajor(p.school_major || '');
    setAddress(p.address || '');
    setCity(p.city || '');
    setProvince(p.province || '');
    setPostalCode(p.postal_code || '');
    setMapsUrl(p.maps_url || '');
  }, []);

  const loadData = useCallback(async () => {
    if (!userId || Number.isNaN(userId)) {
      setError('ID pengguna tidak valid.');
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const [userRes, rolesRes, branchesRes] = await Promise.all([
        apiClient.admin.users.get(userId),
        apiClient.admin.roles.list({ guard_name: 'web' }).catch(() => null),
        apiClient.admin.branches.list().catch(() => null),
      ]);
      if (userRes?.data) {
        const fetched = userRes.data as AdminUserItem;
        setUserData(fetched);
        hydrateForm(fetched);
      } else {
        setError('Data pengguna tidak ditemukan.');
      }
      if (rolesRes?.data && Array.isArray(rolesRes.data)) {
        const uniqueRoles = Array.from(
          new Map(
            (rolesRes.data as UserRoleItem[])
              .filter((r) => (r.guard_name || 'web') === 'web')
              .map((r) => [r.name, r])
          ).values()
        );
        setRoles(uniqueRoles);
      }
      if (branchesRes?.data && Array.isArray(branchesRes.data)) {
        setBranches(branchesRes.data as UserBranchItem[]);
      }
    } catch (err: any) {
      setError(getErrorMessage(err, 'Gagal memuat profil pengguna.'));
    } finally {
      setLoading(false);
    }
  }, [userId, hydrateForm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userData) return;
    try {
      setIsSaving(true);
      const res = await apiClient.admin.users.update(userData.id, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role,
        branch_id: isBranchScoped ? authUser?.branch_id : branchId === 'none' ? null : Number(branchId),
        status,
        is_verified: isVerified,
        profile: {
          phone: phone.trim(),
          birth_place: birthPlace.trim(),
          birth_date: birthDate,
          parent_name: parentName.trim(),
          parent_phone: parentPhone.trim(),
          school_name: schoolName.trim(),
          school_level: schoolLevel,
          school_major: schoolMajor.trim(),
          address: address.trim(),
          city: city.trim(),
          province: province.trim(),
          postal_code: postalCode.trim(),
          maps_url: mapsUrl.trim(),
        },
      });
      if (res?.data) {
        const updated = res.data as AdminUserItem;
        setUserData(updated);
        hydrateForm(updated);
      }
      setIsEditing(false);
      alertActions.success('Profil disimpan', `Perubahan pada ${name.trim()} berhasil diperbarui.`);
    } catch (err: any) {
      alertActions.error('Gagal menyimpan profil', getErrorMessage(err, 'Perubahan gagal disimpan.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmStatus = async () => {
    if (!userData) return;
    try {
      setUpdatingStatus(true);
      const res = await apiClient.admin.users.updateStatus(userData.id, pendingStatus);
      if (res?.data) {
        const updated = res.data as AdminUserItem;
        setUserData(updated);
        hydrateForm(updated);
      }
      setStatusDialogOpen(false);
      alertActions.success(
        'Status diperbarui',
        res?.message || `Status berubah menjadi ${getStatusMeta(pendingStatus).label}.`
      );
    } catch (err: any) {
      alertActions.error('Gagal mengubah status', getErrorMessage(err, 'Status gagal diperbarui.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConfirmVerify = async () => {
    if (!userData) return;
    const nextVerified = !Boolean(userData.is_verified || userData.profile_verified_at);
    try {
      setUpdatingVerify(true);
      const res = await apiClient.admin.users.updateVerify(userData.id, nextVerified);
      if (res?.data) {
        const updated = res.data as AdminUserItem;
        setUserData(updated);
        hydrateForm(updated);
      }
      setVerifyDialogOpen(false);
      alertActions.success(
        nextVerified ? 'Profil diverifikasi' : 'Kunci dibuka',
        res?.message || 'Status verifikasi diperbarui.'
      );
    } catch (err: any) {
      alertActions.error('Gagal memperbarui verifikasi', getErrorMessage(err, 'Gagal menyimpan.'));
    } finally {
      setUpdatingVerify(false);
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userData) return;
    if (!resetUseDefault && resetPassword.length < 8) {
      alertActions.error('Kata sandi terlalu pendek', 'Minimal 8 karakter.');
      return;
    }
    try {
      setResettingPassword(true);
      const res = await apiClient.admin.users.resetPassword(userData.id, {
        use_default: resetUseDefault,
        password: resetUseDefault ? '12345678' : resetPassword,
      });
      setResetDialogOpen(false);
      alertActions.success(
        'Kata sandi direset',
        res?.message || 'Kata sandi pengguna berhasil diperbarui.'
      );
    } catch (err: any) {
      alertActions.error('Gagal mereset password', getErrorMessage(err, 'Password gagal direset.'));
    } finally {
      setResettingPassword(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userData) return;
    try {
      setDeleting(true);
      await apiClient.admin.users.remove(userData.id);
      setDeleteDialogOpen(false);
      alertActions.success(
        'User diarsipkan',
        `${userData.name} telah di-soft delete. Riwayat program tetap aman.`
      );
      router.push('/admin');
    } catch (err: any) {
      alertActions.error('Gagal menghapus', getErrorMessage(err, 'User gagal dihapus.'));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background py-24">
        <PageLoader text="Memuat profil pengguna..." />
      </div>
    );
  }

  if (error || !userData) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Card className="border-destructive/30 p-8">
          <AlertTriangle className="mx-auto mb-3 size-10 text-destructive" />
          <h1 className="text-lg font-bold text-foreground">Profil Pengguna Tidak Tersedia</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {error || 'Data pengguna tidak ditemukan atau berada di luar cakupan cabang Anda.'}
          </p>
          <Button asChild className="mt-5" variant="outline">
            <Link href="/admin">
              <ArrowLeft className="mr-1.5 size-4" />
              Kembali ke Admin
            </Link>
          </Button>
        </Card>
      </div>
    );
  }

  const statusMeta = getStatusMeta(userData.status);
  const currentlyVerified = Boolean(userData.is_verified || userData.profile_verified_at);
  const waUrl = buildWhatsappUrl(userData.phone || userData.profile?.phone);
  const accesses = userData.program_accesses || [];

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.back()}
              className="h-9 shrink-0 rounded-lg"
            >
              <ArrowLeft className="mr-1.5 size-4" />
              Kembali
            </Button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                Detail Profil Pengguna
              </p>
              <h1 className="truncate text-sm font-bold text-foreground sm:text-base">
                {userData.name}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isEditing ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="h-9 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Edit3 className="mr-1.5 size-3.5" />
                Edit Profil
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  hydrateForm(userData);
                  setIsEditing(false);
                }}
                className="h-9 rounded-lg text-xs"
              >
                <X className="mr-1.5 size-3.5" />
                Batal Edit
              </Button>
            )}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        {/* Over 6 Months Inactivity Warning */}
        {userData.inactive_over_6_months && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-chart-4/45 bg-chart-4/10 p-4 text-xs sm:text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-chart-4" />
              <div>
                <p className="font-semibold text-foreground">
                  Peringatan: Tidak Login Lebih dari 6 Bulan
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Terakhir login {formatDateTime(userData.last_login_at)} (
                  {userData.days_since_last_login ?? '>180'} hari lalu). Status{' '}
                  <em>Non Active</em> tidak otomatis diterapkan.
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setPendingStatus('non_active');
                setStatusDialogOpen(true);
              }}
              className="border-chart-4/50 bg-background text-xs font-semibold"
            >
              Tinjau Status
            </Button>
          </div>
        )}

        {/* Hero Summary Card */}
        <Card className="overflow-hidden border-chart-2/35 bg-card">
          <div className="bg-chart-2/12 px-5 py-5 sm:px-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/15 text-xl font-bold text-primary">
                  {getInitials(userData.name)}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-bold text-foreground sm:text-xl">
                      {userData.name}
                    </h2>
                    <span className="rounded bg-background/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                      #{userData.id}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className={cn('text-xs font-semibold', statusMeta.badgeClass)}>
                      {statusMeta.label}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={cn(
                        'inline-flex items-center gap-1 text-xs font-semibold',
                        currentlyVerified
                          ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                          : 'border-border bg-background text-muted-foreground'
                      )}
                    >
                      {currentlyVerified ? <Lock className="size-3" /> : <LockOpen className="size-3" />}
                      {currentlyVerified ? 'Verificated (Terkunci)' : 'Unverificate'}
                    </Badge>
                    {getRoleNames(userData).map((roleName) => (
                      <Badge
                        key={roleName}
                        variant="outline"
                        className={cn('inline-flex items-center gap-1 text-xs capitalize', getRoleBadgeClass(roleName))}
                      >
                        {isPengelolaRole(roleName) ? (
                          <Shield className="size-3" />
                        ) : (
                          <UserIcon className="size-3" />
                        )}
                        {formatRoleLabel(roleName)}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick Admin Actions */}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopyStatsLink()}
                  className={cn(
                    'h-9 bg-background text-xs font-medium',
                    copiedStats
                      ? 'border-chart-3 bg-chart-3/10 text-chart-3'
                      : 'border-chart-3/40 text-chart-3 hover:bg-chart-3/10'
                  )}
                >
                  {copiedStats ? (
                    <Check className="mr-1.5 size-3.5" />
                  ) : (
                    <Link2 className="mr-1.5 size-3.5" />
                  )}
                  {copiedStats ? 'Link Disalin' : 'Link Statistik'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setPendingStatus(normalizeUserStatus(userData.status));
                    setStatusDialogOpen(true);
                  }}
                  className="h-9 bg-background text-xs"
                >
                  <ShieldAlert className="mr-1.5 size-3.5 text-chart-4" />
                  Status
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setVerifyDialogOpen(true)}
                  className="h-9 bg-background text-xs"
                >
                  {currentlyVerified ? (
                    <LockOpen className="mr-1.5 size-3.5" />
                  ) : (
                    <Lock className="mr-1.5 size-3.5 text-chart-3" />
                  )}
                  {currentlyVerified ? 'Buka Kunci' : 'Verificate'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setResetUseDefault(true);
                    setResetPassword('12345678');
                    setResetDialogOpen(true);
                  }}
                  className="h-9 bg-background text-xs"
                >
                  <KeyRound className="mr-1.5 size-3.5 text-primary" />
                  Reset Password
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDeleteDialogOpen(true)}
                  className="h-9 border-destructive/35 bg-background text-xs text-destructive hover:bg-destructive hover:text-white"
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Hapus
                </Button>
              </div>
            </div>
          </div>

          <CardContent className="grid grid-cols-2 gap-3 border-t border-border/70 p-4 sm:grid-cols-4 sm:p-5">
            <div className="rounded-xl border border-border bg-muted/25 p-3">
              <p className="text-[11px] text-muted-foreground">Program Aktif</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-lg font-bold tabular-nums text-chart-3">
                <GraduationCap className="size-4" />
                {userData.active_programs_count ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/25 p-3">
              <p className="text-[11px] text-muted-foreground">Total Order</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-lg font-bold tabular-nums text-foreground">
                <ShoppingBag className="size-4 text-chart-2" />
                {userData.orders_count ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/25 p-3">
              <p className="text-[11px] text-muted-foreground">Sertifikat</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-lg font-bold tabular-nums text-primary">
                <Award className="size-4" />
                {userData.certificates_count ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/25 p-3">
              <p className="text-[11px] text-muted-foreground">Login Terakhir</p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs font-semibold text-foreground sm:text-sm">
                <Clock className="size-3.5 shrink-0 text-chart-4" />
                <span className="truncate">
                  {userData.last_login_at ? formatDate(userData.last_login_at) : 'Belum pernah'}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Account & Additional Profile Form (Edit mode ONLY available on this profile page) */}
        <form onSubmit={handleSaveProfile} className="space-y-5">
          {/* Account Info */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <UserIcon className="size-4 text-chart-2" />
                Informasi Akun &amp; Akses
              </CardTitle>
              <CardDescription className="text-xs">
                {isEditing
                  ? 'Mode edit aktif — ubah data akun, role, cabang, status, atau verifikasi di bawah ini.'
                  : 'Klik tombol "Edit Profil" di kanan atas untuk memperbarui informasi pengguna ini.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name" className="text-xs">Nama Lengkap</Label>
                <Input
                  id="prof-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!isEditing}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-email" className="text-xs">Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="prof-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={!isEditing}
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-phone" className="text-xs">No. WhatsApp</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="prof-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      disabled={!isEditing}
                      className="pl-9 tabular-nums"
                      placeholder="0812xxxxxxxx"
                    />
                  </div>
                  {!isEditing && waUrl && (
                    <Button asChild type="button" variant="outline" size="sm" className="h-9 shrink-0 text-xs text-chart-3">
                      <a href={waUrl} target="_blank" rel="noopener noreferrer">
                        WA
                      </a>
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-branch" className="text-xs">Cabang / Branch</Label>
                {isBranchScoped ? (
                  <div className="flex h-9 items-center gap-2 rounded-md border border-border bg-muted/50 px-3 text-sm">
                    <Building2 className="size-4 text-chart-2" />
                    <span>{userData.branch?.name || `Cabang #${authUser?.branch_id}`}</span>
                  </div>
                ) : (
                  <Select value={branchId} onValueChange={setBranchId} disabled={!isEditing}>
                    <SelectTrigger id="prof-branch">
                      <SelectValue placeholder="Pilih Cabang" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Tidak Ada (Global)</SelectItem>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-role" className="text-xs">Role Utama</Label>
                <Select value={role} onValueChange={setRole} disabled={!isEditing}>
                  <SelectTrigger id="prof-role">
                    <SelectValue placeholder="Pilih Role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r.name} value={r.name}>
                        {formatRoleOption(r.name)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-status" className="text-xs">Status Akun</Label>
                <Select
                  value={status}
                  onValueChange={(v) => setStatus(v as UserAccountStatus)}
                  disabled={!isEditing}
                >
                  <SelectTrigger id="prof-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active (Aktif)</SelectItem>
                    <SelectItem value="suspend">Suspend (Cabut Akses Belajar)</SelectItem>
                    <SelectItem value="non_active">Non Active (&gt;6 Bln Tidak Login)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Additional Identity Profile */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MapPin className="size-4 text-primary" />
                    Data Tambahan Identitas
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {currentlyVerified
                      ? 'Terverifikasi — terkunci di sisi user agar tidak diubah sembarangan.'
                      : 'Belum diverifikasi — user masih dapat memperbarui data tambahan ini.'}
                  </CardDescription>
                </div>
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsVerified((prev) => !prev)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                      isVerified
                        ? 'border-chart-3/45 bg-chart-3/15 text-chart-3'
                        : 'border-border bg-muted/40 text-muted-foreground'
                    )}
                  >
                    {isVerified ? <Lock className="size-3.5" /> : <LockOpen className="size-3.5" />}
                    {isVerified ? 'Verificated (Terkunci)' : 'Unverificate'}
                  </button>
                )}
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Tempat Lahir</Label>
                <Input
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  disabled={!isEditing}
                  placeholder="-"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Tanggal Lahir</Label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    disabled={!isEditing}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Nama Orang Tua / Wali</Label>
                <Input
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  disabled={!isEditing}
                  placeholder="-"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">WhatsApp Orang Tua / Wali</Label>
                <Input
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  disabled={!isEditing}
                  className="tabular-nums"
                  placeholder="-"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Nama Sekolah</Label>
                <Input
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  disabled={!isEditing}
                  placeholder="-"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-xs">Jenjang</Label>
                  <Select value={schoolLevel} onValueChange={setSchoolLevel} disabled={!isEditing}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SD">SD</SelectItem>
                      <SelectItem value="SMP">SMP</SelectItem>
                      <SelectItem value="SMA">SMA</SelectItem>
                      <SelectItem value="SMK">SMK</SelectItem>
                      <SelectItem value="Alumni">Alumni / Umum</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Jurusan</Label>
                  <Input
                    value={schoolMajor}
                    onChange={(e) => setSchoolMajor(e.target.value)}
                    disabled={!isEditing}
                    placeholder="IPA / IPS"
                  />
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">Alamat Lengkap</Label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  disabled={!isEditing}
                  placeholder="-"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Kota / Kabupaten</Label>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={!isEditing}
                  placeholder="-"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-xs">Provinsi</Label>
                  <Input
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    disabled={!isEditing}
                    placeholder="-"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Kode Pos</Label>
                  <Input
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    disabled={!isEditing}
                    placeholder="-"
                  />
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">Tautan Google Maps</Label>
                <Input
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  disabled={!isEditing}
                  placeholder="https://maps.google.com/..."
                />
              </div>
            </CardContent>
          </Card>

          {isEditing && (
            <div className="sticky bottom-4 z-20 flex flex-col-reverse gap-2 rounded-2xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur-sm sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => {
                  hydrateForm(userData);
                  setIsEditing(false);
                }}
                className="min-h-10 text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="min-h-10 bg-primary px-6 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save className="mr-1.5 size-4" />
                    Simpan Perubahan Profil
                  </>
                )}
              </Button>
            </div>
          )}
        </form>

        {/* Enrolled / Historical Programs */}
        <Card className="border-border">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="size-4 text-chart-3" />
              Riwayat &amp; Program Berjalan ({accesses.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Daftar akses belajar siswa. Status <em>Suspend</em> mencabut akses aktif sementara; <em>Soft Delete</em> tetap mempertahankan riwayat ini.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {accesses.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Pengguna ini belum memiliki riwayat akses program.
              </p>
            ) : (
              <div className="divide-y divide-border/70 rounded-xl border border-border">
                {accesses.map((acc) => {
                  const s = String(acc.status || '').toUpperCase();
                  return (
                    <div
                      key={acc.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {acc.program_title || `Program #${acc.program_id}`}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Sumber: {acc.source_type || '-'} · Aktif s.d. {formatDate(acc.ends_at)}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px] font-semibold',
                          s === 'ACTIVE'
                            ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                            : s === 'SUSPENDED'
                              ? 'border-destructive/40 bg-destructive/10 text-destructive'
                              : 'border-border bg-muted/50 text-muted-foreground'
                        )}
                      >
                        {s === 'ACTIVE' && <CheckCircle2 className="mr-1 size-3" />}
                        {s}
                        {acc.suspended_by_user_status ? ' (Suspend Akun)' : ''}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Status Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>Ubah Status Pengguna</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Pilih status baru untuk <strong>{userData.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 py-2">
            {(['active', 'suspend', 'non_active'] as UserAccountStatus[]).map((option) => {
              const meta = getStatusMeta(option);
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setPendingStatus(option)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                    pendingStatus === option
                      ? 'border-chart-2 bg-chart-2/10'
                      : 'border-border bg-background hover:bg-muted/35'
                  )}
                >
                  <Badge variant="outline" className={cn('mt-0.5 shrink-0 text-[10px]', meta.badgeClass)}>
                    {meta.label}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{meta.description}</span>
                </button>
              );
            })}
            {pendingStatus === 'suspend' && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  Akses belajar program aktif ({userData.active_programs_count ?? 0} program) akan dipaksa dicabut sementara.
                </span>
              </div>
            )}
          </div>
          <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={updatingStatus} onClick={() => setStatusDialogOpen(false)}>
              Batal
            </Button>
            <Button
              variant={pendingStatus === 'suspend' ? 'destructive' : 'default'}
              disabled={updatingStatus}
              onClick={() => void handleConfirmStatus()}
            >
              {updatingStatus && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Simpan Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Verify Dialog */}
      <Dialog open={verifyDialogOpen} onOpenChange={setVerifyDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-chart-3" />
              {currentlyVerified ? 'Buka Kunci Verifikasi?' : 'Verificate & Kunci Profil?'}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              {currentlyVerified
                ? 'User akan dapat kembali mengubah isian data tambahan di profilnya.'
                : 'Seluruh isian data tambahan di profil user akan dikunci.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={updatingVerify} onClick={() => setVerifyDialogOpen(false)}>
              Batal
            </Button>
            <Button
              disabled={updatingVerify}
              onClick={() => void handleConfirmVerify()}
              className={cn(!currentlyVerified && 'bg-chart-3 text-white hover:bg-chart-3/90')}
            >
              {updatingVerify && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {currentlyVerified ? 'Ubah ke Unverificate' : 'Ya, Verificate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription className="text-xs">
              Reset kata sandi untuk <strong>{userData.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmResetPassword} className="space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => {
                  setResetUseDefault(true);
                  setResetPassword('12345678');
                }}
                className={cn(
                  'rounded-lg py-2 text-xs font-semibold',
                  resetUseDefault ? 'bg-chart-2 text-white' : 'text-muted-foreground'
                )}
              >
                Default 12345678
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetUseDefault(false);
                  setResetPassword('');
                }}
                className={cn(
                  'rounded-lg py-2 text-xs font-semibold',
                  !resetUseDefault ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                )}
              >
                Kustom
              </button>
            </div>
            {!resetUseDefault && (
              <div className="relative">
                <Input
                  type={showResetPassword ? 'text' : 'password'}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  minLength={8}
                  required
                  placeholder="Minimal 8 karakter"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {showResetPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            )}
            <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setResetDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={resettingPassword}>
                {resettingPassword && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                Reset Password
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Soft Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-5 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>Hapus Pengguna (Soft Delete)?</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Akun <strong>{userData.name}</strong> akan diarsipkan. Data riwayat program, order, dan sertifikat siswa tetap tersimpan aman.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteDialogOpen(false)}>
              Batal
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void handleConfirmDelete()}>
              {deleting && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Ya, Soft Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminUserDetailPage() {
  return (
    <ProtectedRoute>
      <AdminUserProfileContent />
    </ProtectedRoute>
  );
}
