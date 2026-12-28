'use client';

import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from '@/components/ui/glass-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { apiClient } from '@/lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Lock,
  Plus,
  Save,
  RotateCcw,
  Check,
  Search,
  ChevronDown,
  ChevronUp,
  List,
  Loader2,
  X,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react';
import { RoleForm } from './form';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/utils';

type Role = {
  id: number;
  name: string;
  guard_name?: string;
  permissions: { id?: number; name: string }[];
};

type Permission = {
  id: number;
  name: string;
  guard_name?: string;
};

type PermFilter = 'all' | 'active' | 'inactive';

function getCategoryName(permName: string): string {
  const lower = permName.toLowerCase();
  if (lower.includes('dashboard')) return 'Dashboard';
  if (lower.includes('user')) return 'Users';
  if (lower.includes('branch') && !lower.includes('dashboard')) return 'Branches';
  if (lower.includes('activit')) return 'Activities';
  if (lower.includes('setting')) return 'Settings';
  if (lower.includes('menu')) return 'Menus';
  if (lower.includes('role')) return 'Roles';
  if (lower.includes('permission')) return 'Permissions';
  if (lower.includes('finance') || lower.includes('wallet') || lower.includes('order')) return 'Finance';
  if (lower.includes('student') || lower.includes('learning') || lower.includes('program')) return 'Learning';
  if (lower.includes('store') || lower.includes('catalog')) return 'Store';
  if (lower.includes('cms')) return 'Content & CMS';
  if (lower.includes('profile')) return 'Profile';
  return 'General';
}

function formatRoleLabel(name: string): string {
  return name.replace(/_/g, ' ');
}

