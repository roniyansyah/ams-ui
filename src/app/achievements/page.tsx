'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  ListTree,
  Loader2,
  Medal,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Swords,
  Target,
  Trophy,
  User,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

interface RankTier {
  id: number;
  key: string;
  title: string;
  min_exp: number;
  description: string;
}

interface AchievementStats {
  exp: number;
  current_rank: RankTier;
  next_rank: RankTier | null;
  rank_progress_pct: number;
  missions_completed: number;
  missions_total: number;
  badges_unlocked: number;
  badges_total: number;
  certificates_count: number;
  certificates_total: number;
  current_streak: number;
  best_streak: number;
  total_study_days: number;
  points_earned: number;
  points_balance: number;
  leaderboard_rank_global: number | null;
  leaderboard_rank_branch: number | null;
  total_students_global: number;
  total_students_branch: number;
  branch_name: string;
}

interface PlatformTotals {
  total_students: number;
  total_missions: number;
  total_badges: number;
  total_issued_certificates: number;
}

interface CertificateRecord {
  id: number;
  certificate_number: string;
  program_name: string;
  batch_name: string;
  student_name: string;
  approval_status: string;
  status: string;
  issued_at: string;
  revoked_at: string | null;
  notes?: string;
}

interface LeaderboardEntry {
  position: number;
  user_id: number;
  name: string;
  avatar_url: string | null;
  branch_id: number | null;
  branch_name: string;
  exp: number;
  points_earned: number;
  points_balance: number;
  rank_key: string;
  rank_title: string;
  missions_completed: number;
  badges_count: number;
  certificates_count: number;
  best_streak: number;
  current_streak: number;
}

interface AchievementLogItem {
  id: number;
  user_id: number;
  user_name: string;
  avatar_url: string | null;
  branch_id: number | null;
  branch_name: string;
  rank_title: string;
  rank_key: string;
  event_type: 'mission_completed' | 'rank_up' | 'badge_unlocked' | 'certificate_issued' | 'streak_milestone';
  title: string;
  description: string;
  exp_delta: number;
  point_delta: number;
  reference_type: string | null;
  reference_id: number | null;
  created_at: string;
}

interface VerifiedCertificate {
  certificate_number: string;
  is_valid: boolean;
  status: string;
  student_name: string;
  program_name: string;
  batch_name: string;
  issued_at: string;
  revoked_at: string | null;
  verification_url: string;
}

