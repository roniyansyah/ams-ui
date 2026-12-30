'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  PanelsTopLeft,
  LayoutGrid,
  ShoppingBag,
  Bell,
  Settings,
  ShoppingCart,
  User,
  LogOut,
  UserCircle,
  LayoutDashboard,
  Coins,
  Wallet,
  Package,
  HelpCircle,
  Trophy,
  ReceiptText,
  LogIn,
  UserPlus,
  ChevronDown,
  Swords,
  Target,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { apiClient } from '@/lib/api';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { AnimatePresence, motion, useScroll, useMotionValueEvent } from 'framer-motion';
import { ModeToggle } from '../mode-toggle';
import { useMenuStore } from '@/store/useMenuStore';
import { useCartStore } from '@/store/useCartStore';
import { CartDrawer } from '@/components/programs/CartDrawer';
import { cn } from '@/lib/utils';

const iconMap: Record<string, any> = {
  Home: Home,
  PanelsTopLeft: PanelsTopLeft,
  LayoutGrid: LayoutGrid,
  ShoppingBag: ShoppingBag,
  Bell: Bell,
};

// Default desktop navigation items
const DEFAULT_DESKTOP_NAV = [
  { name: 'Beranda', href: '/', icon: Home },
  { name: 'Workspace', href: '/workspace', icon: PanelsTopLeft },
  { name: 'Programs', href: '/programs', icon: LayoutGrid },
  { name: 'Store', href: '/store', icon: ShoppingBag },
];

interface TopBarNavColor {
  inactive: string;
  active: string;
  underline: string;
}

const TOPBAR_PALETTE_SWATCHES: TopBarNavColor[] = [
  {
    inactive: 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
    active: 'bg-primary/10 font-semibold text-primary',
    underline: 'bg-primary',
  },
  {
    inactive: 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
    active: 'bg-chart-2/12 font-semibold text-chart-2',
    underline: 'bg-chart-2',
  },
  {
    inactive: 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
    active: 'bg-chart-3/12 font-semibold text-chart-3',
    underline: 'bg-chart-3',
  },
  {
    inactive: 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
    active: 'bg-chart-4/12 font-semibold text-chart-4',
    underline: 'bg-chart-4',
  },
  {
    inactive: 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
    active: 'bg-chart-5/12 font-semibold text-chart-5',
    underline: 'bg-chart-5',
  },
];

const getTopBarNavColor = (href: string, index: number): TopBarNavColor => {
  if (href === '/' || href.startsWith('/workspace')) return TOPBAR_PALETTE_SWATCHES[0];
  if (href.startsWith('/programs')) return TOPBAR_PALETTE_SWATCHES[1];
  if (href.startsWith('/store')) return TOPBAR_PALETTE_SWATCHES[2];
  if (href.startsWith('/notifications')) return TOPBAR_PALETTE_SWATCHES[3];
  return TOPBAR_PALETTE_SWATCHES[index % TOPBAR_PALETTE_SWATCHES.length];
};

