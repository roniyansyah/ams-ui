'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  ListTree,
  Loader2,
  Lock,
  Medal,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Timer,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { Progress } from '@/components/ui/progress';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

type MissionCategoryFilter = 'all' | 'daily' | 'weekly' | 'milestone' | 'special';

interface RankTier {
  id: number;
  key: string;
  title: string;
  min_exp: number;
  description: string;
}

interface StreakState {
  current_streak: number;
  best_streak: number;
  last_study_date: string | null;
  total_study_days: number;
  checked_in_today: boolean;
}

interface BadgeRecord {
  id: number;
  badge_key: string;
  title: string;
  description: string;
  category: 'cbt' | 'streak' | 'mentor' | 'special';
  icon: string;
  accent_color: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  mission_id: number | null;
  mission_title: string | null;
  mission_can_claim: boolean;
  progress: number;
  target: number;
  unlocked: boolean;
  unlocked_at: string | null;
}

interface MissionItem {
  id: number;
  title: string;
  description: string;
  category: 'daily' | 'weekly' | 'milestone' | 'special';
  exp_reward: number;
  point_reward: number;
  badge_id?: number | null;
  badge?: {
    id: number;
    badge_key: string;
    title: string;
    icon: string;
    accent_color: string;
    rarity: string;
  } | null;
  target: number;
  progress: number;
  is_completed: boolean;
  is_claimed: boolean;
  can_claim: boolean;
  cta_label: string;
  cta_href: string;
}

interface SectionItem {
  id: string;
  label: string;
  description: string;
  icon: typeof Target;
}

function getRankIcon(key: string) {
  switch (key) {
    case 'grandmaster':
      return Crown;
    case 'guardian':
      return Shield;
    case 'knight':
    case 'warrior':
      return Swords;
    default:
      return Sparkles;
  }
}

function getBadgeIcon(iconName: string) {
  switch (iconName) {
    case 'trophy':
      return Trophy;
    case 'zap':
      return Zap;
    case 'flame':
      return Flame;
    case 'timer':
      return Timer;
    case 'star':
      return Star;
    default:
      return Medal;
  }
}

