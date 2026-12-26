'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Crown,
  Loader2,
  Shield,
  Sparkles,
  Swords,
  Target,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

type MissionCategoryTab = 'all' | 'daily' | 'weekly' | 'milestone';

interface RankTier {
  id: number;
  key: string;
  title: string;
  min_exp: number;
  description: string;
}

interface MissionItem {
  id: number;
  title: string;
  description: string;
  category: 'daily' | 'weekly' | 'milestone';
  exp_reward: number;
  point_reward: number;
  target: number;
  progress: number;
  is_completed: boolean;
  is_claimed: boolean;
  can_claim: boolean;
  cta_label: string;
  cta_href: string;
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

function getCategoryLabel(cat: MissionItem['category']) {
  if (cat === 'daily') return 'Harian';
  if (cat === 'weekly') return 'Mingguan';
  return 'Milestone';
}

export default function MissionsPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<MissionCategoryTab>('all');

  const [exp, setExp] = useState(0);
  const [currentRank, setCurrentRank] = useState<RankTier | null>(null);
  const [nextRank, setNextRank] = useState<RankTier | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [ranks, setRanks] = useState<RankTier[]>([]);
  const [missions, setMissions] = useState<MissionItem[]>([]);

  const fetchMissions = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.missions.me();
      if (res?.data) {
        setExp(res.data.exp ?? 0);
        setCurrentRank(res.data.current_rank ?? null);
        setNextRank(res.data.next_rank ?? null);
        setProgressPct(res.data.rank_progress_pct ?? 0);
        setRanks(Array.isArray(res.data.ranks) ? res.data.ranks : []);
        setMissions(Array.isArray(res.data.missions) ? res.data.missions : []);
      }
    } catch (err) {
      console.error('Failed to load missions:', err);
      alertActions.error('Gagal memuat misi', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void fetchMissions();
  }, [fetchMissions]);

  const handleClaim = async (mission: MissionItem) => {
    setClaimingId(mission.id);
    try {
      const res = await apiClient.missions.claim(mission.id);
      if (res?.data) {
        setExp(res.data.exp ?? 0);
        setCurrentRank(res.data.current_rank ?? null);
        setNextRank(res.data.next_rank ?? null);
        setProgressPct(res.data.rank_progress_pct ?? 0);
        setRanks(Array.isArray(res.data.ranks) ? res.data.ranks : []);
        setMissions(Array.isArray(res.data.missions) ? res.data.missions : []);

        if (res.data.leveled_up) {
          alertActions.success(
            `Naik Rank: ${res.data.current_rank.title}!`,
            `Selamat, Anda naik dari ${res.data.previous_rank.title} ke ${res.data.current_rank.title}!`
          );
        } else {
          alertActions.success(
            'Reward Diklaim',
            `+${mission.exp_reward} EXP${mission.point_reward > 0 ? ` & +${mission.point_reward} Poin` : ''} ditambahkan.`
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
    if (activeTab === 'all') return missions;
    return missions.filter((m) => m.category === activeTab);
  }, [missions, activeTab]);

  const claimableCount = missions.filter((m) => m.can_claim).length;
  const claimedCount = missions.filter((m) => m.is_claimed).length;
  const CurrentRankIcon = getRankIcon(currentRank?.key || 'novice');

  if (authLoading || (loading && isAuthenticated && missions.length === 0)) {
    return (
      <div className="py-24">
        <PageLoader text="Memuat misi, EXP, dan Rank..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
        <Target className="mx-auto size-12 text-muted-foreground" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Missions, EXP &amp; Rank</h1>
        <p className="text-sm text-muted-foreground">
          Silakan masuk terlebih dahulu untuk menjalankan misi harian, mengumpulkan EXP, dan menaikkan gelar Rank Anda.
        </p>
        <Button asChild>
          <Link href="/auth/login?redirect=/missions">Masuk ke Akun</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-16">
      {/* Rank & EXP Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-zinc-900 to-amber-700 p-7 text-white shadow-xl sm:p-10">
        <div
          className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-amber-400/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-20 -left-16 size-64 rounded-full bg-indigo-500/25 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <CurrentRankIcon className="size-4" />
              Gelar Rank Saat Ini
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {currentRank?.title || 'Novice'}
            </h1>
            <p className="max-w-xl text-sm text-zinc-200">
              {currentRank?.description || 'Selesaikan misi belajar untuk mengumpulkan EXP dan naik ke gelar Rank berikutnya.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:min-w-[320px]">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
              <p className="text-[11px] font-medium text-zinc-300">EXP</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-amber-300 sm:text-xl">
                {exp.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
              <p className="text-[11px] font-medium text-zinc-300">Siap Klaim</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-300 sm:text-xl">
                {claimableCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm">
              <p className="text-[11px] font-medium text-zinc-300">Selesai</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-white sm:text-xl">
                {claimedCount}/{missions.length}
              </p>
            </div>
          </div>
        </div>

        {/* EXP Progress to Next Rank */}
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
      </section>

      {/* Rank Ladder */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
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

      {/* Missions Section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Daftar Misi</h2>
            <p className="text-xs text-muted-foreground">
              Selesaikan misi untuk memperoleh EXP dan naik ke Rank lebih tinggi.
            </p>
          </div>

          <div className="inline-flex w-fit flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/60 p-1">
            {[
              { id: 'all' as const, label: 'Semua' },
              { id: 'daily' as const, label: 'Harian' },
              { id: 'weekly' as const, label: 'Mingguan' },
              { id: 'milestone' as const, label: 'Milestone' },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-card hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3">
          {filteredMissions.map((mission, index) => {
            const pct = Math.min(100, Math.round((mission.progress / Math.max(1, mission.target)) * 100));
            return (
              <motion.div
                key={mission.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(index * 0.03, 0.12) }}
              >
                <Card
                  className={`border-border bg-card shadow-none transition-colors ${
                    mission.can_claim ? 'border-emerald-500/40 bg-emerald-500/5' : ''
                  }`}
                >
                  <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-[11px]">
                          {getCategoryLabel(mission.category)}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                          <Zap className="size-3.5" />+{mission.exp_reward} EXP
                        </span>
                        {mission.point_reward > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                            <Coins className="size-3.5" />+{mission.point_reward} Poin
                          </span>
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
                          className="min-h-10 w-full bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 sm:min-h-9 sm:w-auto"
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
                          className="min-h-10 w-full px-3.5 text-xs sm:min-h-9 sm:w-auto"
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
    </div>
  );
}