const TopBar = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout, isAuthenticated } = useAuthStore();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [pointsBalance, setPointsBalance] = useState<number | null>(null);
  const [expValue, setExpValue] = useState<number | null>(null);
  const [rankTitle, setRankTitle] = useState<string | null>(null);
  const [nextRankTitle, setNextRankTitle] = useState<string | null>(null);
  const [nextRankMinExp, setNextRankMinExp] = useState<number | null>(null);
  const [rankProgressPct, setRankProgressPct] = useState<number>(0);
  const [activeMission, setActiveMission] = useState<{
    id: number;
    title: string;
    category?: 'daily' | 'weekly' | 'milestone' | 'special';
    progress: number;
    target: number;
    exp_reward: number;
    point_reward?: number;
    can_claim: boolean;
  } | null>(null);
  const [mobileStatsOpen, setMobileStatsOpen] = useState(false);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobilePanelRef = useRef<HTMLDivElement | null>(null);

  const cartItems = useCartStore((s) => s.items);
  const storeCartItems = useCartStore((s) => s.storeItems);
  const setCartOpen = useCartStore((s) => s.setOpen);
  const storeQty = storeCartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartCount = mounted ? cartItems.length + storeQty : 0;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close mobile pull-down panel on route change
  useEffect(() => {
    setMobileStatsOpen(false);
  }, [pathname]);

  // Close mobile pull-down panel on outside pointer or Escape key
  useEffect(() => {
    if (!mobileStatsOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        mobileTriggerRef.current &&
        mobileTriggerRef.current.contains(target)
      ) {
        return;
      }
      if (mobilePanelRef.current && mobilePanelRef.current.contains(target)) {
        return;
      }
      setMobileStatsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileStatsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileStatsOpen]);

  // Fetch wallet, points, and mission/EXP/rank data for authenticated user
  useEffect(() => {
    if (!isAuthenticated) {
      setWalletBalance(null);
      setPointsBalance(null);
      setExpValue(null);
      setRankTitle(null);
      setNextRankTitle(null);
      setNextRankMinExp(null);
      setRankProgressPct(0);
      setActiveMission(null);
      setMobileStatsOpen(false);
      return;
    }

    let active = true;
    Promise.allSettled([
      apiClient.wallet.me(),
      apiClient.points.me(),
      apiClient.missions.me(),
    ]).then(([walletRes, pointsRes, missionsRes]) => {
      if (!active) return;
      if (walletRes.status === 'fulfilled' && walletRes.value?.data) {
        const w = walletRes.value.data;
        const unifiedBalance =
          w.total_balance !== undefined
            ? Number(w.total_balance)
            : Number(w.student_wallet?.balance ?? 0) +
              Number(w.mentor_wallet?.balance ?? 0);
        setWalletBalance(Number.isFinite(unifiedBalance) ? unifiedBalance : 0);
      }
      if (pointsRes.status === 'fulfilled' && typeof pointsRes.value?.data?.balance === 'number') {
        setPointsBalance(pointsRes.value.data.balance);
      }
      if (missionsRes.status === 'fulfilled' && missionsRes.value?.data) {
        const d = missionsRes.value.data;
        setExpValue(typeof d.exp === 'number' ? d.exp : 0);
        setRankTitle(d.current_rank?.title ?? 'Novice');
        setNextRankTitle(d.next_rank?.title ?? null);
        setNextRankMinExp(d.next_rank?.min_exp ?? null);
        setRankProgressPct(typeof d.rank_progress_pct === 'number' ? d.rank_progress_pct : 0);
        setActiveMission(d.active_mission ?? null);
      }
    });

    return () => {
      active = false;
    };
  }, [isAuthenticated, pathname]);

  const formattedWallet = useMemo(() => {
    if (walletBalance === null) return '...';
    return `Rp.${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(walletBalance)}`;
  }, [walletBalance]);

  const formattedWalletCompact = useMemo(() => {
    if (walletBalance === null) return '...';
    const abs = Math.abs(walletBalance);
    const sign = walletBalance < 0 ? '-' : '';
    const formatShort = (value: number, suffix: string) => {
      const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
      const text = Number.isInteger(rounded)
        ? String(rounded)
        : rounded.toLocaleString('id-ID', { maximumFractionDigits: 1 });
      return `${sign}Rp ${text}${suffix}`;
    };
    if (abs >= 1_000_000_000) return formatShort(abs / 1_000_000_000, 'M');
    if (abs >= 1_000_000) return formatShort(abs / 1_000_000, 'jt');
    if (abs >= 1_000) return formatShort(abs / 1_000, 'rb');
    return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
  }, [walletBalance]);

  const formattedPoints = useMemo(() => {
    if (pointsBalance === null) return '...';
    return pointsBalance.toLocaleString('id-ID');
  }, [pointsBalance]);

  const formattedExp = useMemo(() => {
    if (expValue === null) return '...';
    return expValue.toLocaleString('id-ID');
  }, [expValue]);

  const { scrollY } = useScroll();

  // Shared menu store
  const menuCache = useMenuStore((s) => s.cache);
  const fetchMenus = useMenuStore((s) => s.fetchMenus);
  const topbarMenus = menuCache['users:topbar']?.data ?? [];

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const previous = scrollY.getPrevious() || 0;
    if (latest > previous && latest > 150 && !mobileStatsOpen) {
      setHidden(true);
    } else {
      setHidden(false);
    }
    setScrolled(latest > 20);
  });

  const handleLogout = async () => {
    try {
      await logout();
      router.push('/auth/login');
    } catch (error) {
      console.error('Logout failed', error);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  // Fetch menus via shared store
  useEffect(() => {
    fetchMenus('users', 'topbar', { force: true });
  }, [fetchMenus, isAuthenticated]);

  // Derive desktop main nav items (posisi: Beranda, Workspace, Programs, Store)
  const navLinks = useMemo(() => {
    const topLevel = topbarMenus
      .filter((m) => !m.parent_id && m.url !== '/notifications' && m.url !== '/points' && m.url !== '/saldo-dan-points')
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const baseList =
      topLevel.length > 0
        ? topLevel.map((m) => ({
            name: m.name,
            href: m.url,
            icon: iconMap[m.icon || ''] || LayoutGrid,
          }))
        : DEFAULT_DESKTOP_NAV;

    return isAuthenticated
      ? baseList
      : baseList.filter((link) => link.href !== '/workspace');
  }, [topbarMenus, isAuthenticated]);

  const branding = useMemo(() => {
    if (!isAuthenticated || !user) {
      return {
        badge: null,
        title: 'Arkanin',
        subtitle: null,
        accentColor: 'text-primary',
        badgeBg: '',
      };
    }

    const roles = user.roles || [];
    if (roles.includes('superadmin') || roles.includes('super_admin')) {
      return {
        badge: 'AMS',
        title: 'Arkanin',
        subtitle: 'Management System',
        accentColor: 'text-destructive',
        badgeBg: 'border-destructive/30 bg-destructive/12 text-destructive',
      };
    }
    if (roles.includes('admin') || roles.includes('manajer_cabang')) {
      return {
        badge: 'ASA',
        title: 'Arkanin',
        subtitle: 'Super App',
        accentColor: 'text-chart-2',
        badgeBg: 'border-chart-2/35 bg-chart-2/12 text-chart-2',
      };
    }
    if (roles.includes('finance') || roles.includes('keuangan')) {
      return {
        badge: 'ASD',
        title: 'Arkanin',
        subtitle: 'Super Diamond',
        accentColor: 'text-chart-5',
        badgeBg: 'border-chart-5/35 bg-chart-5/12 text-chart-5',
      };
    }
    if (roles.includes('mentor')) {
      return {
        badge: 'A-Team',
        title: 'Arkanin',
        subtitle: 'Mentor Workspace',
        accentColor: 'text-chart-3',
        badgeBg: 'border-chart-3/35 bg-chart-3/12 text-chart-3',
      };
    }

    // Default for students: A+
    return {
      badge: 'A+',
      title: 'Arkanin',
      subtitle: 'Student Plus',
      accentColor: 'text-chart-4',
      badgeBg: 'border-chart-4/35 bg-chart-4/15 text-chart-4',
    };
  }, [isAuthenticated, user]);

  return (
    <motion.header
      variants={{
        visible: { y: 0 },
        hidden: { y: 'calc(-100% - 8px)' },
      }}
      animate={hidden ? 'hidden' : 'visible'}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      className={cn(
        'fixed top-0 z-40 w-full bg-card transition-colors duration-200 md:border-b',
        !isAuthenticated && 'border-b',
        scrolled ? 'border-primary/30' : 'border-primary/20'
      )}
    >
      <div className="relative z-10 mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8">
        {/* Left: Branding Logo */}
        <div className="flex items-center gap-2 sm:gap-3 md:gap-5">
          <Link
            href="/"
            title="Arkanin Education Platform"
            className="group flex items-center gap-2.5 text-lg font-bold tracking-tight sm:text-xl"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary font-serif text-xl font-bold text-primary-foreground transition-colors duration-200 group-hover:bg-primary/90">
              A
            </div>
            <div className="flex flex-col leading-none">
              <div className="flex items-center gap-1.5">
                <span className="tracking-tight text-foreground">Arkanin</span>
                {branding.badge && (
                  <span
                    className={cn(
                      'rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-tight',
                      branding.badgeBg
                    )}
                  >
                    {branding.badge}
                  </span>
                )}
              </div>
              {branding.subtitle && (
                <span className="mt-0.5 hidden text-[10px] font-medium text-muted-foreground sm:block md:hidden xl:block">
                  {branding.subtitle}
                </span>
              )}
            </div>
          </Link>

          {/* Thin vertical divider separating logo from desktop nav */}
          <span
            className="hidden h-5 w-px bg-border md:block"
            aria-hidden="true"
          />

          {/* Desktop Navigation (Opsi 2 + 3): Flat wrapper without stacked border, soft active tint + bottom underline, sliding expand animation with Beranda fallback */}
          <nav className="hidden items-center gap-1 md:flex">
            {(() => {
              const hasMatchedNav = navLinks.some((item) =>
                item.href === '/'
                  ? pathname === '/'
                  : Boolean(pathname?.startsWith(item.href))
              );

              return navLinks.map((link, index) => {
                const isActive =
                  pathname === link.href ||
                  (link.href !== '/' && pathname?.startsWith(link.href));
                const isExpanded =
                  isActive || (!hasMatchedNav && link.href === '/');
                const Icon = link.icon;
                const color = getTopBarNavColor(link.href, index);

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      'group relative flex h-9 select-none items-center overflow-hidden rounded-lg px-2.5 transition-all duration-200 ease-out',
                      isExpanded ? color.active : color.inactive
                    )}
                    aria-label={link.name}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon className="size-[18px] shrink-0 transition-transform duration-300 group-hover:scale-110" />

                    <span
                      className={cn(
                        'transform overflow-hidden whitespace-nowrap text-xs font-semibold transition-all duration-300 ease-out',
                        isExpanded
                          ? 'ml-2 max-w-[140px] translate-x-0 opacity-100'
                          : 'ml-0 max-w-0 -translate-x-1 opacity-0 group-hover:ml-2 group-hover:max-w-[140px] group-hover:translate-x-0 group-hover:opacity-100'
                      )}
                    >
                      {link.name}
                    </span>

                    {isExpanded && (
                      <span
                        className={cn(
                          'absolute bottom-0 left-2.5 right-2.5 h-0.5 rounded-full',
                          color.underline
                        )}
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              });
            })()}
          </nav>
        </div>

        {/* Right side items */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Unified Compact Chip: Rank & Saldo (Desktop) -> opens full Rank, EXP, Saldo, Point & Mission dropdown */}
          {isAuthenticated && (
            <div className="hidden shrink-0 items-center md:flex">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Ringkasan akun: ${rankTitle || 'Rank'}, Saldo ${formattedWallet}, Point ${formattedPoints}`}
                    className={cn(
                      'relative inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      pathname?.startsWith('/missions') || pathname?.startsWith('/saldo-dan-points')
                        ? 'border-primary/40 bg-primary/10 text-foreground'
                        : 'border-border bg-muted/40 text-foreground hover:border-primary/35 hover:bg-muted/70'
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Swords className="size-3.5 shrink-0 text-chart-2" />
                      <span className="max-w-[96px] truncate">{rankTitle || '...'}</span>
                    </span>
                    <span className="hidden h-3.5 w-px bg-border lg:inline" aria-hidden="true" />
                    <span className="hidden items-center gap-1 text-chart-3 lg:inline-flex">
                      <Wallet className="size-3.5 shrink-0" />
                      <span className="text-foreground">{formattedWalletCompact}</span>
                    </span>
                    <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                    {activeMission?.can_claim && (
                      <span
                        className="absolute right-0 top-0 flex size-2.5"
                        aria-label="Ada misi siap diklaim"
                      >
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-chart-3 opacity-75" />
                        <span className="relative inline-flex size-2.5 rounded-full border-2 border-background bg-chart-3" />
                      </span>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={10}
                  className="w-[340px] space-y-2.5 rounded-xl border-border bg-popover p-2.5 text-popover-foreground"
                >
                  {/* 1. Rank & EXP Hero Card -> /missions */}
                  <Link
                    href="/missions"
                    className="block overflow-hidden rounded-xl bg-primary p-3.5 text-primary-foreground transition-opacity hover:opacity-95"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary-foreground/85">
                          <Swords className="size-3" /> Gelar Rank Saat Ini
                        </p>
                        <p className="mt-0.5 text-lg font-bold leading-tight">
                          {rankTitle || 'Novice'}
                        </p>
                      </div>
                      <div className="rounded-lg bg-primary-foreground/15 px-2.5 py-1 text-right tabular-nums">
                        <p className="text-[10px] leading-none text-primary-foreground/80">EXP</p>
                        <p className="mt-0.5 text-sm font-bold leading-none">
                          {formattedExp}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-primary-foreground/90 tabular-nums">
                        <span>
                          {nextRankTitle ? `Menuju ${nextRankTitle}` : 'Rank Tertinggi Tercapai'}
                        </span>
                        <span>
                          {nextRankMinExp !== null && expValue !== null
                            ? `kurang ${Math.max(0, nextRankMinExp - expValue).toLocaleString('id-ID')} EXP`
                            : '100%'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary-foreground/25">
                        <div
                          className="h-full rounded-full bg-chart-4 transition-all duration-300"
                          style={{ width: `${rankProgressPct}%` }}
                        />
                      </div>
                    </div>
                  </Link>

                  {/* 2. Saldo & Point 2-Col Card -> /saldo-dan-points */}
                  <Link
                    href="/saldo-dan-points"
                    className="grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-card p-2.5 transition-colors hover:border-primary/35 hover:bg-muted/60"
                  >
                    <div className="pr-2.5">
                      <p className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                        <Wallet className="size-3 text-chart-3" />
                        Saldo Wallet
                      </p>
                      <p className="mt-0.5 text-xs font-bold tabular-nums text-foreground">
                        {formattedWallet}
                      </p>
                    </div>
                    <div className="pl-2.5">
                      <p className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                        <Coins className="size-3 text-chart-4" />
                        Point Reward
                      </p>
                      <p className="mt-0.5 text-xs font-bold tabular-nums text-chart-4">
                        {formattedPoints} Poin
                      </p>
                    </div>
                  </Link>

                  {/* 3. Single Active Mission Card -> /missions */}
                  <Link
                    href="/missions"
                    className={cn(
                      'block rounded-xl border p-3 transition-colors',
                      activeMission?.can_claim
                        ? 'border-chart-3/40 bg-chart-3/12 hover:bg-chart-3/18'
                        : 'border-border bg-card hover:border-primary/35 hover:bg-muted/60'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <Target className="size-3 text-primary" />
                        Mission Aktif
                        {activeMission?.category && (
                          <span>
                            ·{' '}
                            {activeMission.category === 'daily'
                              ? 'Harian'
                              : activeMission.category === 'weekly'
                                ? 'Mingguan'
                                : activeMission.category === 'special'
                                  ? 'Quest Khusus'
                                  : 'Milestone'}
                          </span>
                        )}
                      </span>
                      {activeMission?.can_claim && (
                        <span className="rounded-md bg-chart-3 px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                          Siap Klaim
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-foreground">
                      {activeMission ? activeMission.title : 'Lihat semua misi aktif'}
                    </p>
                    {activeMission && (
                      <>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-300',
                              activeMission.can_claim ? 'bg-chart-3' : 'bg-primary'
                            )}
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(
                                  (activeMission.progress / Math.max(1, activeMission.target)) * 100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums">
                          <span className="text-muted-foreground">
                            Progres {activeMission.progress}/{activeMission.target}
                          </span>
                          <span className="font-semibold text-chart-2">
                            +{activeMission.exp_reward} EXP
                            {activeMission.point_reward && activeMission.point_reward > 0
                              ? ` · +${activeMission.point_reward} Poin`
                              : ''}
                          </span>
                        </div>
                      </>
                    )}
                  </Link>

                  <DropdownMenuSeparator className="my-1" />

                  <DropdownMenuItem asChild className="cursor-pointer justify-between rounded-lg text-xs font-semibold text-primary">
                    <Link href="/missions">
                      <span>Lihat Semua Misi &amp; Tangga Rank</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {/* 1. Notification (Terpisah di pojok kanan untuk Desktop) */}
          <div className="relative group hidden md:block">
            <Button
              variant="ghost"
              size="icon"
              asChild
              className={cn(
                'rounded-xl size-10 text-muted-foreground hover:text-chart-4 hover:bg-muted/70 transition-colors',
                pathname === '/notifications' && 'bg-chart-4/12 text-chart-4'
              )}
            >
              <Link href="/notifications" aria-label="Notifikasi">
                <Bell className="size-5" />
              </Link>
            </Button>
            <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 translate-y-1 transition-all duration-150 z-50 whitespace-nowrap bg-popover text-popover-foreground text-xs font-medium px-2.5 py-1 rounded-md border border-border">
              Notifikasi
            </div>
          </div>

          {/* 2. Settings (Sesuai wireframe - icon Gear) */}
          {/* <div className="relative group">
            <Button
              variant="ghost"
              size="icon"
              asChild
              className={cn(
                'rounded-xl size-10 text-muted-foreground hover:text-primary hover:bg-muted/60 transition-colors',
                pathname === '/settings' && 'text-primary bg-primary/10'
              )}
            >
              <Link href="/settings" aria-label="Pengaturan">
                <Settings className="size-5" />
              </Link>
            </Button>
            <div className="hidden md:block absolute top-full mt-2 left-1/2 -translate-x-1/2 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 translate-y-1 transition-all duration-150 z-50 whitespace-nowrap bg-popover text-popover-foreground text-xs font-medium px-2.5 py-1 rounded-md border border-border">
              Pengaturan
            </div>
          </div> */}

          {/* 3. Shopping Cart (terhubung ke Keranjang Program + badge jumlah item) */}
          <div className="relative group">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setCartOpen(true)}
              aria-label={cartCount > 0 ? `Keranjang (${cartCount} item)` : 'Keranjang'}
              className={cn(
                'relative rounded-xl size-10 text-muted-foreground hover:text-chart-3 hover:bg-muted/70 transition-colors',
                cartCount > 0 && 'text-chart-3'
              )}
            >
              <ShoppingCart className="size-5" />
              {cartCount > 0 && (
                <span className="absolute right-0.5 top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none tabular-nums text-primary-foreground">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </Button>
            <div className="hidden md:block absolute top-full mt-2 left-1/2 -translate-x-1/2 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 translate-y-1 transition-all duration-150 z-50 whitespace-nowrap bg-popover text-popover-foreground text-xs font-medium px-2.5 py-1 rounded-md border border-border">
              Keranjang{cartCount > 0 ? ` (${cartCount})` : ''}
            </div>
          </div>

          {/* Mode Toggle (Dark/Light) */}
          <ModeToggle className="size-10 rounded-xl text-muted-foreground hover:bg-muted/70 hover:text-foreground" />

          {/* 4. Avatar / User Dropdown */}
          {isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="relative size-10 rounded-full ring-2 ring-border hover:ring-primary/50 transition-all p-0"
                >
                  <Avatar className="size-9">
                    <AvatarImage
                      src={user?.avatar_url || user?.profile_image_url || ''}
                      alt={user?.name}
                    />
                    <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                      {user?.name ? getInitials(user.name) : <User className="size-4" />}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-60 p-2 border-border" align="end" forceMount>
                <DropdownMenuLabel className="font-normal px-2 py-1.5">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold leading-none">{user?.name || 'User'}</p>
                      {branding.badge && (
                        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${branding.badgeBg}`}>
                          {branding.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-none text-muted-foreground truncate">{user?.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {user?.roles?.some((role) =>
                  ['superadmin', 'admin', 'manajer_cabang'].includes(role)
                ) && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin" className="cursor-pointer font-medium text-primary">
                      <LayoutDashboard className="mr-2.5 size-4" />
                      <span>Admin Panel</span>
                    </Link>
                  </DropdownMenuItem>
                )}
                {/* 4 Menu Terpisah untuk Student dan Mentor: Profile, Order, Achievement, Setting */}
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="cursor-pointer font-medium">
                    <UserCircle className="mr-2.5 size-4 text-primary" />
                    <span>Profile</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/orders" className="cursor-pointer font-medium">
                    <ReceiptText className="mr-2.5 size-4 text-chart-2" />
                    <span>Order</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/achievements" className="cursor-pointer font-medium">
                    <Trophy className="mr-2.5 size-4 text-chart-4" />
                    <span>Achievement</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings" className="cursor-pointer font-medium">
                    <Settings className="mr-2.5 size-4 text-muted-foreground" />
                    <span>Setting</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {/* Logout */}
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="cursor-pointer font-medium text-destructive focus:bg-destructive/12 focus:text-destructive"
                >
                  <LogOut className="mr-2.5 size-4" />
                  <span>Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              {/* Desktop: Inline Masuk & Daftar buttons */}
              <div className="hidden items-center gap-1.5 sm:flex">
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                  className="text-xs font-semibold text-foreground hover:bg-muted hover:text-foreground"
                >
                  <Link href="/auth/login">Masuk</Link>
                </Button>
                <Button
                  size="sm"
                  asChild
                  className="bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Link href="/auth/register">Daftar</Link>
                </Button>
              </div>

              {/* Mobile: Compact People icon dropdown for Masuk & Daftar */}
              <div className="sm:hidden">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Menu akun: Masuk atau Daftar"
                      className="size-10 rounded-xl text-foreground hover:bg-muted"
                    >
                      <User className="size-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 p-1.5">
                    <DropdownMenuLabel className="px-2 py-1 text-xs font-semibold text-muted-foreground">
                      Akun Arkanin
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/auth/login" className="cursor-pointer font-medium">
                        <LogIn className="mr-2.5 size-4 text-primary" />
                        <span>Masuk</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/auth/register" className="cursor-pointer font-medium">
                        <UserPlus className="mr-2.5 size-4 text-chart-3" />
                        <span>Daftar</span>
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Collapsible Mobile Quick-Info Panel + Centered Rectangular Handle */}
      {isAuthenticated && (
        <div ref={mobilePanelRef} className="relative md:hidden">
          <AnimatePresence initial={false}>
            {mobileStatsOpen && (
              <motion.div
                key="mobile-stats-panel"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden border-t border-border bg-card"
              >
                <div className="mx-auto max-w-7xl space-y-2 px-3 pb-4 pt-3 sm:px-6">
                  {/* 1. Saldo & Point -> /saldo-dan-points */}
                  <Link
                    href="/saldo-dan-points"
                    onClick={() => setMobileStatsOpen(false)}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold tabular-nums transition-colors',
                      pathname?.startsWith('/saldo-dan-points')
                        ? 'border-chart-4/50 bg-chart-4/10 text-foreground'
                        : 'border-border bg-muted/35 hover:bg-muted/65'
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <Wallet className="size-3.5 shrink-0 text-chart-3" />
                        Saldo {formattedWallet}
                      </span>
                      <span className="text-muted-foreground/50" aria-hidden="true">|</span>
                      <span className="inline-flex items-center gap-1 text-chart-4">
                        <Coins className="size-3.5 shrink-0" />
                        Point {formattedPoints}
                      </span>
                    </div>
                    <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                  </Link>

                  {/* 2. EXP & Rank -> /missions */}
                  <Link
                    href="/missions"
                    onClick={() => setMobileStatsOpen(false)}
                    className="block rounded-xl border border-border bg-muted/35 px-3 py-2.5 transition-colors hover:bg-muted/65"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md border border-chart-2/35 bg-chart-2/12 px-2 py-0.5 text-[11px] font-bold text-chart-2">
                          <Swords className="size-3" />
                          {rankTitle || '...'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-foreground">
                          <Zap className="size-3.5 text-chart-4" />
                          EXP {formattedExp}
                        </span>
                      </div>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {nextRankTitle && nextRankMinExp !== null
                          ? `Next: ${nextRankTitle}`
                          : 'Max Rank'}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${rankProgressPct}%` }}
                      />
                    </div>
                  </Link>

                  {/* 3. Single Active Mission -> /missions */}
                  <Link
                    href="/missions"
                    onClick={() => setMobileStatsOpen(false)}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors',
                      activeMission?.can_claim
                        ? 'border-chart-3/50 bg-chart-3/10 hover:bg-chart-3/15'
                        : 'border-border bg-muted/35 hover:bg-muted/65'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <Target className="size-3 text-primary" />
                        <span>Mission</span>
                        {activeMission?.can_claim && (
                          <span className="rounded-md bg-chart-3 px-1.5 py-0.5 text-[9px] font-bold leading-none text-primary-foreground">
                            Siap Klaim
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                        {activeMission ? activeMission.title : 'Lihat semua misi aktif'}
                      </p>
                      {activeMission && (
                        <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                          Progres {activeMission.progress}/{activeMission.target} · +{activeMission.exp_reward} EXP
                        </p>
                      )}
                    </div>
                    <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Broken solid bottom border line + centered rectangular box housing bouncing 'v' arrow */}
          <div className="pointer-events-none relative flex h-0 w-full items-center">
            {/* Left solid bottom border segment */}
            <span
              className={cn(
                'h-[2px] flex-1 transition-colors duration-200',
                scrolled ? 'bg-primary/30' : 'bg-primary/20'
              )}
              aria-hidden="true"
            />

            {/* Rectangular box container + 'v' arrow moving up and down together in center */}
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setMobileStatsOpen((prev) => !prev)}
              aria-expanded={mobileStatsOpen}
              aria-label={
                mobileStatsOpen
                  ? 'Tutup ringkasan saldo, poin, misi, EXP dan rank'
                  : 'Buka ringkasan saldo, poin, misi, EXP dan rank'
              }
              className="group pointer-events-auto relative z-10 mx-2 inline-flex h-8 w-14 shrink-0 cursor-pointer items-center justify-center bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-md"
            >
              <motion.span
                animate={mobileStatsOpen ? { y: 0 } : { y: [0, 3, 0] }}
                transition={
                  mobileStatsOpen
                    ? { duration: 0.22, ease: 'easeOut' }
                    : {
                        y: {
                          duration: 1.8,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        },
                      }
                }
                className={cn(
                  'relative inline-flex h-6 w-12 items-center justify-center rounded-md border bg-card text-foreground transition-colors duration-200 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground',
                  scrolled ? 'border-primary/35' : 'border-primary/25'
                )}
              >
                <motion.svg
                  animate={{ rotate: mobileStatsOpen ? 180 : 0 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 9l6 6 6-6" />
                </motion.svg>
                {!mobileStatsOpen && activeMission?.can_claim && (
                  <span
                    className="absolute -right-1 -top-1 flex size-2 shrink-0"
                    aria-label="Ada misi siap diklaim"
                  >
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-chart-3 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full border border-card bg-chart-3" />
                  </span>
                )}
              </motion.span>
            </button>

            {/* Right solid bottom border segment */}
            <span
              className={cn(
                'h-[2px] flex-1 transition-colors duration-200',
                scrolled ? 'bg-primary/30' : 'bg-primary/20'
              )}
              aria-hidden="true"
            />
          </div>
        </div>
      )}

      <CartDrawer />
    </motion.header>
  );
};

export default TopBar;