interface SectionItem {
  id: string;
  label: string;
  description: string;
  icon: typeof Trophy;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getRankIcon(key?: string) {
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

function getEventMeta(eventType: AchievementLogItem['event_type']) {
  switch (eventType) {
    case 'rank_up':
      return {
        label: 'Naik Rank',
        icon: Crown,
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
        iconClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
      };
    case 'badge_unlocked':
      return {
        label: 'Lencana',
        icon: Medal,
        badgeClass: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400',
        iconClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
      };
    case 'certificate_issued':
      return {
        label: 'Sertifikat',
        icon: Award,
        badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
        iconClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
      };
    case 'streak_milestone':
      return {
        label: 'Streak',
        icon: Flame,
        badgeClass: 'border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400',
        iconClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
      };
    default:
      return {
        label: 'Misi',
        icon: Target,
        badgeClass: 'border-primary/25 bg-primary/10 text-primary',
        iconClass: 'bg-primary/12 text-primary',
      };
  }
}

function formatDate(iso: string): string {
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

function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Baru saja';
    if (diffMin < 60) return `${diffMin} menit lalu`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} jam lalu`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 30) return `${diffDay} hari lalu`;
    return formatDate(iso);
  } catch {
    return '';
  }
}

const RELATED_GROUPS = [
  {
    id: 'missions',
    title: 'Misi, Streak & Lencana',
    subtitle: 'Sumber utama EXP, kenaikan Rank & quest khusus',
    surfaceClass: 'from-primary/[0.08] via-primary/[0.03] to-card border-primary/20',
    accentClass: 'bg-primary/12 text-primary',
    links: [
      {
        href: '/missions',
        label: 'Daftar Misi & Rank',
        desc: 'Selesaikan misi untuk naik Rank',
        icon: Target,
      },
      {
        href: '/missions#missions-streak',
        label: 'Study Streak Harian',
        desc: 'Check-in & jaga konsistensi belajar',
        icon: Flame,
      },
      {
        href: '/missions#missions-badges',
        label: 'Koleksi Lencana Quest',
        desc: 'Klaim lencana dari quest khusus',
        icon: Medal,
      },
    ],
  },
  {
    id: 'account',
    title: 'Poin & Identitas Akun',
    subtitle: 'Tukar poin prestasi & kelola profil siswa',
    surfaceClass: 'from-emerald-500/[0.08] via-emerald-500/[0.03] to-card border-emerald-500/20',
    accentClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
    links: [
      {
        href: '/saldo-dan-points',
        label: 'Saldo & Poin Reward',
        desc: 'Riwayat perolehan & penukaran poin',
        icon: Coins,
      },
      {
        href: '/profile',
        label: 'Profil Pengguna',
        desc: 'Identitas resmi untuk sertifikat',
        icon: User,
      },
    ],
  },
];

export default function AchievementsPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [refreshingBoard, setRefreshingBoard] = useState(false);
  const [scope, setScope] = useState<'global' | 'branch'>('global');

  const [stats, setStats] = useState<AchievementStats | null>(null);
  const [platformTotals, setPlatformTotals] = useState<PlatformTotals | null>(null);
  const [myCertificates, setMyCertificates] = useState<CertificateRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [logs, setLogs] = useState<AchievementLogItem[]>([]);

  // Certificate verification checker state
  const [serialQuery, setSerialQuery] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifiedCertificate | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [copiedSerial, setCopiedSerial] = useState<string | null>(null);

  // Floating bottom-left page navigation dock
  const [dockOpen, setDockOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState('achievements-stats');
  const dockRef = useRef<HTMLDivElement | null>(null);

  const sections = useMemo<SectionItem[]>(
    () => [
      {
        id: 'achievements-stats',
        label: 'Statistik Umum',
        description: 'Rank, EXP, misi, lencana & streak terbaik',
        icon: Trophy,
      },
      {
        id: 'achievements-leaderboard',
        label: 'Leaderboard Siswa',
        description: 'Peringkat EXP & log pencapaian',
        icon: Activity,
      },
      {
        id: 'achievements-certificates',
        label: 'Sertifikat & Verifikasi',
        description: 'Sertifikat saya & cek keaslian',
        icon: ShieldCheck,
      },
      {
        id: 'achievements-shortcuts',
        label: 'Halaman Terkait',
        description: 'Pintasan ke Misi, Streak & Poin',
        icon: Sparkles,
      },
    ],
    []
  );

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.achievements.summary();
      if (res?.data) {
        setStats(res.data.stats);
        setPlatformTotals(res.data.platform_totals);
        setMyCertificates(Array.isArray(res.data.my_certificates) ? res.data.my_certificates : []);
        setLeaderboard(Array.isArray(res.data.leaderboard) ? res.data.leaderboard : []);
        setLogs(Array.isArray(res.data.logs) ? res.data.logs : []);
      }
    } catch (err) {
      console.error('Failed to load achievement summary:', err);
      alertActions.error('Gagal memuat pencapaian', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLeaderboardByScope = useCallback(async (nextScope: 'global' | 'branch') => {
    setRefreshingBoard(true);
    try {
      const res = await apiClient.achievements.leaderboard({ scope: nextScope, limit: 20 });
      if (res?.data) {
        setScope(res.data.scope);
        setLeaderboard(Array.isArray(res.data.leaderboard) ? res.data.leaderboard : []);
        setLogs(Array.isArray(res.data.logs) ? res.data.logs : []);
      }
    } catch (err) {
      console.error('Failed to refresh leaderboard:', err);
      alertActions.error('Gagal memuat leaderboard', getErrorMessage(err));
    } finally {
      setRefreshingBoard(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) {
      void loadSummary();
    }
  }, [authLoading, isAuthenticated, loadSummary]);

  // Close floating dock on outside click or Escape key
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
      let current = sections[0]?.id ?? 'achievements-stats';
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

  const handleVerifyCertificate = async (e?: React.FormEvent, presetSerial?: string) => {
    e?.preventDefault();
    const cleaned = (presetSerial ?? serialQuery).trim();
    if (!cleaned) {
      setVerifyError('Masukkan nomor seri sertifikat terlebih dahulu.');
      setVerifyResult(null);
      return;
    }
    if (presetSerial) setSerialQuery(presetSerial);

    setVerifying(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const res = await apiClient.certificates.verify(cleaned);
      if (res?.data) {
        setVerifyResult(res.data);
      } else {
        setVerifyError(`Nomor seri "${cleaned}" tidak ditemukan.`);
      }
    } catch (err) {
      setVerifyError(getErrorMessage(err, `Nomor seri "${cleaned}" tidak terdaftar atau tidak valid.`));
    } finally {
      setVerifying(false);
    }
  };

  const handleCopyVerifyUrl = async (serial: string) => {
    try {
      const fullUrl = `${window.location.origin}/certificates/verify/${serial}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedSerial(serial);
      alertActions.success('Tautan disalin', `Link verifikasi ${serial} siap dibagikan.`);
      setTimeout(() => setCopiedSerial((prev) => (prev === serial ? null : prev)), 2000);
    } catch {
      alertActions.error('Gagal menyalin', 'Salin nomor seri secara manual.');
    }
  };

  const activeIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSectionId)
  );
  const CurrentRankIcon = getRankIcon(stats?.current_rank?.key);

  if (loading && !platformTotals) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat statistik, leaderboard & sertifikat..." />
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
            Prestasi &amp; Rekam Jejak
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              <Trophy className="size-7 text-amber-500" />
              Achievement &amp; Prestasi
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Statistik umum Rank &amp; EXP, leaderboard siswa beserta log pencapaian, serta verifikasi sertifikat resmi.
            </p>
          </div>

          <Button
            size="sm"
            asChild
            className="h-9 gap-1.5 self-start rounded-xl text-xs sm:self-auto"
          >
            <Link href="/missions">
              <Target className="size-3.5" />
              Selesaikan Misi &amp; Klaim EXP
            </Link>
          </Button>
        </div>
      </header>

      <div className="space-y-12">
        {/* SECTION 1: STATISTIK UMUM */}
        <section id="achievements-stats" className="scroll-mt-24 space-y-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                1. Statistik Umum Pencapaian
              </h2>
              <p className="text-xs text-muted-foreground">
                Ringkasan Rank, EXP, misi terselesaikan, lencana, sertifikat, dan rekor belajar terbaik Anda.
              </p>
            </div>
            <Link
              href="/missions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Aturan main &amp; klaim hadiah di /missions
              <ArrowRight className="size-3" />
            </Link>
          </div>

          {stats ? (
            <>
              {/* Rank & EXP Spotlight Banner */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-zinc-900 to-amber-700 p-6 text-white shadow-lg sm:p-8">
                <div
                  className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-amber-400/20 blur-3xl"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute -bottom-20 -left-16 size-56 rounded-full bg-indigo-500/25 blur-3xl"
                  aria-hidden="true"
                />

                <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      <CurrentRankIcon className="size-3.5" />
                      Gelar Rank Saat Ini
                    </p>
                    <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                      {stats.current_rank.title}
                    </h3>
                    <p className="max-w-lg text-xs text-zinc-200 sm:text-sm">
                      {stats.current_rank.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:min-w-[240px]">
                    <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
                      <p className="text-[11px] text-zinc-300">Total EXP</p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-amber-300 sm:text-xl">
                        {stats.exp.toLocaleString('id-ID')}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
                      <p className="text-[11px] text-zinc-300">Peringkat</p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-300 sm:text-xl">
                        {stats.leaderboard_rank_global ? `#${stats.leaderboard_rank_global}` : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative z-10 mt-5 space-y-2 border-t border-white/15 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-100">
                      <Zap className="size-3.5 text-amber-300" />
                      {stats.next_rank
                        ? `Menuju Rank ${stats.next_rank.title}`
                        : 'Rank Tertinggi Tercapai'}
                    </span>
                    <span className="tabular-nums text-zinc-200">
                      {stats.next_rank
                        ? `${stats.exp.toLocaleString('id-ID')} / ${stats.next_rank.min_exp.toLocaleString('id-ID')} EXP`
                        : `${stats.exp.toLocaleString('id-ID')} EXP`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
                      style={{ width: `${stats.rank_progress_pct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Aggregated Stat Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <Link
                  href="/missions"
                  className="group rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] via-primary/[0.03] to-card p-4 transition-colors hover:border-primary/40"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">Misi Selesai</span>
                    <Target className="size-4 text-primary" />
                  </div>
                  <p className="text-xl font-bold tabular-nums text-foreground">
                    {stats.missions_completed}
                    <span className="text-xs font-normal text-muted-foreground">
                      /{stats.missions_total}
                    </span>
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-primary">Buka /missions →</p>
                </Link>

                <Link
                  href="/missions#missions-badges"
                  className="group rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/[0.08] via-indigo-500/[0.03] to-card p-4 transition-colors hover:border-indigo-500/40"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">Lencana Quest</span>
                    <Medal className="size-4 text-indigo-500" />
                  </div>
                  <p className="text-xl font-bold tabular-nums text-foreground">
                    {stats.badges_unlocked}
                    <span className="text-xs font-normal text-muted-foreground">
                      /{stats.badges_total}
                    </span>
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                    Lihat di /missions →
                  </p>
                </Link>

                <button
                  type="button"
                  onClick={() => jumpToSection('achievements-certificates')}
                  className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.08] via-emerald-500/[0.03] to-card p-4 text-left transition-colors hover:border-emerald-500/40"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">Sertifikat</span>
                    <Award className="size-4 text-emerald-500" />
                  </div>
                  <p className="text-xl font-bold tabular-nums text-foreground">
                    {stats.certificates_count}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Terverifikasi resmi
                  </p>
                </button>

                <Link
                  href="/missions#missions-streak"
                  className="group rounded-2xl border border-orange-500/20 bg-gradient-to-br from-orange-500/[0.09] via-orange-500/[0.03] to-card p-4 transition-colors hover:border-orange-500/40"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">Streak Terbaik</span>
                    <Flame className="size-4 text-orange-500" />
                  </div>
                  <p className="text-xl font-bold tabular-nums text-foreground">
                    {stats.best_streak}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">hari</span>
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-orange-600 dark:text-orange-400">
                    Aktif {stats.current_streak} hari →
                  </p>
                </Link>

                <button
                  type="button"
                  onClick={() => jumpToSection('achievements-leaderboard')}
                  className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/[0.09] via-amber-500/[0.03] to-card p-4 text-left transition-colors hover:border-amber-500/40"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">Posisi Cabang</span>
                    <Trophy className="size-4 text-amber-500" />
                  </div>
                  <p className="text-xl font-bold tabular-nums text-foreground">
                    {stats.leaderboard_rank_branch ? `#${stats.leaderboard_rank_branch}` : '—'}
                  </p>
                  <p className="mt-1 truncate text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                    {stats.branch_name}
                  </p>
                </button>

                <Link
                  href="/saldo-dan-points"
                  className="group rounded-2xl border border-border/80 bg-gradient-to-br from-muted/50 via-muted/20 to-card p-4 transition-colors hover:border-border"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">Poin Diraih</span>
                    <Coins className="size-4 text-amber-500" />
                  </div>
                  <p className="text-xl font-bold tabular-nums text-foreground">
                    {stats.points_earned.toLocaleString('id-ID')}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-muted-foreground">
                    Sisa {stats.points_balance.toLocaleString('id-ID')} pts
                  </p>
                </Link>
              </div>
            </>
          ) : (
            <Card className="border-border/70 bg-gradient-to-br from-primary/[0.06] via-card to-amber-500/[0.06]">
              <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Ringkasan Komunitas Belajar
                  </p>
                  <h3 className="text-lg font-bold text-foreground">
                    Masuk untuk melihat Rank, EXP &amp; Statistik Pribadi Anda
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {platformTotals
                      ? `${platformTotals.total_students} siswa aktif • ${platformTotals.total_missions} misi tersedia • ${platformTotals.total_badges} lencana quest • ${platformTotals.total_issued_certificates} sertifikat terbit.`
                      : 'Anda tetap dapat memantau leaderboard siswa dan mengecek keaslian sertifikat di bawah.'}
                  </p>
                </div>
                <Button asChild size="sm" className="shrink-0 rounded-xl">
                  <Link href="/auth/login?redirect=/achievements">Masuk ke Akun</Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </section>

        {/* SECTION 2: LEADERBOARD SISWA & LOG PENCAPAIAN */}
        <section
          id="achievements-leaderboard"
          className="scroll-mt-24 space-y-5 border-t border-border/70 pt-10"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                2. Leaderboard Siswa &amp; Log Pencapaian
              </h2>
              <p className="text-xs text-muted-foreground">
                Peringkat siswa berdasarkan EXP dan gelar Rank, lengkap dengan riwayat pencapaian terbaru.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAuthenticated && (
                <div className="inline-flex rounded-xl border border-border bg-muted/60 p-1">
                  <button
                    type="button"
                    onClick={() => void loadLeaderboardByScope('global')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      scope === 'global'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Global
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadLeaderboardByScope('branch')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      scope === 'branch'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Cabang Saya
                  </button>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadLeaderboardByScope(scope)}
                disabled={refreshingBoard}
                className="h-8 rounded-xl text-xs"
              >
                <RefreshCw
                  className={`mr-1.5 size-3.5 ${refreshingBoard ? 'animate-spin' : ''}`}
                />
                Segarkan
              </Button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Leaderboard List */}
            <Card className="overflow-hidden border-border/70 lg:col-span-7">
              <CardHeader className="border-b border-border/60 bg-muted/20 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                      <Trophy className="size-4 text-amber-500" />
                      Papan Peringkat Siswa ({scope === 'branch' ? 'Cabang' : 'Global'})
                    </CardTitle>
                    <CardDescription className="text-[11px]">
                      Diurutkan dari total EXP tertinggi, lalu poin &amp; lencana quest.
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    Top {leaderboard.length}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {leaderboard.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    Belum ada data peringkat siswa.
                  </div>
                ) : (
                  <div className="divide-y divide-border/50">
                    {leaderboard.map((entry) => {
                      const isMe = Boolean(user && Number(user.id) === Number(entry.user_id));
                      const RankIcon = getRankIcon(entry.rank_key);
                      const isTop1 = entry.position === 1;
                      const isTop2 = entry.position === 2;
                      const isTop3 = entry.position === 3;
                      return (
                        <div
                          key={entry.user_id}
                          className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                            isMe
                              ? 'bg-primary/[0.07]'
                              : isTop1
                                ? 'bg-amber-500/[0.08]'
                                : isTop2
                                  ? 'bg-muted/40'
                                  : isTop3
                                    ? 'bg-orange-500/[0.05]'
                                    : 'hover:bg-muted/25'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex size-7 shrink-0 items-center justify-center text-xs font-bold">
                              {isTop1 ? (
                                <span
                                  className="flex size-7 items-center justify-center rounded-full bg-amber-500 text-white shadow-sm"
                                  aria-label="Peringkat 1"
                                >
                                  1
                                </span>
                              ) : isTop2 ? (
                                <span
                                  className="flex size-7 items-center justify-center rounded-full bg-zinc-400 text-white"
                                  aria-label="Peringkat 2"
                                >
                                  2
                                </span>
                              ) : isTop3 ? (
                                <span
                                  className="flex size-7 items-center justify-center rounded-full bg-amber-700 text-white"
                                  aria-label="Peringkat 3"
                                >
                                  3
                                </span>
                              ) : (
                                <span className="tabular-nums text-muted-foreground">
                                  #{entry.position}
                                </span>
                              )}
                            </div>

                            <Avatar className="size-9 shrink-0 border border-border">
                              <AvatarImage src={entry.avatar_url || undefined} />
                              <AvatarFallback className="text-[11px] font-bold">
                                {getInitials(entry.name)}
                              </AvatarFallback>
                            </Avatar>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {entry.name}
                                </p>
                                {isMe && (
                                  <Badge
                                    variant="outline"
                                    className="border-primary/30 bg-primary/15 px-1.5 py-0 text-[10px] text-primary"
                                  >
                                    Anda
                                  </Badge>
                                )}
                              </div>

                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                                <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                                  <RankIcon className="size-3 text-amber-500" />
                                  {entry.rank_title}
                                </span>
                                <span className="truncate">{entry.branch_name}</span>
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground tabular-nums">
                                <span>{entry.missions_completed} misi</span>
                                <span>{entry.badges_count} lencana</span>
                                <span>{entry.certificates_count} sertifikat</span>
                                <span>Rekor {entry.best_streak}h</span>
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-foreground">
                              <Zap className="size-3.5 text-amber-500" />
                              {entry.exp.toLocaleString('id-ID')}
                            </p>
                            <p className="text-[10px] font-medium tabular-nums text-muted-foreground">
                              EXP • {entry.points_earned.toLocaleString('id-ID')} pts
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Real-Time Achievement Activity Log */}
            <Card className="flex flex-col overflow-hidden border-border/70 lg:col-span-5">
              <CardHeader className="border-b border-border/60 bg-muted/20 pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Activity className="size-4 text-primary" />
                  Log Pencapaian Terbaru
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Setiap kenaikan Rank, misi, lencana, streak milestone &amp; sertifikat tercatat di sini.
                </CardDescription>
              </CardHeader>
              <CardContent className="max-h-[520px] flex-1 overflow-y-auto p-0">
                {logs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    Belum ada log pencapaian siswa.
                  </div>
                ) : (
                  <div className="divide-y divide-border/50">
                    {logs.map((log) => {
                      const meta = getEventMeta(log.event_type);
                      const EventIcon = meta.icon;
                      return (
                        <div key={log.id} className="flex items-start gap-3 px-4 py-3.5">
                          <span
                            className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${meta.iconClass}`}
                          >
                            <EventIcon className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="truncate text-xs font-semibold text-foreground">
                                {log.user_name}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {formatRelativeTime(log.created_at)}
                              </span>
                            </div>
                            <p className="text-xs font-medium leading-snug text-foreground/90">
                              {log.title}
                            </p>
                            {log.description && (
                              <p className="text-[11px] leading-relaxed text-muted-foreground">
                                {log.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <Badge
                                variant="outline"
                                className={`px-1.5 py-0 text-[10px] font-semibold ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </Badge>
                              {log.exp_delta > 0 && (
                                <span className="text-[10px] font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                                  +{log.exp_delta} EXP
                                </span>
                              )}
                              {log.point_delta > 0 && (
                                <span className="text-[10px] font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                                  +{log.point_delta} pts
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* SECTION 3: SERTIFIKAT & VERIFIKASI KEASLIAN */}
        <section
          id="achievements-certificates"
          className="scroll-mt-24 space-y-5 border-t border-border/70 pt-10"
        >
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              3. Sertifikat &amp; Cek Keaslian Sertifikat
            </h2>
            <p className="text-xs text-muted-foreground">
              Kelola sertifikat resmi Anda dan verifikasi keaslian nomor seri sertifikat siswa lain.
            </p>
          </div>

          {/* Public Certificate Verification Checker */}
          <Card className="border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.06] via-card to-primary/[0.04]">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold sm:text-base">
                <ShieldCheck className="size-5 text-emerald-600 dark:text-emerald-400" />
                Cek Keaslian Sertifikat Orang Lain
              </CardTitle>
              <CardDescription className="text-xs">
                Masukkan nomor seri yang tertera pada dokumen sertifikat Arkanin untuk memastikan status keabsahannya.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => void handleVerifyCertificate(e)}
                className="flex flex-col gap-2.5 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={serialQuery}
                    onChange={(e) => setSerialQuery(e.target.value)}
                    placeholder="Contoh: CERT-ARK-2026-091"
                    className="h-10 rounded-xl bg-background pl-9 font-mono text-xs sm:text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={verifying}
                  className="h-10 shrink-0 rounded-xl px-5 text-xs font-semibold"
                >
                  {verifying ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="mr-1.5 size-4" />
                  )}
                  Verifikasi Sertifikat
                </Button>
              </form>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span>Coba contoh cepat:</span>
                <button
                  type="button"
                  onClick={() => void handleVerifyCertificate(undefined, 'CERT-ARK-2026-091')}
                  className="rounded-lg border border-border bg-background px-2 py-0.5 font-mono font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  CERT-ARK-2026-091
                </button>
              </div>

              {verifyError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Sertifikat Tidak Ditemukan</p>
                    <p className="mt-0.5 opacity-90">{verifyError}</p>
                  </div>
                </div>
              )}

              {verifyResult && (
                <div
                  className={`rounded-2xl border p-4 sm:p-5 ${
                    verifyResult.is_valid
                      ? 'border-emerald-500/35 bg-emerald-500/[0.08]'
                      : 'border-destructive/30 bg-destructive/[0.08]'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {verifyResult.is_valid ? (
                          <Badge className="gap-1 bg-emerald-600 text-[10px] text-white hover:bg-emerald-600">
                            <CheckCircle2 className="size-3" /> Sah &amp; Terverifikasi
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="gap-1 text-[10px]">
                            <XCircle className="size-3" /> Tidak Aktif / Dicabut ({verifyResult.status})
                          </Badge>
                        )}
                        <span className="font-mono text-xs text-muted-foreground">
                          {verifyResult.certificate_number}
                        </span>
                      </div>

                      <h4 className="text-base font-bold text-foreground">
                        {verifyResult.student_name}
                      </h4>
                      <p className="text-xs text-foreground/85">
                        {verifyResult.program_name} • {verifyResult.batch_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Diterbitkan pada {formatDate(verifyResult.issued_at)}
                        {verifyResult.revoked_at
                          ? ` • Dicabut pada ${formatDate(verifyResult.revoked_at)}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleCopyVerifyUrl(verifyResult.certificate_number)}
                        className="h-8 rounded-xl bg-background text-xs"
                      >
                        <Copy className="mr-1.5 size-3.5" />
                        {copiedSerial === verifyResult.certificate_number ? 'Disalin' : 'Salin Link'}
                      </Button>
                      <Button asChild size="sm" className="h-8 rounded-xl text-xs">
                        <Link href={verifyResult.verification_url}>
                          Buka Dokumen
                          <ExternalLink className="ml-1.5 size-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* My Certificates List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">Sertifikat Resmi Saya</h3>
              <span className="text-xs text-muted-foreground tabular-nums">
                {myCertificates.length} dokumen
              </span>
            </div>

            {!isAuthenticated ? (
              <Card className="border-dashed border-border/80 bg-muted/20">
                <CardContent className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                  <Award className="size-8 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    Masuk ke akun Anda untuk melihat dan membagikan koleksi sertifikat resmi yang telah terbit.
                  </p>
                  <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
                    <Link href="/auth/login?redirect=/achievements">Masuk ke Akun</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : myCertificates.length === 0 ? (
              <Card className="border-dashed border-border/80 bg-muted/20">
                <CardContent className="flex flex-col items-center justify-center gap-2 p-8 text-center">
                  <Award className="size-8 text-muted-foreground" />
                  <p className="text-sm font-semibold text-foreground">Belum ada sertifikat terbit</p>
                  <p className="max-w-sm text-xs text-muted-foreground">
                    Penuhi syarat kelulusan CBT dan kehadiran di program belajar Anda untuk menerima sertifikat resmi otomatis.
                  </p>
                  <Button asChild variant="outline" size="sm" className="mt-1 rounded-xl text-xs">
                    <Link href="/workspace">Buka Workspace Belajar</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {myCertificates.map((cert) => {
                  const isIssued = cert.status === 'issued' && !cert.revoked_at;
                  const isRevoked = cert.status === 'revoked' || Boolean(cert.revoked_at);
                  return (
                    <Card
                      key={cert.id}
                      className="border-border/70 transition-colors hover:border-primary/40"
                    >
                      <CardHeader className="pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge variant="outline" className="font-mono text-[10px] text-primary border-primary/30">
                            {cert.certificate_number}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">
                            {formatDate(cert.issued_at)}
                          </span>
                        </div>
                        <CardTitle className="mt-2 text-base font-bold text-foreground">
                          {cert.program_name}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {cert.student_name} • {cert.batch_name}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div
                          className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-semibold ${
                            isIssued
                              ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : isRevoked
                                ? 'border-destructive/20 bg-destructive/10 text-destructive'
                                : 'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {isIssued ? (
                            <CheckCircle2 className="size-4 shrink-0" />
                          ) : isRevoked ? (
                            <XCircle className="size-4 shrink-0" />
                          ) : (
                            <ShieldCheck className="size-4 shrink-0" />
                          )}
                          <span>
                            {isIssued
                              ? 'Terverifikasi Sah & Resmi'
                              : isRevoked
                                ? 'Dicabut (Revoked)'
                                : 'Menunggu Validasi Admin'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <Button asChild size="sm" className="flex-1 rounded-xl text-xs">
                            <Link href={`/certificates/verify/${cert.certificate_number}`}>
                              <ExternalLink className="mr-1.5 size-3.5" />
                              Lihat &amp; Cetak PDF
                            </Link>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleCopyVerifyUrl(cert.certificate_number)}
                            className="rounded-xl text-xs"
                          >
                            <Copy className="mr-1.5 size-3.5" />
                            {copiedSerial === cert.certificate_number ? 'Disalin' : 'Salin Link'}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 4: HALAMAN TERKAIT */}
        <section
          id="achievements-shortcuts"
          className="scroll-mt-24 space-y-5 border-t border-border/70 pt-10"
        >
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Halaman Terkait
            </h2>
            <p className="text-xs text-muted-foreground">
              Study Streak dan Lencana Quest sekarang terpusat di halaman Misi agar alur selesai misi → EXP → Rank lebih jelas.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {RELATED_GROUPS.map((group) => (
              <div
                key={group.id}
                className={`flex flex-col rounded-2xl border bg-gradient-to-br p-4 ${group.surfaceClass}`}
              >
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-foreground">{group.title}</h3>
                  <p className="text-[11px] text-muted-foreground">{group.subtitle}</p>
                </div>

                <div className="space-y-2">
                  {group.links.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="group flex items-center justify-between gap-2.5 rounded-xl border border-border/60 bg-card/85 px-3 py-2.5 backdrop-blur-sm transition-colors hover:border-border hover:bg-card"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${group.accentClass}`}
                          >
                            <Icon className="size-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {item.label}
                            </p>
                            <p className="truncate text-[10px] text-muted-foreground">
                              {item.desc}
                            </p>
                          </div>
                        </div>
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Mobile backdrop when floating panel is open */}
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

      {/* Bottom-Left Floating Page Navigation Dock (consistent with /profile, /settings & Schedule) */}
      <div
        ref={dockRef}
        aria-label="Navigasi bagian halaman Achievement"
        className="fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6"
      >
        <AnimatePresence>
          {dockOpen && (
            <motion.div
              key="achievements-page-nav-panel"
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
                      Navigasi Achievement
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
                  href="/missions"
                  onClick={() => setDockOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <Target className="size-3.5 text-primary" />
                  Buka Misi, Streak &amp; Lencana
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
            aria-label="Buka navigasi halaman Achievement"
            title="Navigasi Halaman Achievement"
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
