'use client';

import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  Save,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

export type UserAccountStatus = 'active' | 'suspend' | 'non_active';

interface UserFormProps {
  initialData?: any;
  onSubmit: (data: any) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  scopedBranchId?: number | null;
  scopedBranchName?: string | null;
}

interface RoleOption {
  id: number;
  name: string;
  guard_name: string;
}

function formatRoleOption(name: string): string {
  return name.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
}

function normalizeStatusValue(value?: string | null): UserAccountStatus {
  const s = String(value || 'active').toLowerCase().trim();
  if (s === 'suspend' || s === 'suspended') return 'suspend';
  if (s === 'non_active' || s === 'nonactive' || s === 'non-active' || s === 'inactive') {
    return 'non_active';
  }
  return 'active';
}

export function UserForm({
  initialData,
  onSubmit,
  onCancel,
  isLoading,
  scopedBranchId = null,
  scopedBranchName = null,
}: UserFormProps) {
  const isEdit = Boolean(initialData);
  const [name, setName] = useState(initialData?.name || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [useDefaultPassword, setUseDefaultPassword] = useState(!isEdit);
  const [password, setPassword] = useState(!isEdit ? '12345678' : '');
  const [showPassword, setShowPassword] = useState(false);

  const initialRole =
    initialData?.roles?.find((item: RoleOption) => item.guard_name === 'web') ??
    initialData?.roles?.[0];
  const [role, setRole] = useState(
    typeof initialRole === 'string' ? initialRole : initialRole?.name || ''
  );

  const initialBranch = scopedBranchId
    ? String(scopedBranchId)
    : initialData?.branch?.id?.toString() ||
      (initialData?.branch_id ? String(initialData.branch_id) : 'none');
  const [branchId, setBranchId] = useState<string>(initialBranch);

  const [status, setStatus] = useState<UserAccountStatus>(
    normalizeStatusValue(initialData?.status)
  );
  const [isVerified, setIsVerified] = useState<boolean>(
    Boolean(initialData?.is_verified || initialData?.profile_verified_at)
  );

  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(true);

  useEffect(() => {
    let active = true;
    const loadMetadata = async () => {
      try {
        const [rolesRes, branchesRes] = await Promise.all([
          apiClient.admin.roles.list({ guard_name: 'web' }),
          apiClient.admin.branches.list(),
        ]);
        if (active) {
          if (rolesRes.success && rolesRes.data) {
            const uniqueRoles = Array.from(
              new Map(
                (rolesRes.data as RoleOption[])
                  .filter((item) => (item.guard_name || 'web') === 'web')
                  .map((item) => [item.name, item])
              ).values()
            );
            setRoles(uniqueRoles);
          }
          if (branchesRes.success && branchesRes.data) {
            setBranches(branchesRes.data);
          }
        }
      } catch (err) {
        console.error('Failed to load roles or branches:', err);
      } finally {
        if (active) {
          setIsLoadingMetadata(false);
        }
      }
    };
    void loadMetadata();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!role && roles.length > 0) {
      const defaultRole = roles.find((r) => r.name === 'member') || roles.find((r) => r.name === 'student') || roles[0];
      setRole(defaultRole?.name || '');
    }
  }, [roles, role]);

  const handleToggleDefaultPassword = (useDefault: boolean) => {
    setUseDefaultPassword(useDefault);
    if (useDefault) {
      setPassword('12345678');
    } else if (password === '12345678') {
      setPassword('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveBranchId = scopedBranchId
      ? scopedBranchId
      : branchId === 'none'
        ? null
        : Number(branchId);

    const payload: any = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      role,
      branch_id: effectiveBranchId,
      status,
      is_verified: isVerified,
    };

    if (!isEdit) {
      payload.use_default_password = useDefaultPassword;
      payload.password = useDefaultPassword ? '12345678' : password;
    } else if (useDefaultPassword) {
      payload.password = '12345678';
    } else if (password.trim()) {
      payload.password = password;
    }

    void onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-1">
      {initialData?.inactive_over_6_months && (
        <div className="flex items-start gap-2.5 rounded-xl border border-chart-4/45 bg-chart-4/10 p-3 text-xs text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-chart-4" />
          <p className="leading-relaxed">
            <strong>Peringatan:</strong> Pengguna ini tercatat tidak login lebih dari 6 bulan
            {initialData?.days_since_last_login
              ? ` (${initialData.days_since_last_login} hari terakhir)`
              : ''}
            . Status <em>Non Active</em> tidak diterapkan otomatis — silakan ubah manual jika diperlukan.
          </p>
        </div>
      )}

      {/* Nama Lengkap */}
      <div className="space-y-1.5">
        <Label htmlFor="user-name" className="text-xs font-medium sm:text-sm">
          Nama Lengkap <span className="text-destructive">*</span>
        </Label>
        <Input
          id="user-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="Masukkan nama lengkap"
          className="h-11 rounded-xl border-input bg-background text-sm text-foreground placeholder:text-muted-foreground sm:h-10 sm:rounded-lg"
        />
      </div>

      {/* Email & WhatsApp */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="user-email" className="text-xs font-medium sm:text-sm">
            Email <span className="text-destructive">*</span>
          </Label>
          <Input
            id="user-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="user@arkanin.my.id"
            className="h-11 rounded-xl border-input bg-background text-sm text-foreground placeholder:text-muted-foreground sm:h-10 sm:rounded-lg"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="user-phone" className="text-xs font-medium sm:text-sm">
            No. WhatsApp
          </Label>
          <Input
            id="user-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0812xxxxxxxx"
            className="h-11 rounded-xl border-input bg-background text-sm tabular-nums text-foreground placeholder:text-muted-foreground sm:h-10 sm:rounded-lg"
          />
        </div>
      </div>

      {/* Kata Sandi (pilihan default 12345678 atau kustom) */}
      <div className="space-y-2 rounded-xl border border-border bg-muted/25 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="user-password" className="flex items-center gap-1.5 text-xs font-semibold sm:text-sm">
            <KeyRound className="size-3.5 text-chart-2" />
            {isEdit ? 'Ubah Kata Sandi (Opsional)' : 'Kata Sandi Akun'}
          </Label>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => handleToggleDefaultPassword(true)}
              className={cn(
                'rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
                useDefaultPassword
                  ? 'bg-chart-2 text-white'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Default 12345678
            </button>
            <button
              type="button"
              onClick={() => handleToggleDefaultPassword(false)}
              className={cn(
                'rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
                !useDefaultPassword
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isEdit ? 'Biarkan / Kustom' : 'Kustom'}
            </button>
          </div>
        </div>

        {useDefaultPassword ? (
          <div className="flex items-center justify-between rounded-lg border border-chart-2/30 bg-chart-2/10 px-3 py-2 text-xs">
            <span className="text-foreground/85">
              Menggunakan kata sandi default:
            </span>
            <code className="rounded bg-background px-2 py-0.5 font-mono font-bold text-chart-2">
              12345678
            </code>
          </div>
        ) : (
          <div className="relative">
            <Input
              id="user-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required={!isEdit && !useDefaultPassword}
              minLength={password.length > 0 ? 8 : undefined}
              placeholder={
                isEdit
                  ? 'Kosongkan jika tidak ingin mengubah kata sandi'
                  : 'Masukkan kata sandi minimal 8 karakter'
              }
              className="h-10 rounded-lg border-input bg-background pr-10 text-sm"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        )}
      </div>

      {/* Role & Cabang */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="user-role" className="text-xs font-medium sm:text-sm">
            Role
          </Label>
          <Select value={role} onValueChange={setRole} disabled={isLoadingMetadata}>
            <SelectTrigger
              id="user-role"
              className="h-11 rounded-xl border-input bg-background text-sm text-foreground sm:h-10 sm:rounded-lg"
            >
              <SelectValue placeholder={isLoadingMetadata ? 'Memuat role...' : 'Pilih Role'} />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground">
              {roles.map((r) => (
                <SelectItem key={`${r.guard_name}:${r.name}`} value={r.name}>
                  {formatRoleOption(r.name)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="user-branch" className="text-xs font-medium sm:text-sm">
            Cabang / Branch
          </Label>
          {scopedBranchId ? (
            <div className="flex h-11 items-center gap-2 rounded-xl border border-border bg-muted/50 px-3 text-sm text-foreground sm:h-10 sm:rounded-lg">
              <Lock className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate font-medium">
                {scopedBranchName || `Cabang #${scopedBranchId}`}
              </span>
            </div>
          ) : (
            <Select value={branchId} onValueChange={setBranchId} disabled={isLoadingMetadata}>
              <SelectTrigger
                id="user-branch"
                className="h-11 rounded-xl border-input bg-background text-sm text-foreground sm:h-10 sm:rounded-lg"
              >
                <SelectValue placeholder={isLoadingMetadata ? 'Memuat cabang...' : 'Pilih Cabang'} />
              </SelectTrigger>
              <SelectContent className="border-border bg-popover text-popover-foreground">
                <SelectItem value="none">Tidak Ada (Global)</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id.toString()}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Status User (3 opsi) & Verifikasi Profil */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="user-status" className="text-xs font-medium sm:text-sm">
            Status User
          </Label>
          <Select value={status} onValueChange={(v) => setStatus(v as UserAccountStatus)}>
            <SelectTrigger
              id="user-status"
              className="h-11 rounded-xl border-input bg-background text-sm text-foreground sm:h-10 sm:rounded-lg"
            >
              <SelectValue placeholder="Pilih status" />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground">
              <SelectItem value="active">Active (Aktif)</SelectItem>
              <SelectItem value="suspend">Suspend (Cabut Akses Belajar)</SelectItem>
              <SelectItem value="non_active">Non Active (&gt;6 Bln Tidak Login)</SelectItem>
            </SelectContent>
          </Select>
          {status === 'suspend' && (
            <p className="text-[11px] leading-snug text-destructive">
              Akses belajar program berjalan milik user ini akan dipaksa dicabut sementara.
            </p>
          )}
          {status === 'non_active' && (
            <p className="text-[11px] leading-snug text-chart-4">
              Digunakan untuk akun yang sudah tidak aktif/login minimal 6 bulan.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium sm:text-sm">Verifikasi Profil</Label>
          <div className="grid h-11 grid-cols-2 gap-1 rounded-xl border border-input bg-muted/40 p-1 sm:h-10 sm:rounded-lg">
            <button
              type="button"
              onClick={() => setIsVerified(false)}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors sm:rounded-md',
                !isVerified
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <LockOpen className="size-3.5" />
              Unverificate
            </button>
            <button
              type="button"
              onClick={() => setIsVerified(true)}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors sm:rounded-md',
                isVerified
                  ? 'bg-chart-3 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Lock className="size-3.5" />
              Verificated
            </button>
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {isVerified
              ? 'Isian data tambahan di halaman profil user akan dikunci.'
              : 'User masih dapat melengkapi atau mengubah data tambahan profil.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
          className="min-h-11 w-full rounded-xl border-border hover:bg-accent hover:text-accent-foreground sm:min-h-10 sm:w-auto sm:rounded-lg"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isLoading || isLoadingMetadata}
          className="min-h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground hover:bg-primary/90 sm:min-h-10 sm:w-auto sm:rounded-lg"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Menyimpan...
            </>
          ) : isEdit ? (
            <>
              <Save className="mr-2 size-4" />
              Simpan Perubahan
            </>
          ) : (
            <>
              <UserPlus className="mr-2 size-4" />
              Simpan User
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