export default function RolesPermissionsView() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [newRoleName, setNewRoleName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedRolePerms, setSelectedRolePerms] = useState<Set<string>>(new Set());
  const [activeGuard, setActiveGuard] = useState<string>('web');

  // Dialog states
  const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);
  const [isRolePickerOpen, setIsRolePickerOpen] = useState(false);

  // Search, filter & collapsible UX states
  const [roleSearch, setRoleSearch] = useState('');
  const [permSearch, setPermSearch] = useState('');
  const [permFilter, setPermFilter] = useState<PermFilter>('all');
  const [statsOpen, setStatsOpen] = useState(false);
  const [isMobileRolesOpen, setIsMobileRolesOpen] = useState(true);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [hasInitExpanded, setHasInitExpanded] = useState(false);

  const loadData = useCallback(
    async (selectRoleName?: string) => {
      setIsLoading(true);
      try {
        const [rolesRes, permsRes] = await Promise.all([
          apiClient.admin.roles.list(),
          apiClient.admin.roles.permissions.list(),
        ]);
        const loadedRoles = (rolesRes.data || []) as Role[];
        const loadedPerms = (permsRes.data || []) as Permission[];
        setRoles(loadedRoles);
        setPermissions(loadedPerms);

        if (selectRoleName) {
          const created = loadedRoles.find(
            (r) => r.name.toLowerCase() === selectRoleName.toLowerCase()
          );
          if (created) {
            setActiveGuard(created.guard_name || 'web');
            setSelectedRoleId(created.id);
            return;
          }
        }

        setSelectedRoleId((prev) => {
          if (prev && loadedRoles.some((r) => r.id === prev)) return prev;
          const guardRoles = loadedRoles.filter((r) => (r.guard_name || 'web') === activeGuard);
          if (guardRoles.length > 0) return guardRoles[0].id;
          return loadedRoles.length > 0 ? loadedRoles[0].id : null;
        });
      } catch (error) {
        alertActions.error(
          'Gagal memuat data role',
          getErrorMessage(error, 'Tidak dapat mengambil daftar role & permission.')
        );
      } finally {
        setIsLoading(false);
      }
    },
    [activeGuard]
  );

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const guardRoles = useMemo(
    () => roles.filter((r) => (r.guard_name || 'web') === activeGuard),
    [roles, activeGuard]
  );

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return guardRoles;
    return guardRoles.filter(
      (r) => r.name.toLowerCase().includes(q) || formatRoleLabel(r.name).toLowerCase().includes(q)
    );
  }, [guardRoles, roleSearch]);

  const guardPermissions = useMemo(
    () => permissions.filter((p) => (p.guard_name || 'web') === activeGuard),
    [permissions, activeGuard]
  );

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const savedPermSet = useMemo(
    () => new Set((selectedRole?.permissions || []).map((p) => p.name)),
    [selectedRole]
  );

  useEffect(() => {
    setSelectedRolePerms(new Set(savedPermSet));
  }, [savedPermSet]);

  const dirtyCount = useMemo(() => {
    if (!selectedRole) return 0;
    let diff = 0;
    selectedRolePerms.forEach((p) => {
      if (!savedPermSet.has(p)) diff += 1;
    });
    savedPermSet.forEach((p) => {
      if (!selectedRolePerms.has(p)) diff += 1;
    });
    return diff;
  }, [selectedRole, selectedRolePerms, savedPermSet]);

  const isDirty = dirtyCount > 0;

  const groupedPermissions = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const groups: Record<string, Permission[]> = {};

    guardPermissions.forEach((p) => {
      const cat = getCategoryName(p.name);
      const checked = selectedRolePerms.has(p.name);

      if (permFilter === 'active' && !checked) return;
      if (permFilter === 'inactive' && checked) return;
      if (q && !p.name.toLowerCase().includes(q) && !cat.toLowerCase().includes(q)) return;

      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(p);
    });

    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [guardPermissions, permSearch, permFilter, selectedRolePerms]);

  const allCategoryKeys = useMemo(() => {
    const cats = new Set<string>();
    guardPermissions.forEach((p) => cats.add(getCategoryName(p.name)));
    return Array.from(cats).sort((a, b) => a.localeCompare(b));
  }, [guardPermissions]);

  // Default accordion state: first category open on mobile, all open on desktop
  useEffect(() => {
    if (allCategoryKeys.length === 0 || hasInitExpanded) return;
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setExpandedCategories(new Set([allCategoryKeys[0]]));
    } else {
      setExpandedCategories(new Set(allCategoryKeys));
    }
    setHasInitExpanded(true);
  }, [allCategoryKeys, hasInitExpanded]);

  const allVisibleExpanded = useMemo(() => {
    if (groupedPermissions.length === 0) return false;
    return groupedPermissions.every(([cat]) => expandedCategories.has(cat));
  }, [groupedPermissions, expandedCategories]);

  const toggleCategoryExpand = (cat: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const toggleExpandAll = () => {
    if (allVisibleExpanded) {
      setExpandedCategories(new Set());
    } else {
      setExpandedCategories(new Set(groupedPermissions.map(([cat]) => cat)));
    }
  };

  const togglePermission = (permName: string) => {
    setSelectedRolePerms((prev) => {
      const next = new Set(prev);
      if (next.has(permName)) next.delete(permName);
      else next.add(permName);
      return next;
    });
  };

  const toggleAllGroup = (groupPerms: Permission[]) => {
    setSelectedRolePerms((prev) => {
      const next = new Set(prev);
      const allSelected = groupPerms.every((p) => next.has(p.name));
      groupPerms.forEach((p) => {
        if (allSelected) next.delete(p.name);
        else next.add(p.name);
      });
      return next;
    });
  };

  const resetChanges = () => {
    setSelectedRolePerms(new Set(savedPermSet));
  };

  const handleGuardChange = (val: string) => {
    setActiveGuard(val);
    setRoleSearch('');
    const nextGuardRoles = roles.filter((r) => (r.guard_name || 'web') === val);
    setSelectedRoleId(nextGuardRoles.length > 0 ? nextGuardRoles[0].id : null);
    setHasInitExpanded(false);
  };

  const savePermissions = async () => {
    if (!selectedRole) return;
    setIsSaving(true);
    try {
      await apiClient.admin.roles.update(selectedRole.id, {
        permissions: Array.from(selectedRolePerms),
      });
      await loadData();
      alertActions.success(
        'Permission berhasil diperbarui',
        `Hak akses role ${selectedRole.name} berhasil disimpan.`
      );
    } catch (error) {
      alertActions.error(
        'Gagal memperbarui permission',
        getErrorMessage(error, `Hak akses role ${selectedRole.name} gagal disimpan.`)
      );
    } finally {
      setIsSaving(false);
    }
  };

  const createRole = async () => {
    if (!newRoleName.trim()) {
      alertActions.error('Nama role diperlukan', 'Masukkan nama role sebelum menyimpan.');
      return;
    }
    const roleName = newRoleName.trim();
    setIsSaving(true);
    try {
      await apiClient.admin.roles.create({ name: roleName });
      setNewRoleName('');
      setIsAddRoleOpen(false);
      await loadData(roleName);
      alertActions.success('Role berhasil ditambahkan', `Role ${roleName} berhasil dibuat.`);
    } catch (error) {
      alertActions.error(
        'Gagal menambahkan role',
        getErrorMessage(error, `Role ${roleName} gagal dibuat.`)
      );
    } finally {
      setIsSaving(false);
    }
  };

  const selectedCount = selectedRolePerms.size;
  const totalGuardPerms = guardPermissions.length;
  const progressPct = totalGuardPerms > 0 ? Math.round((selectedCount / totalGuardPerms) * 100) : 0;

  return (
    <div className={cn('space-y-4 sm:space-y-6', isDirty && 'pb-24 sm:pb-6')}>
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Roles &amp; Permissions
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Kelola level akses dan hak izin sistem secara cepat.
          </p>
        </div>

        <Dialog open={isAddRoleOpen} onOpenChange={setIsAddRoleOpen}>
          <DialogTrigger asChild>
            <Button className="min-h-11 w-full bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90 sm:min-h-10 sm:w-auto">
              <Plus className="mr-2 size-4" />
              <span>Tambah Role Baru</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[calc(100vw-2rem)] max-h-[85dvh] overflow-y-auto rounded-2xl border border-border bg-card p-5 sm:max-w-md sm:rounded-xl">
            <DialogHeader className="text-left pr-6">
              <DialogTitle className="text-foreground">Tambah Role Baru</DialogTitle>
              <DialogDescription className="text-xs sm:text-sm">
                Buat peran akses baru untuk mengatur permission pengguna.
              </DialogDescription>
            </DialogHeader>
            <RoleForm
              newRoleName={newRoleName}
              setNewRoleName={setNewRoleName}
              createRole={createRole}
              isLoading={isSaving}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Collapsible Compact KPI Strip */}
      <div className="overflow-hidden rounded-2xl border border-chart-2/30 bg-card shadow-sm">
        <button
          type="button"
          onClick={() => setStatsOpen((prev) => !prev)}
          aria-expanded={statsOpen}
          className="flex w-full items-center justify-between gap-3 bg-chart-2/10 px-4 py-2.5 text-left transition-colors hover:bg-chart-2/15"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Shield className="size-4 shrink-0 text-chart-2" />
            <span className="truncate text-xs font-semibold text-foreground sm:text-sm">
              Ringkasan Akses
            </span>
            <Badge
              variant="outline"
              className="border-chart-2/35 bg-background/80 text-[10px] font-semibold text-chart-2 tabular-nums"
            >
              {roles.length} Role · {totalGuardPerms} Izin
            </Badge>
          </div>
          {statsOpen ? (
            <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          )}
        </button>
        <AnimatePresence initial={false}>
          {statsOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-3 gap-2 border-t border-border/70 p-3 sm:gap-3 sm:p-4">
                <div className="rounded-xl border border-chart-2/25 bg-chart-2/5 p-2.5 sm:p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
                    Total Role
                  </p>
                  <p className="mt-1 text-lg font-bold text-chart-2 tabular-nums sm:text-2xl">
                    {guardRoles.length}
                  </p>
                </div>
                <div className="rounded-xl border border-chart-3/25 bg-chart-3/5 p-2.5 sm:p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
                    Izin Aktif
                  </p>
                  <p className="mt-1 text-lg font-bold text-chart-3 tabular-nums sm:text-2xl">
                    {selectedCount}
                  </p>
                </div>
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-2.5 sm:p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
                    Kategori
                  </p>
                  <p className="mt-1 text-lg font-bold text-primary tabular-nums sm:text-2xl">
                    {allCategoryKeys.length}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* MOBILE Role Directory Card (< md) — Structured collapsible vertical list */}
      <div className="overflow-hidden rounded-2xl border border-chart-2/30 bg-card shadow-sm md:hidden">
        <div className="flex items-center justify-between gap-2 bg-chart-2/10 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => setIsMobileRolesOpen((prev) => !prev)}
            aria-expanded={isMobileRolesOpen}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <Shield className="size-4 shrink-0 text-chart-2" />
            <span className="truncate text-xs font-semibold text-foreground">
              Daftar Role
            </span>
            <Badge
              variant="outline"
              className="shrink-0 border-chart-2/35 bg-background/80 px-1.5 py-0 text-[10px] font-semibold text-chart-2 tabular-nums"
            >
              {guardRoles.length}
            </Badge>
            {isMobileRolesOpen ? (
              <ChevronUp className="ml-auto size-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
            )}
          </button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsRolePickerOpen(true)}
            className="h-8 shrink-0 gap-1.5 rounded-lg border-chart-2/35 bg-background/90 px-2.5 text-[11px] font-semibold text-foreground hover:bg-chart-2/10"
          >
            <List className="size-3.5 text-chart-2" />
            Semua
          </Button>
        </div>

        {/* Compact Active Role Bar when collapsed */}
        {!isMobileRolesOpen && selectedRole && (
          <button
            type="button"
            onClick={() => setIsMobileRolesOpen(true)}
            className="flex w-full items-center justify-between gap-3 border-t border-border/70 px-3.5 py-3 text-left transition-colors hover:bg-muted/40"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Shield className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold capitalize text-foreground">
                  {formatRoleLabel(selectedRole.name)}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        progressPct === 100 ? 'bg-chart-3' : 'bg-chart-2'
                      )}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-muted-foreground tabular-nums">
                    {selectedCount}/{totalGuardPerms}
                  </span>
                </div>
              </div>
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-primary">Ganti</span>
          </button>
        )}

        <AnimatePresence initial={false}>
          {isMobileRolesOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="space-y-3 border-t border-border/70 p-3">
                <div className="flex flex-col gap-2.5">
                  <Tabs value={activeGuard} onValueChange={handleGuardChange} className="w-full">
                    <TabsList className="grid h-9 w-full grid-cols-2 border border-border bg-muted">
                      <TabsTrigger
                        value="web"
                        className="text-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                      >
                        Akses Web
                      </TabsTrigger>
                      <TabsTrigger
                        value="sanctum"
                        className="text-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                      >
                        Akses API
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={roleSearch}
                      onChange={(e) => setRoleSearch(e.target.value)}
                      placeholder="Cari nama role..."
                      className="h-9 rounded-xl bg-background pl-8 pr-8 text-xs"
                    />
                    {roleSearch && (
                      <button
                        type="button"
                        aria-label="Hapus pencarian role"
                        onClick={() => setRoleSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Vertical structured role rows */}
                {filteredRoles.length > 0 ? (
                  <div className="max-h-60 divide-y divide-border/60 overflow-y-auto rounded-xl border border-border bg-background">
                    {filteredRoles.map((r) => {
                      const active = selectedRoleId === r.id;
                      const permCount = r.permissions?.length ?? 0;
                      const pct =
                        totalGuardPerms > 0
                          ? Math.min(100, Math.round((permCount / totalGuardPerms) * 100))
                          : 0;

                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setSelectedRoleId(r.id)}
                          aria-pressed={active}
                          className={cn(
                            'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors active:bg-muted/70',
                            active
                              ? 'bg-primary/10 text-primary'
                              : 'bg-background text-foreground hover:bg-muted/40'
                          )}
                        >
                          <span
                            className={cn(
                              'flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors',
                              active
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-chart-2/25 bg-chart-2/10 text-chart-2'
                            )}
                          >
                            <Shield className="size-4" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold capitalize leading-tight">
                              {formatRoleLabel(r.name)}
                            </p>
                            <div className="mt-1.5 flex items-center gap-2">
                              <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                                <div
                                  className={cn(
                                    'h-full rounded-full transition-all duration-300',
                                    pct === 100 ? 'bg-chart-3' : 'bg-chart-2'
                                  )}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                'px-1.5 py-0 text-[10px] font-semibold tabular-nums',
                                active
                                  ? 'border-primary/35 bg-background text-primary'
                                  : pct === 100
                                    ? 'border-chart-3/35 bg-chart-3/10 text-chart-3'
                                    : 'border-border bg-muted/40 text-muted-foreground'
                              )}
                            >
                              {permCount}/{totalGuardPerms}
                            </Badge>
                            {active && <Check className="size-4 shrink-0 text-primary" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border bg-background/60 px-3 py-6 text-center text-xs text-muted-foreground">
                    {guardRoles.length === 0
                      ? 'Tidak ada role pada platform ini.'
                      : 'Role tidak ditemukan.'}
                  </div>
                )}

                {guardRoles.length > 0 && (
                  <p className="px-0.5 text-[11px] text-muted-foreground">
                    Menampilkan <span className="font-semibold text-foreground tabular-nums">{filteredRoles.length}</span> dari{' '}
                    <span className="font-semibold text-foreground tabular-nums">{guardRoles.length}</span> role
                    {filteredRoles.length > 4 ? ' · gulir untuk melihat lainnya' : ''}.
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Content Grid (Desktop 2-col, Mobile focused on Permissions) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:gap-6">
        {/* Desktop Role Sidebar */}
        <div className="hidden md:col-span-4 md:block lg:col-span-3">
          <GlassCard className="sticky top-20 overflow-hidden border-chart-2/30">
            <GlassCardHeader className="border-b border-border bg-chart-2/10 pb-3">
              <GlassCardTitle className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <Shield className="size-4 text-chart-2" />
                  Daftar Role
                </span>
                <Badge variant="outline" className="border-chart-2/35 bg-background text-[10px] text-chart-2 tabular-nums">
                  {guardRoles.length}
                </Badge>
              </GlassCardTitle>
            </GlassCardHeader>
            <GlassCardContent className="space-y-3 p-4">
              <Tabs value={activeGuard} onValueChange={handleGuardChange} className="w-full">
                <TabsList className="grid w-full grid-cols-2 border border-border bg-muted">
                  <TabsTrigger
                    value="web"
                    className="text-xs data-[state=active]:bg-background data-[state=active]:text-foreground"
                  >
                    Akses Web
                  </TabsTrigger>
                  <TabsTrigger
                    value="sanctum"
                    className="text-xs data-[state=active]:bg-background data-[state=active]:text-foreground"
                  >
                    Akses API
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={roleSearch}
                  onChange={(e) => setRoleSearch(e.target.value)}
                  placeholder="Cari role..."
                  className="h-9 bg-background pl-8 pr-7 text-xs"
                />
                {roleSearch && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian role"
                    onClick={() => setRoleSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <div className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-0.5">
                {filteredRoles.map((r) => {
                  const active = selectedRoleId === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRoleId(r.id)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition-all',
                        active
                          ? 'border-primary/45 bg-primary/10 font-semibold text-primary shadow-sm'
                          : 'border-border bg-card text-foreground hover:bg-muted'
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Shield
                          className={cn('size-3.5 shrink-0', active ? 'text-primary' : 'text-muted-foreground')}
                        />
                        <span className="truncate capitalize">{formatRoleLabel(r.name)}</span>
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          'shrink-0 px-1.5 py-0 text-[10px] tabular-nums',
                          active ? 'border-primary/30 bg-background text-primary' : 'text-muted-foreground'
                        )}
                      >
                        {r.permissions?.length ?? 0}
                      </Badge>
                    </button>
                  );
                })}
                {filteredRoles.length === 0 && (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    Role tidak ditemukan.
                  </div>
                )}
              </div>
            </GlassCardContent>
          </GlassCard>
        </div>

        {/* Permissions Panel */}
        <div className="md:col-span-8 lg:col-span-9">
          <GlassCard className="overflow-hidden border-border">
            <GlassCardHeader className="border-b border-border bg-muted/30 px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex items-center justify-between gap-2">
                <GlassCardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Lock className="size-4 text-primary sm:size-5" />
                  <span>Pengaturan Permission</span>
                </GlassCardTitle>
                {isDirty && (
                  <Badge
                    variant="outline"
                    className="border-chart-4/45 bg-chart-4/10 text-[10px] font-semibold text-chart-4 tabular-nums sm:text-xs"
                  >
                    {dirtyCount} belum disimpan
                  </Badge>
                )}
              </div>
            </GlassCardHeader>

            <GlassCardContent className="p-3.5 sm:p-6">
              {isLoading && roles.length === 0 ? (
                <div className="flex h-44 flex-col items-center justify-center gap-2 text-muted-foreground">
                  <Loader2 className="size-6 animate-spin text-primary" />
                  <p className="text-xs">Memuat daftar role &amp; permission...</p>
                </div>
              ) : selectedRole ? (
                <div className="space-y-4 sm:space-y-5">
                  {/* Selected Role Summary + Progress */}
                  <div className="rounded-2xl border border-chart-2/30 bg-chart-2/10 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Role Dipilih
                          </span>
                          <Badge
                            variant="outline"
                            className="border-chart-2/35 bg-background px-1.5 py-0 text-[10px] font-semibold uppercase text-chart-2"
                          >
                            {selectedRole.guard_name || activeGuard}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-base font-bold capitalize text-foreground sm:text-lg">
                          {formatRoleLabel(selectedRole.name)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-lg font-bold text-chart-2 tabular-nums sm:text-xl">
                          {selectedCount}
                          <span className="text-xs font-normal text-muted-foreground">
                            /{totalGuardPerms}
                          </span>
                        </p>
                        <p className="text-[10px] text-muted-foreground tabular-nums">
                          {progressPct}% aktif
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-background/80">
                      <div
                        className="h-full rounded-full bg-chart-2 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Permission Search + Filter Pills + Expand/Collapse All */}
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={permSearch}
                        onChange={(e) => setPermSearch(e.target.value)}
                        placeholder="Cari permission atau kategori..."
                        className="h-10 rounded-xl bg-background pl-9 pr-9 text-sm"
                      />
                      {permSearch && (
                        <button
                          type="button"
                          aria-label="Hapus pencarian permission"
                          onClick={() => setPermSearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <X className="size-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { key: 'all', label: 'Semua' },
                            { key: 'active', label: 'Aktif' },
                            { key: 'inactive', label: 'Belum Aktif' },
                          ] as { key: PermFilter; label: string }[]
                        ).map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setPermFilter(item.key)}
                            className={cn(
                              'rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors',
                              permFilter === item.key
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                            )}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>

                      {groupedPermissions.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={toggleExpandAll}
                          className="h-8 px-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                        >
                          {allVisibleExpanded ? (
                            <>
                              <ChevronsDownUp className="mr-1.5 size-3.5" />
                              Tutup Semua
                            </>
                          ) : (
                            <>
                              <ChevronsUpDown className="mr-1.5 size-3.5" />
                              Buka Semua
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Collapsible Permission Category Accordions */}
                  <div className="space-y-3">
                    {groupedPermissions.map(([category, perms]) => {
                      const groupSelectedCount = perms.filter((p) =>
                        selectedRolePerms.has(p.name)
                      ).length;
                      const isAllSelected = groupSelectedCount === perms.length;
                      const isPartial = groupSelectedCount > 0 && !isAllSelected;
                      const isExpanded =
                        permSearch.trim().length > 0 || expandedCategories.has(category);

                      return (
                        <div
                          key={category}
                          className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
                        >
                          <div
                            role="button"
                            tabIndex={0}
                            aria-expanded={isExpanded}
                            onClick={() => toggleCategoryExpand(category)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleCategoryExpand(category);
                              }
                            }}
                            className="flex cursor-pointer items-center justify-between gap-2 bg-muted/40 px-3.5 py-3 transition-colors hover:bg-muted/70 sm:px-4"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {isExpanded ? (
                                <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                              )}
                              <h3 className="truncate text-sm font-semibold text-foreground">
                                {category}
                              </h3>
                              <Badge
                                variant="outline"
                                className={cn(
                                  'shrink-0 px-1.5 py-0 text-[10px] font-semibold tabular-nums',
                                  isAllSelected
                                    ? 'border-chart-3/40 bg-chart-3/15 text-chart-3'
                                    : isPartial
                                      ? 'border-chart-4/40 bg-chart-4/15 text-chart-4'
                                      : 'border-border bg-background text-muted-foreground'
                                )}
                              >
                                {groupSelectedCount}/{perms.length}
                              </Badge>
                            </div>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleAllGroup(perms);
                              }}
                              className="h-7 shrink-0 rounded-lg px-2 text-[11px] font-semibold text-primary hover:bg-primary/10 hover:text-primary"
                            >
                              {isAllSelected ? 'Hapus Semua' : 'Pilih Semua'}
                            </Button>
                          </div>

                          <AnimatePresence initial={false}>
                            {isExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.16 }}
                                className="overflow-hidden"
                              >
                                <div className="grid grid-cols-1 gap-2 border-t border-border/70 p-3 sm:grid-cols-2 sm:gap-2.5 sm:p-4 xl:grid-cols-3">
                                  {perms.map((p) => {
                                    const checked = selectedRolePerms.has(p.name);
                                    return (
                                      <label
                                        key={p.id}
                                        className={cn(
                                          'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors active:scale-[0.99]',
                                          checked
                                            ? 'border-chart-3/45 bg-chart-3/10 text-foreground'
                                            : 'border-border bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                                        )}
                                      >
                                        <span
                                          className={cn(
                                            'flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                                            checked
                                              ? 'border-chart-3 bg-chart-3 text-white'
                                              : 'border-input bg-card'
                                          )}
                                        >
                                          {checked && <Check className="size-3.5 stroke-[3]" />}
                                        </span>
                                        <input
                                          type="checkbox"
                                          className="sr-only"
                                          checked={checked}
                                          onChange={() => togglePermission(p.name)}
                                        />
                                        <span className="min-w-0 flex-1 break-words text-xs font-medium leading-snug sm:text-[13px]">
                                          {p.name}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}

                    {groupedPermissions.length === 0 && (
                      <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-4 py-10 text-center">
                        <Lock className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                        <p className="text-sm font-medium text-foreground">
                          Permission tidak ditemukan
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Coba ubah kata kunci pencarian atau filter status izin.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Desktop Footer Actions */}
                  <div className="hidden items-center justify-between gap-3 border-t border-border pt-4 sm:flex">
                    <p className="text-xs text-muted-foreground">
                      {isDirty ? (
                        <span className="font-medium text-chart-4">
                          {dirtyCount} perubahan belum disimpan
                        </span>
                      ) : (
                        'Semua perubahan sudah tersimpan.'
                      )}
                    </p>
                    <div className="flex items-center gap-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={resetChanges}
                        disabled={!isDirty || isSaving}
                        className="min-h-10 border-border bg-card text-xs text-foreground hover:bg-muted"
                      >
                        <RotateCcw className="mr-2 size-4" />
                        Reset
                      </Button>
                      <Button
                        type="button"
                        onClick={savePermissions}
                        disabled={isSaving || !isDirty}
                        className="min-h-10 bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                      >
                        {isSaving ? (
                          <Loader2 className="mr-2 size-4 animate-spin" />
                        ) : (
                          <Save className="mr-2 size-4" />
                        )}
                        Simpan Perubahan
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-56 flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Shield className="size-12 text-muted-foreground/30" />
                  <p className="text-sm">Pilih role untuk mengelola permission</p>
                </div>
              )}
            </GlassCardContent>
          </GlassCard>
        </div>
      </div>

      {/* Mobile Sticky Save Bar — floats cleanly only when there are unsaved changes */}
      <AnimatePresence>
        {selectedRole && isDirty && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-4 left-3 right-3 z-40 rounded-2xl border border-chart-4/45 bg-card/98 p-3 shadow-2xl backdrop-blur-md sm:hidden"
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-foreground">
                  {dirtyCount} perubahan
                </p>
                <p className="truncate text-[10px] capitalize text-muted-foreground">
                  Role: {formatRoleLabel(selectedRole.name)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetChanges}
                  disabled={isSaving}
                  className="h-9 rounded-xl px-3 text-xs"
                >
                  <RotateCcw className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={savePermissions}
                  disabled={isSaving}
                  className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  {isSaving ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <Save className="mr-1.5 size-3.5" />
                  )}
                  Simpan
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Full Role Picker Dialog */}
      <Dialog open={isRolePickerOpen} onOpenChange={setIsRolePickerOpen}>
        <DialogContent className="flex max-h-[85dvh] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 sm:max-w-md">
          <DialogHeader className="shrink-0 border-b border-border bg-chart-2/10 px-5 pb-3 pt-5 pr-12 text-left">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Shield className="size-4 text-chart-2" />
              Daftar Role ({guardRoles.length})
            </DialogTitle>
            <DialogDescription className="text-xs">
              Pilih role untuk mengatur hak izin pada platform{' '}
              {activeGuard === 'web' ? 'Akses Web' : 'Akses API'}.
            </DialogDescription>
          </DialogHeader>

          <div className="shrink-0 space-y-2.5 border-b border-border/70 px-4 py-3">
            <Tabs value={activeGuard} onValueChange={handleGuardChange} className="w-full">
              <TabsList className="grid h-9 w-full grid-cols-2 border border-border bg-muted">
                <TabsTrigger
                  value="web"
                  className="text-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  Akses Web
                </TabsTrigger>
                <TabsTrigger
                  value="sanctum"
                  className="text-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  Akses API
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={roleSearch}
                onChange={(e) => setRoleSearch(e.target.value)}
                placeholder="Cari nama role..."
                className="h-10 rounded-xl bg-background pl-9 pr-8 text-sm"
              />
              {roleSearch && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => setRoleSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {filteredRoles.length > 0 ? (
              <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-background">
                {filteredRoles.map((r) => {
                  const active = selectedRoleId === r.id;
                  const permCount = r.permissions?.length ?? 0;
                  const pct =
                    totalGuardPerms > 0
                      ? Math.min(100, Math.round((permCount / totalGuardPerms) * 100))
                      : 0;

                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setSelectedRoleId(r.id);
                        setIsRolePickerOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors active:bg-muted/70',
                        active
                          ? 'bg-primary/10 text-primary'
                          : 'bg-background text-foreground hover:bg-muted/40'
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-9 shrink-0 items-center justify-center rounded-lg border',
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-chart-2/25 bg-chart-2/10 text-chart-2'
                        )}
                      >
                        <Shield className="size-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold capitalize leading-tight">
                          {formatRoleLabel(r.name)}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all duration-300',
                                pct === 100 ? 'bg-chart-3' : 'bg-chart-2'
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                            {pct}%
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[11px] font-semibold tabular-nums',
                            active
                              ? 'border-primary/35 bg-background text-primary'
                              : pct === 100
                                ? 'border-chart-3/35 bg-chart-3/10 text-chart-3'
                                : 'text-muted-foreground'
                          )}
                        >
                          {permCount}/{totalGuardPerms}
                        </Badge>
                        {active && <Check className="size-4 shrink-0 text-primary" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Role tidak ditemukan.
              </p>
            )}
          </div>

          <div className="shrink-0 border-t border-border bg-muted/30 px-4 py-2.5 text-center text-[11px] text-muted-foreground">
            Menampilkan <span className="font-semibold text-foreground tabular-nums">{filteredRoles.length}</span> dari{' '}
            <span className="font-semibold text-foreground tabular-nums">{guardRoles.length}</span> role
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
