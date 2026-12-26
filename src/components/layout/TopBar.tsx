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

// Default desktop navigation items (icon-only with hover title)
const DEFAULT_DESKTOP_NAV = [
  { name: 'Beranda', href: '/', icon: Home },
  { name: 'Workspace', href: '/workspace', icon: PanelsTopLeft },
  { name: 'Programs', href: '/programs', icon: LayoutGrid },
  { name: 'Store', href: '/store', icon: ShoppingBag },
];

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
  const [notchCenterX, setNotchCenterX] = useState<number | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobilePanelRef = useRef<HTMLDivElement | null>(null);
  const logoRef = useRef<HTMLAnchorElement | null>(null);
  const notchTrackRef = useRef<HTMLDivElement | null>(null);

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
        accentColor: 'text-[#9F2F2D] dark:text-rose-300',
        badgeBg: 'bg-[#FDEBEC] text-[#9F2F2D] border-[#F8D0D3] dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
      };
    }
    if (roles.includes('admin') || roles.includes('manajer_cabang')) {
      return {
        badge: 'ASA',
        title: 'Arkanin',
        subtitle: 'Super App',
        accentColor: 'text-[#1F6C9F] dark:text-sky-300',
        badgeBg: 'bg-[#E1F3FE] text-[#1F6C9F] border-[#C5E4FA] dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
      };
    }
    if (roles.includes('finance') || roles.includes('keuangan')) {
      return {
        badge: 'ASD',
        title: 'Arkanin',
        subtitle: 'Super Diamond',
        accentColor: 'text-[#1F6C9F] dark:text-sky-300',
        badgeBg: 'bg-[#E1F3FE] text-[#1F6C9F] border-[#C5E4FA] dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
      };
    }
    if (roles.includes('mentor')) {
      return {
        badge: 'A-Team',
        title: 'Arkanin',
        subtitle: 'Mentor Workspace',
        accentColor: 'text-[#346538] dark:text-emerald-300',
        badgeBg: 'bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
      };
    }

    // Default for students: A+
    return {
      badge: 'A+',
      title: 'Arkanin',
      subtitle: 'Student Plus',
      accentColor: 'text-[#956400] dark:text-amber-300',
      badgeBg: 'bg-[#FBF3DB] text-[#956400] border-[#F0E1B4] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
    };
  }, [isAuthenticated, user]);

  // Keep the mobile hanging notch centered directly beneath the logo
  useEffect(() => {
    if (!isAuthenticated || !mounted) {
      setNotchCenterX(null);
      return;
    }
    const updateNotchPosition = () => {
      const logoEl = logoRef.current;
      const trackEl = notchTrackRef.current;
      if (!logoEl || !trackEl) return;
      const logoRect = logoEl.getBoundingClientRect();
      const trackRect = trackEl.getBoundingClientRect();
      if (logoRect.width === 0 || trackRect.width === 0) return;
      setNotchCenterX(logoRect.left - trackRect.left + logoRect.width / 2);
    };
    updateNotchPosition();
    const logoEl = logoRef.current;
    const trackEl = notchTrackRef.current;
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateNotchPosition)
        : null;
    if (observer && logoEl) observer.observe(logoEl);
    if (observer && trackEl) observer.observe(trackEl);
    window.addEventListener('resize', updateNotchPosition);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateNotchPosition);
    };
  }, [isAuthenticated, mounted, branding.badge, branding.subtitle]);

  return (
    <motion.header
      variants={{
        visible: { y: 0 },
        hidden: { y: 'calc(-100% - 8px)' },
      }}
      animate={hidden ? 'hidden' : 'visible'}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      className={`fixed top-0 z-40 w-full transition-colors duration-200 ${
        scrolled
          ? 'bg-background border-b border-border'
          : 'bg-background border-b border-border'
      }`}
    >
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8">
        {/* Left: Branding Logo */}
        <div className="flex items-center gap-2 sm:gap-3 md:gap-6">
          <Link
            ref={logoRef}
            href="/"
            title="Arkanin Education Platform"
            className="flex items-center gap-2 sm:gap-2.5 font-bold text-lg sm:text-xl tracking-tight group"
          >
            <div className="relative flex items-center justify-center">
              <div className="size-9 rounded-lg bg-card border border-border flex items-center justify-center font-serif font-semibold text-xl text-foreground transition-colors group-hover:border-foreground/30">
                A
              </div>
              {branding.badge && (
                <span
                  className={`absolute -bottom-1 -right-2 rounded-full border px-1 text-[9px] font-mono font-bold uppercase tracking-tighter ${branding.badgeBg}`}
                >
                  {branding.badge}
                </span>
              )}
            </div>
            <div className="flex flex-col leading-none">
              <div className="flex items-center gap-1">
                <span className="text-foreground tracking-tight">Arkanin</span>
                {branding.badge && (
                  <span className={`font-black ${branding.accentColor}`}>
                    {branding.badge}
                  </span>
                )}
              </div>
              {branding.subtitle && (
                <span className="text-[10px] font-medium text-muted-foreground hidden sm:block">
                  {branding.subtitle}
                </span>
              )}
            </div>
          </Link>

          {/* Desktop Navigation: Active menu displays title, inactive menus are icon-only with sliding title on hover */}
          {/* Posisi: Beranda, Workspace, Programs, Store */}
          <nav className="hidden md:flex items-center gap-1 bg-muted p-1 rounded-lg border border-border transition-colors duration-200">
            {navLinks.map((link) => {
              const isActive =
                pathname === link.href ||
                (link.href !== '/' && pathname?.startsWith(link.href));
              const Icon = link.icon;

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    'group relative flex items-center h-9 px-2.5 rounded-md transition-colors duration-200 ease-out select-none overflow-hidden',
                    isActive
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground hover:bg-card'
                  )}
                  aria-label={link.name}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon className="size-5 shrink-0 transition-transform duration-300 group-hover:scale-110" />

                  {/* Title: Always shown when active; for inactive items, slides out smoothly on hover */}
                  <span
                    className={cn(
                      'overflow-hidden whitespace-nowrap text-xs font-semibold transition-all duration-300 ease-out transform',
                      isActive
                        ? 'max-w-[140px] opacity-100 ml-2 translate-x-0'
                        : 'max-w-0 opacity-0 -translate-x-1 group-hover:max-w-[140px] group-hover:opacity-100 group-hover:ml-2 group-hover:translate-x-0'
                    )}
                  >
                    {link.name}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right side items */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Live Saldo, Point, Rank, EXP & Active Mission (Desktop) */}
          {isAuthenticated && (
            <div className="hidden md:flex items-center gap-1.5 shrink-0">
              {/* Direct link to /saldo-dan-points */}
              <Link
                href="/saldo-dan-points"
                title="Lihat Saldo & Poin"
                className={cn(
                  'inline-flex items-center gap-2 h-9 px-2.5 lg:px-3 rounded-xl border text-xs font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0',
                  pathname?.startsWith('/saldo-dan-points')
                    ? 'border-amber-500/60 bg-amber-500/10 text-foreground'
                    : 'border-border bg-muted/60 text-foreground hover:border-foreground/30 hover:bg-muted'
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    <span className="hidden lg:inline">Saldo </span>
                    {formattedWallet}
                  </span>
                </span>
                <span className="h-3.5 w-px bg-border" aria-hidden="true" />
                <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                  <Coins className="size-3.5 shrink-0" />
                  <span>
                    <span className="hidden lg:inline">Point </span>
                    {formattedPoints}
                  </span>
                </span>
              </Link>

              {/* Complete Rank, EXP & Active Mission Dropdown (Desktop) */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Buka ringkasan Rank, EXP, dan Mission"
                    className={cn(
                      'relative inline-flex items-center gap-1.5 h-9 px-2.5 lg:px-3 rounded-xl border text-xs font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      pathname?.startsWith('/missions')
                        ? 'border-indigo-500/60 bg-indigo-500/10 text-foreground'
                        : 'border-border bg-muted/60 text-foreground hover:border-foreground/30 hover:bg-muted'
                    )}
                  >
                    <Swords className="size-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>{rankTitle || '...'}</span>
                    <span className="hidden lg:inline h-3.5 w-px bg-border" aria-hidden="true" />
                    <span className="hidden lg:inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <Zap className="size-3 shrink-0" />
                      {formattedExp} EXP
                    </span>
                    <ChevronDown className="size-3.5 text-muted-foreground shrink-0" />
                    {activeMission?.can_claim && (
                      <span
                        className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-background bg-emerald-500"
                        aria-label="Ada misi siap diklaim"
                      />
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={10}
                  className="w-[340px] p-2.5 border-border bg-popover text-popover-foreground space-y-2.5"
                >
                  {/* 1. Rank & EXP Hero Card -> /missions */}
                  <Link
                    href="/missions"
                    className="block overflow-hidden rounded-xl bg-gradient-to-br from-indigo-950 via-zinc-900 to-amber-700 p-3.5 text-white transition-opacity hover:opacity-95"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                          <Swords className="size-3" /> Gelar Rank Saat Ini
                        </p>
                        <p className="mt-0.5 text-lg font-bold leading-tight">
                          {rankTitle || 'Novice'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-right tabular-nums backdrop-blur-sm">
                        <p className="text-[10px] text-zinc-300 leading-none">EXP</p>
                        <p className="mt-0.5 text-sm font-bold text-amber-300 leading-none">
                          {formattedExp}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-zinc-200 tabular-nums">
                        <span>
                          {nextRankTitle ? `Menuju ${nextRankTitle}` : 'Rank Tertinggi Tercapai'}
                        </span>
                        <span>
                          {nextRankMinExp !== null && expValue !== null
                            ? `kurang ${Math.max(0, nextRankMinExp - expValue).toLocaleString('id-ID')} EXP`
                            : '100%'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                          style={{ width: `${rankProgressPct}%` }}
                        />
                      </div>
                    </div>
                  </Link>

                  {/* 2. Saldo & Point 2-Col Card -> /saldo-dan-points */}
                  <Link
                    href="/saldo-dan-points"
                    className="grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-background/80 p-2.5 transition-colors hover:bg-muted"
                  >
                    <div className="pr-2.5">
                      <p className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                        <Wallet className="size-3 text-emerald-600 dark:text-emerald-400" />
                        Saldo Wallet
                      </p>
                      <p className="mt-0.5 text-xs font-bold tabular-nums text-foreground">
                        {formattedWallet}
                      </p>
                    </div>
                    <div className="pl-2.5">
                      <p className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                        <Coins className="size-3 text-amber-600 dark:text-amber-400" />
                        Point Reward
                      </p>
                      <p className="mt-0.5 text-xs font-bold tabular-nums text-amber-700 dark:text-amber-400">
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
                        ? 'border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15'
                        : 'border-border bg-background/80 hover:bg-muted'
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
                        <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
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
                              activeMission.can_claim ? 'bg-emerald-500' : 'bg-primary'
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
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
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

                  <DropdownMenuItem asChild className="cursor-pointer justify-between font-semibold text-xs text-primary">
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
                'rounded-xl size-10 text-muted-foreground hover:text-primary hover:bg-muted/60 transition-colors',
                pathname === '/notifications' && 'text-primary bg-primary/10'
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
                'relative rounded-xl size-10 text-muted-foreground hover:text-primary hover:bg-muted/60 transition-colors',
                cartCount > 0 && 'text-foreground'
              )}
            >
              <ShoppingCart className="size-5" />
              {cartCount > 0 && (
                <span className="absolute right-1 top-1 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none tabular-nums text-primary-foreground">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </Button>
            <div className="hidden md:block absolute top-full mt-2 left-1/2 -translate-x-1/2 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 translate-y-1 transition-all duration-150 z-50 whitespace-nowrap bg-popover text-popover-foreground text-xs font-medium px-2.5 py-1 rounded-md border border-border">
              Keranjang{cartCount > 0 ? ` (${cartCount})` : ''}
            </div>
          </div>

          {/* Mode Toggle (Dark/Light) */}
          <ModeToggle />

          {/* 4. Avatar / User Dropdown */}
          {isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="relative size-10 rounded-full ring-2 ring-primary/20 hover:ring-primary/40 transition-all p-0"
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
                    <ReceiptText className="mr-2.5 size-4 text-sky-600 dark:text-sky-400" />
                    <span>Order</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/achievements" className="cursor-pointer font-medium">
                    <Trophy className="mr-2.5 size-4 text-amber-500" />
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
                  className="text-destructive focus:text-destructive-foreground focus:bg-destructive/20 cursor-pointer font-medium"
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
                <Button variant="ghost" size="sm" asChild className="text-xs font-semibold">
                  <Link href="/auth/login">Masuk</Link>
                </Button>
                <Button size="sm" asChild className="rounded-md px-4 text-xs font-semibold">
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
                      className="size-10 rounded-xl border border-border bg-muted/50 text-foreground hover:bg-muted"
                    >
                      <User className="size-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 border-border p-1.5">
                    <DropdownMenuLabel className="px-2 py-1 text-xs font-medium text-muted-foreground">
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
                        <UserPlus className="mr-2.5 size-4 text-emerald-600 dark:text-emerald-400" />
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

      {/* Collapsible Mobile Quick-Info Panel + Hanging Notch directly beneath logo */}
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
                className="overflow-hidden border-t border-border/60 bg-background shadow-[0_8px_20px_-10px_rgba(0,0,0,0.16)]"
              >
                <div className="mx-auto max-w-7xl space-y-2 px-3 pb-3 pt-2.5 sm:px-6">
                  {/* 1. Saldo & Point -> /saldo-dan-points */}
                  <Link
                    href="/saldo-dan-points"
                    onClick={() => setMobileStatsOpen(false)}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold tabular-nums transition-colors',
                      pathname?.startsWith('/saldo-dan-points')
                        ? 'border-amber-500/50 bg-amber-500/10 text-foreground'
                        : 'border-border bg-card hover:bg-muted'
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <Wallet className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        Saldo {formattedWallet}
                      </span>
                      <span className="text-muted-foreground/50" aria-hidden="true">|</span>
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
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
                    className="block rounded-xl border border-border bg-card px-3 py-2.5 transition-colors hover:bg-muted"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                          <Swords className="size-3" />
                          {rankTitle || '...'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-foreground">
                          <Zap className="size-3.5 text-amber-500" />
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
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-amber-500 transition-all duration-300"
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
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-border bg-card hover:bg-muted'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <Target className="size-3 text-primary" />
                        <span>Mission</span>
                        {activeMission?.can_claim && (
                          <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white leading-none">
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

          {/* Minimal flush pull-handle line — blended right into the bottom edge beneath the logo, pulls straight down with the panel */}
          <div
            ref={notchTrackRef}
            className="pointer-events-none relative mx-auto h-0 w-full max-w-7xl px-3 sm:px-6"
          >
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
              style={
                notchCenterX !== null
                  ? { left: `${notchCenterX}px`, transform: 'translateX(-50%)' }
                  : undefined
              }
              className="group pointer-events-auto absolute left-3 top-[-12px] z-10 flex h-6 w-20 cursor-pointer items-center justify-center gap-1.5 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 sm:left-6"
            >
              <span
                className={cn(
                  'h-[5px] rounded-full transition-all duration-200',
                  mobileStatsOpen
                    ? 'w-11 bg-primary'
                    : 'w-9 bg-foreground/30 group-hover:w-11 group-hover:bg-foreground/60 group-active:bg-primary'
                )}
              />
              {!mobileStatsOpen && activeMission?.can_claim && (
                <span className="relative flex size-1.5 shrink-0" aria-label="Ada misi siap diklaim">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      <CartDrawer />
    </motion.header>
  );
};

export default TopBar;