function getRarityLabel(rarity: BadgeRecord['rarity']) {
  if (rarity === 'legendary') return { label: 'Legendary', className: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400' };
  if (rarity === 'epic') return { label: 'Epic', className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400' };
  if (rarity === 'rare') return { label: 'Rare', className: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400' };
  return { label: 'Common', className: 'border-border bg-muted text-muted-foreground' };
}

function getCategoryLabel(cat: MissionItem['category']) {
  if (cat === 'daily') return 'Harian';
  if (cat === 'weekly') return 'Mingguan';
  if (cat === 'special') return 'Quest Khusus';
  return 'Milestone';
}

function formatDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export default function MissionsPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [activeFilter, setActiveFilter] = useState<MissionCategoryFilter>('all');

  const [exp, setExp] = useState(0);
  const [currentRank, setCurrentRank] = useState<RankTier | null>(null);
  const [nextRank, setNextRank] = useState<RankTier | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [ranks, setRanks] = useState<RankTier[]>([]);
  const [streak, setStreak] = useState<StreakState>({
    current_streak: 0,
    best_streak: 0,
    last_study_date: null,
    total_study_days: 0,
    checked_in_today: false,
  });
  const [badges, setBadges] = useState<BadgeRecord[]>([]);
  const [missions, setMissions] = useState<MissionItem[]>([]);

  // Floating bottom-left page navigation dock
  const [dockOpen, setDockOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState('missions-overview');
  const dockRef = useRef<HTMLDivElement | null>(null);

  const sections = useMemo<SectionItem[]>(
    () => [
      {
        id: 'missions-overview',
        label: 'Ringkasan Rank & EXP',
        description: 'Gelar aktif & target Rank berikut',
        icon: Crown,
      },
      {
        id: 'missions-streak',
        label: 'Study Streak',
        description: 'Check-in harian & rekor belajar',
        icon: Flame,
      },
      {
        id: 'missions-ranks',
        label: 'Tangga Gelar Rank',
        description: 'Urutan tier & syarat EXP',
        icon: Swords,
      },
      {
        id: 'missions-list',
        label: 'Daftar Misi',
        description: 'Harian, mingguan, milestone & quest',
        icon: Target,
      },
      {
        id: 'missions-badges',
        label: 'Lencana Quest',
        description: 'Hadiah eksklusif quest khusus',
        icon: Medal,
      },
    ],
    []
  );

  const applyPayload = useCallback((data: any) => {
    setExp(data.exp ?? 0);
    setCurrentRank(data.current_rank ?? null);
    setNextRank(data.next_rank ?? null);
    setProgressPct(data.rank_progress_pct ?? 0);
    setRanks(Array.isArray(data.ranks) ? data.ranks : []);
    if (data.streak) setStreak(data.streak);
    setBadges(Array.isArray(data.badges) ? data.badges : []);
    setMissions(Array.isArray(data.missions) ? data.missions : []);
  }, []);

  const fetchMissions = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.missions.me();
      if (res?.data) applyPayload(res.data);
    } catch (err) {
      console.error('Failed to load missions:', err);
      alertActions.error('Gagal memuat misi', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, applyPayload]);

  useEffect(() => {
    void fetchMissions();
  }, [fetchMissions]);

  // Honor hash anchor links (#missions-streak, #missions-badges)
  useEffect(() => {
    if (loading || typeof window === 'undefined') return;
    const hash = window.location.hash.replace('#', '');
    if (!hash) return;
    const el = document.getElementById(hash);
    if (el) {
      setTimeout(() => {
        setActiveSectionId(hash);
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [loading]);

  // Close floating dock on outside click or Escape
  useEffect(() => {
    if (!dockOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setDockOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDockOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dockOpen]);

  // Scroll-spy for floating dock
  useEffect(() => {
    const handleScroll = () => {
      const probeY = 180;
      let current = sections[0]?.id ?? 'missions-overview';
      for (const sec of sections) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= probeY) {
          current = sec.id;
        }
      }
      setActiveSectionId(current);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [sections]);

  const jumpToSection = useCallback((id: string) => {
    setActiveSectionId(id);
    setDockOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleStreakCheckIn = async () => {
    setCheckingIn(true);
    try {
      const res = await apiClient.missions.checkInStreak();
      if (res?.data) {
        applyPayload(res.data);
        if (res.data.leveled_up) {
          alertActions.success(
            `Naik Rank: ${res.data.current_rank.title}!`,
            `Check-in streak +${res.data.bonus_exp} EXP mengantar Anda ke Rank ${res.data.current_rank.title}.`
          );
        } else {
          alertActions.success(
            'Study Streak Bertambah!',
            `Hari ke-${res.data.streak.current_streak} tercatat (+${res.data.bonus_exp} EXP) dan masuk log leaderboard.`
          );
        }
      }
    } catch (err) {
      alertActions.error('Gagal check-in streak', getErrorMessage(err));
    } finally {
      setCheckingIn(false);
    }
  };

  const handleClaim = async (mission: MissionItem) => {
    setClaimingId(mission.id);
    try {
      const res = await apiClient.missions.claim(mission.id);
      if (res?.data) {
        applyPayload(res.data);

        if (res.data.leveled_up) {
          alertActions.success(
            `Naik Rank: ${res.data.current_rank.title}!`,
            `Selamat, Anda naik dari ${res.data.previous_rank.title} ke ${res.data.current_rank.title}! Log tampil di leaderboard.`
          );
        } else if (res.data.unlocked_badge) {
          alertActions.success(
            `Lencana Terbuka: ${res.data.unlocked_badge.title}!`,
            `+${mission.exp_reward} EXP${mission.point_reward > 0 ? ` & +${mission.point_reward} Poin` : ''} ditambahkan dan dicatat ke leaderboard.`
          );
        } else {
          alertActions.success(
            'Reward Diklaim',
            `+${mission.exp_reward} EXP${mission.point_reward > 0 ? ` & +${mission.point_reward} Poin` : ''} ditambahkan dan dicatat ke leaderboard.`
          );
        }
      }
    } catch (err) {
      alertActions.error('Gagal klaim reward', getErrorMessage(err));
    } finally {
      setClaimingId(null);
    }
  };

  const filteredMissions = useMemo(() => {
    if (activeFilter === 'all') return missions;
    return missions.filter((m) => m.category === activeFilter);
  }, [missions, activeFilter]);

  const claimableCount = missions.filter((m) => m.can_claim).length;
  const claimedCount = missions.filter((m) => m.is_claimed).length;
  const unlockedBadgesCount = badges.filter((b) => b.unlocked).length;
  const CurrentRankIcon = getRankIcon(currentRank?.key || 'novice');
  const activeIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSectionId)
  );

  // Build 7-day visual streak tracker based on current streak and today's check-in
  const streakWeekSlots = useMemo(() => {
    const labels = ['H-6', 'H-5', 'H-4', 'H-3', 'H-2', 'Kmrn', 'Hari Ini'];
    return labels.map((label, idx) => {
      const daysAgo = 6 - idx;
      if (daysAgo === 0) return { label, active: streak.checked_in_today };
      const effectiveCompleted = streak.checked_in_today ? streak.current_streak - 1 : streak.current_streak;
      return { label, active: daysAgo <= effectiveCompleted };
    });
  }, [streak]);

  if (authLoading || (loading && isAuthenticated && missions.length === 0)) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat misi, study streak, lencana & Rank..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
        <Target className="mx-auto size-12 text-muted-foreground" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Missions, Study Streak &amp; Lencana
        </h1>
        <p className="text-sm text-muted-foreground">
          Silakan masuk untuk menjalankan misi, menjaga Study Streak harian, membuka Lencana dari quest khusus, dan menaikkan gelar Rank Anda.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Button asChild className="rounded-xl">
            <Link href="/auth/login?redirect=/missions">Masuk ke Akun</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-xl">
            <Link href="/achievements">Lihat Leaderboard &amp; Sertifikat</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 pb-28 sm:px-6 md:pb-20">
      {/* Editorial Header */}
      <header className="mb-8 border-b border-border/70 pb-6">
        <div className="mb-2 flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="size-8 rounded-lg md:hidden"
            aria-label="Kembali"
          >
            <Link href="/">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Aturan Main &amp; Perjalanan Belajar
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              <Target className="size-7 text-primary" />
              Missions &amp; Quest
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Selesaikan misi, jaga Study Streak, klaim EXP &amp; Lencana quest khusus, lalu naikkan gelar Rank Anda.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-9 gap-1.5 self-start rounded-xl text-xs sm:self-auto"
          >
            <Link href="/achievements">
              <Trophy className="size-3.5 text-amber-500" />
              Leaderboard &amp; Sertifikat
            </Link>
          </Button>
        </div>
      </header>

      <div className="space-y-10">
        {/* SECTION 1: Rank & EXP Hero Banner */}
        <section id="missions-overview" className="scroll-mt-24">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-zinc-900 to-amber-700 p-6 text-white shadow-xl sm:p-9">
            <div
              className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-amber-400/20 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-20 -left-16 size-64 rounded-full bg-indigo-500/25 blur-3xl"
              aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <CurrentRankIcon className="size-4" />
                  Gelar Rank Saat Ini
                </p>
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {currentRank?.title || 'Novice'}
                </h2>
                <p className="max-w-xl text-xs text-zinc-200 sm:text-sm">
                  {currentRank?.description || 'Selesaikan misi belajar untuk mengumpulkan EXP dan naik ke gelar Rank berikutnya.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:min-w-[400px]">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
                  <p className="text-[10px] font-medium text-zinc-300">Total EXP</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-amber-300">
                    {exp.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
                  <p className="text-[10px] font-medium text-zinc-300">Siap Klaim</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-300">
                    {claimableCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
                  <p className="text-[10px] font-medium text-zinc-300">Misi Selesai</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-white">
                    {claimedCount}/{missions.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
                  <p className="text-[10px] font-medium text-zinc-300">Lencana</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-indigo-200">
                    {unlockedBadgesCount}/{badges.length}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-6 space-y-2 border-t border-white/15 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-100">
                  <Zap className="size-3.5 text-amber-300" />
                  {nextRank ? `Menuju ${nextRank.title}` : 'Rank Tertinggi Tercapai'}
                </span>
                <span className="tabular-nums text-zinc-200">
                  {nextRank
                    ? `${exp.toLocaleString('id-ID')} / ${nextRank.min_exp.toLocaleString('id-ID')} EXP (kurang ${(nextRank.min_exp - exp).toLocaleString('id-ID')} EXP)`
                    : `${exp.toLocaleString('id-ID')} EXP`}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: STUDY STREAK (Moved from /achievements) */}
        <section
          id="missions-streak"
          className="scroll-mt-24 space-y-4 border-t border-border/70 pt-8"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
                <Flame className="size-5 text-orange-500" />
                Study Streak Harian
              </h2>
              <p className="text-xs text-muted-foreground">
                Jaga konsistensi belajar setiap hari untuk bonus +20 EXP dan membuka lencana milestone streak. Rekor terbaik tampil di statistik Achievement.
              </p>
            </div>
          </div>

          <Card className="border-orange-500/25 bg-gradient-to-br from-orange-500/[0.08] via-card to-amber-500/[0.05]">
            <CardContent className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">Streak Aktif</p>
                    <p className="flex items-baseline gap-1 text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
                      {streak.current_streak}
                      <span className="text-xs font-normal text-muted-foreground">hari</span>
                    </p>
                  </div>
                  <div className="h-8 w-px bg-border/70" />
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">Rekor Terbaik</p>
                    <p className="flex items-baseline gap-1 text-xl font-bold tabular-nums text-orange-600 dark:text-orange-400">
                      {streak.best_streak}
                      <span className="text-xs font-normal text-muted-foreground">hari</span>
                    </p>
                  </div>
                  <div className="h-8 w-px bg-border/70" />
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">Total Hari Belajar</p>
                    <p className="flex items-baseline gap-1 text-xl font-bold tabular-nums text-foreground">
                      {streak.total_study_days}
                      <span className="text-xs font-normal text-muted-foreground">hari</span>
                    </p>
                  </div>
                </div>

                {/* 7-day rolling indicator */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {streakWeekSlots.map((slot) => (
                    <div
                      key={slot.label}
                      className={`flex flex-col items-center rounded-xl border px-2 py-1.5 text-[10px] font-medium sm:min-w-[52px] ${
                        slot.active
                          ? 'border-orange-500/40 bg-orange-500/15 text-orange-700 dark:text-orange-300'
                          : 'border-border/60 bg-background/60 text-muted-foreground'
                      }`}
                    >
                      <Flame className={`mb-0.5 size-3.5 ${slot.active ? 'text-orange-500' : 'opacity-30'}`} />
                      <span>{slot.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="shrink-0">
                {streak.checked_in_today ? (
                  <Badge className="h-10 gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-600">
                    <CheckCircle2 className="size-4" />
                    Sudah Check-in Hari Ini
                  </Badge>
                ) : (
                  <Button
                    type="button"
                    disabled={checkingIn}
                    onClick={() => void handleStreakCheckIn()}
                    className="h-10 w-full rounded-xl bg-orange-600 px-5 text-xs font-semibold text-white hover:bg-orange-700 lg:w-auto"
                  >
                    {checkingIn ? (
                      <Loader2 className="mr-1.5 size-4 animate-spin" />
                    ) : (
                      <Flame className="mr-1.5 size-4" />
                    )}
                    Check-in Belajar (+20 EXP)
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* SECTION 3: Rank Ladder */}
        <section
          id="missions-ranks"
          className="scroll-mt-24 space-y-3 border-t border-border/70 pt-8"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Tangga Gelar Rank
            </h2>
            <span className="text-xs text-muted-foreground">{ranks.length} tingkatan</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {ranks.map((rank) => {
              const Icon = getRankIcon(rank.key);
              const isCurrent = currentRank?.id === rank.id;
              const isUnlocked = exp >= rank.min_exp;
              return (
                <div
                  key={rank.id}
                  className={`rounded-2xl border p-3.5 text-center transition-colors ${
                    isCurrent
                      ? 'border-amber-500 bg-amber-500/10'
                      : isUnlocked
                        ? 'border-emerald-500/30 bg-emerald-500/5'
                        : 'border-border bg-card opacity-75'
                  }`}
                >
                  <div
                    className={`mx-auto mb-2 flex size-9 items-center justify-center rounded-xl ${
                      isCurrent
                        ? 'bg-amber-500 text-white'
                        : isUnlocked
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    <Icon className="size-4" />
                  </div>
                  <p className="text-xs font-bold text-foreground sm:text-sm">{rank.title}</p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                    {rank.min_exp.toLocaleString('id-ID')} EXP
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 4: Missions List */}
        <section
          id="missions-list"
          className="scroll-mt-24 space-y-4 border-t border-border/70 pt-8"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">Daftar Misi</h2>
              <p className="text-xs text-muted-foreground">
                Selesaikan misi untuk EXP, Poin, dan Lencana eksklusif. Setiap klaim otomatis tercatat ke log leaderboard siswa.
              </p>
            </div>

            <div className="inline-flex w-fit flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/60 p-1">
              {[
                { id: 'all' as const, label: 'Semua' },
                { id: 'daily' as const, label: 'Harian' },
                { id: 'weekly' as const, label: 'Mingguan' },
                { id: 'milestone' as const, label: 'Milestone' },
                { id: 'special' as const, label: 'Quest Khusus' },
              ].map((item) => {
                const active = activeFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveFilter(item.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-card hover:text-foreground'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3">
            {filteredMissions.map((mission, index) => {
              const pct = Math.min(
                100,
                Math.round((mission.progress / Math.max(1, mission.target)) * 100)
              );
              return (
                <motion.div
                  key={mission.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(index * 0.03, 0.12) }}
                >
                  <Card
                    className={`border-border bg-card shadow-none transition-colors ${
                      mission.can_claim
                        ? 'border-emerald-500/40 bg-emerald-500/[0.04]'
                        : mission.category === 'special'
                          ? 'border-indigo-500/25 bg-indigo-500/[0.02]'
                          : ''
                    }`}
                  >
                    <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className={`text-[11px] ${
                              mission.category === 'special'
                                ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400'
                                : ''
                            }`}
                          >
                            {getCategoryLabel(mission.category)}
                          </Badge>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                            <Zap className="size-3.5" />+{mission.exp_reward} EXP
                          </span>
                          {mission.point_reward > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                              <Coins className="size-3.5" />+{mission.point_reward} Poin
                            </span>
                          )}
                          {mission.badge && (
                            <Badge
                              variant="outline"
                              className="gap-1 border-amber-500/30 bg-amber-500/10 text-[10px] font-semibold text-amber-700 dark:text-amber-400"
                            >
                              <Medal className="size-3" />
                              Hadiah: {mission.badge.title}
                            </Badge>
                          )}
                        </div>

                        <div>
                          <h3 className="text-sm font-semibold text-foreground sm:text-base">
                            {mission.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                            {mission.description}
                          </p>
                        </div>

                        <div className="max-w-md space-y-1">
                          <div className="flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
                            <span>Progres</span>
                            <span className="font-medium text-foreground">
                              {mission.progress}/{mission.target}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                mission.is_claimed
                                  ? 'bg-muted-foreground/50'
                                  : mission.can_claim
                                    ? 'bg-emerald-500'
                                    : mission.category === 'special'
                                      ? 'bg-indigo-500'
                                      : 'bg-primary'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {mission.is_claimed ? (
                          <Badge
                            variant="secondary"
                            className="h-9 gap-1.5 px-3 text-xs font-semibold text-muted-foreground"
                          >
                            <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                            Sudah Diklaim
                          </Badge>
                        ) : mission.can_claim ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={claimingId === mission.id}
                            onClick={() => void handleClaim(mission)}
                            className="min-h-10 w-full rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 sm:min-h-9 sm:w-auto"
                          >
                            {claimingId === mission.id ? (
                              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="mr-1.5 size-3.5" />
                            )}
                            Klaim Reward
                          </Button>
                        ) : (
                          <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="min-h-10 w-full rounded-xl px-3.5 text-xs sm:min-h-9 sm:w-auto"
                          >
                            <Link href={mission.cta_href}>
                              {mission.cta_label}
                              <ArrowRight className="ml-1.5 size-3.5" />
                            </Link>
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* SECTION 5: BADGES / LENCANA QUEST (Moved from /achievements) */}
        <section
          id="missions-badges"
          className="scroll-mt-24 space-y-4 border-t border-border/70 pt-8"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
                <Medal className="size-5 text-indigo-500" />
                Lencana Quest Khusus
              </h2>
              <p className="text-xs text-muted-foreground">
                Lencana adalah hadiah dari setiap perjalanan quest khusus. Klaim misi terkait di atas untuk membuka lencana.
              </p>
            </div>
            <span className="text-xs font-semibold tabular-nums text-muted-foreground">
              {unlockedBadgesCount} / {badges.length} terbuka
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {badges.map((badge) => {
              const Icon = getBadgeIcon(badge.icon);
              const rarity = getRarityLabel(badge.rarity);
              const pct = Math.min(100, Math.round((badge.progress / Math.max(1, badge.target)) * 100));
              return (
                <Card
                  key={badge.id}
                  className={`border-border/70 transition-all ${
                    badge.unlocked
                      ? 'hover:border-primary/40 hover:shadow-sm'
                      : 'border-dashed bg-muted/20 opacity-85'
                  }`}
                >
                  <CardContent className="flex h-full flex-col justify-between p-5">
                    <div>
                      <div className="mb-3 flex items-start justify-between gap-2">
                        <div
                          className={`flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm ${
                            badge.unlocked ? badge.accent_color : 'from-muted to-muted-foreground/30 text-muted-foreground'
                          }`}
                        >
                          <Icon className="size-6" />
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          {badge.unlocked ? (
                            <Badge
                              variant="outline"
                              className="gap-1 border-emerald-500/25 bg-emerald-500/10 text-[10px] font-bold text-emerald-600 dark:text-emerald-400"
                            >
                              <CheckCircle2 className="size-3" /> Terbuka
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 text-[10px] text-muted-foreground">
                              <Lock className="size-3" /> Terkunci
                            </Badge>
                          )}
                          <Badge variant="outline" className={`px-1.5 py-0 text-[9px] font-semibold ${rarity.className}`}>
                            {rarity.label}
                          </Badge>
                        </div>
                      </div>

                      <h3 className="mb-1 text-sm font-bold text-foreground">{badge.title}</h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {badge.description}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-border/50 pt-3">
                      {badge.unlocked ? (
                        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Sparkles className="size-3 text-amber-500" />
                          Dibuka pada {formatDate(badge.unlocked_at)}
                        </span>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                            <span>Progres Quest</span>
                            <span className="font-semibold tabular-nums text-foreground">
                              {badge.progress}/{badge.target}
                            </span>
                          </div>
                          <Progress value={pct} className="h-1.5" />
                          {badge.mission_id && (
                            <Button
                              type="button"
                              variant={badge.mission_can_claim ? 'default' : 'ghost'}
                              size="sm"
                              onClick={() => {
                                setActiveFilter('special');
                                jumpToSection('missions-list');
                              }}
                              className="mt-1 h-7 w-full rounded-lg text-[11px]"
                            >
                              {badge.mission_can_claim ? 'Klaim di Daftar Misi' : 'Lihat Quest Terkait'}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </div>

      {/* Mobile backdrop */}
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

      {/* Bottom-Left Floating Page Navigation Dock */}
      <div
        ref={dockRef}
        aria-label="Navigasi bagian halaman Missions"
        className="fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6"
      >
        <AnimatePresence>
          {dockOpen && (
            <motion.div
              key="missions-page-nav-panel"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-full left-0 mb-3 flex max-h-[68vh] w-[calc(100vw-24px)] max-w-[320px] flex-col overflow-hidden rounded-2xl border border-border bg-card/98 shadow-2xl backdrop-blur-md"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ListTree className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold leading-tight text-foreground">
                      Navigasi Missions
                    </h3>
                    <p className="truncate text-[11px] leading-tight text-muted-foreground tabular-nums">
                      {sections.length} bagian halaman
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  aria-label="Tutup panel navigasi"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-1.5 overflow-y-auto p-3">
                {sections.map((sec, idx) => {
                  const isActive = activeSectionId === sec.id;
                  const Icon = sec.icon;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => jumpToSection(sec.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-primary/35 bg-primary/5'
                          : 'border-border/60 bg-background/50 hover:bg-muted/60'
                      }`}
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-xs ${
                            isActive
                              ? 'font-semibold text-foreground'
                              : 'font-medium text-foreground/90'
                          }`}
                        >
                          {idx + 1}. {sec.label}
                        </p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {sec.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-border bg-muted/20 p-3">
                <Link
                  href="/achievements"
                  onClick={() => setDockOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <Trophy className="size-3.5 text-amber-500" />
                  Buka Achievement &amp; Leaderboard
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col items-stretch gap-1 rounded-2xl border border-border/90 bg-card/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-expanded={dockOpen}
            aria-label="Buka navigasi halaman Missions"
            title="Navigasi Halaman Missions"
            className={`relative flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              dockOpen
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {dockOpen ? (
              <X className="size-4 shrink-0" />
            ) : (
              <ListTree className="size-4 shrink-0" />
            )}
            <span className="text-[11px] font-semibold tabular-nums">
              {dockOpen ? 'Tutup' : `${activeIndex + 1}/${sections.length}`}
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}
