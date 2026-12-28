'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Activity,
  Award,
  BookOpen,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Flame,
  GraduationCap,
  Link2,
  Lock,
  MapPin,
  School,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import {
  copyTextToClipboard,
  formatDate,
  formatDateTime,
  formatRoleLabel,
  getPublicStatsUrl,
  getRoleBadgeClass,
  getStatusMeta,
  isPengelolaRole,
} from '@/components/admin/views/Users/utils';

type TabKey = 'overview' | 'programs' | 'sessions' | 'exams' | 'logs';

interface PublicStatsPayload {
  profile: {
    id: number;
    name: string;
    initials: string;
    avatar_url?: string | null;
    roles: string[];
    status: string;
    is_verified: boolean;
    branch_name?: string | null;
    branch_city?: string | null;
    school_name?: string | null;
    school_level?: string | null;
    school_major?: string | null;
    city?: string | null;
    province?: string | null;
    specialization?: string | null;
    joined_at?: string | null;
  };
  summary: {
    total_programs: number;
    active_programs: number;
    completed_programs: number;
    avg_progress_percent: number;
    total_completed_lessons: number;
    total_lessons: number;
    total_sessions: number;
    attended_sessions: number;
    attendance_rate: number;
    total_bookings: number;
    total_exams: number;
    passed_exams: number;
    avg_exam_score: number | null;
    total_certificates: number;
    exp_total: number;
    rank_title: string;
    current_streak_days: number;
  };
  programs: Array<{
    access_id: number;
    program_id: number;
    title: string;
    category?: string | null;
    mode?: string | null;
    status: string;
    progress_percent: number;
    completed_lessons: number;
    total_lessons: number;
    starts_at?: string | null;
    ends_at?: string | null;
    last_accessed_at?: string | null;
  }>;
  sessions: Array<{
    id: number;
    title: string;
    program_title?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    mode?: string | null;
    location?: string | null;
    status: string;
    attendance_status?: string | null;
    checked_in_at?: string | null;
  }>;
  schedules: Array<{
    id: number;
    topic: string;
    program_title?: string | null;
    requested_date?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    mode?: string | null;
    location?: string | null;
    status: string;
    source_flow?: string | null;
    created_at?: string | null;
  }>;
  exams: Array<{
    id: number;
    title: string;
    started_at?: string | null;
    submitted_at?: string | null;
    score_total: number | null;
    passed: boolean;
    status: string;
  }>;
  certificates: Array<{
    id: number;
    certificate_number: string;
    program_name: string;
    batch_name?: string | null;
    issued_at?: string | null;
  }>;
  activity_logs: Array<{
    id: string;
    type: string;
    title: string;
    subtitle: string;
    timestamp?: string | null;
  }>;
  generated_at?: string;
}

function getLogIcon(type: string) {
  switch (type) {
    case 'lesson':
      return { icon: BookOpen, cls: 'bg-chart-2/15 text-chart-2' };
    case 'program':
      return { icon: GraduationCap, cls: 'bg-primary/15 text-primary' };
    case 'session':
      return { icon: Calendar, cls: 'bg-chart-3/15 text-chart-3' };
    case 'schedule':
      return { icon: CalendarClock, cls: 'bg-chart-4/15 text-chart-4' };
    case 'exam':
      return { icon: ClipboardCheck, cls: 'bg-primary/15 text-primary' };
    case 'certificate':
      return { icon: Award, cls: 'bg-chart-3/15 text-chart-3' };
    case 'achievement':
      return { icon: Trophy, cls: 'bg-chart-4/15 text-chart-4' };
    default:
      return { icon: Activity, cls: 'bg-muted text-muted-foreground' };
  }
}

export default function PublicUserStatisticsPage() {
  const params = useParams<{ id: string }>();
  const userId = params?.id;

  const [data, setData] = useState<PublicStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [copied, setCopied] = useState(false);

  const loadStats = useCallback(async () => {
    if (!userId) {
      setError('ID pengguna tidak ditemukan.');
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const res = await apiClient.publicUserStatistics.get(userId);
      if (res?.data) {
        setData(res.data as PublicStatsPayload);
      } else {
        setError('Data statistik tidak tersedia.');
      }
    } catch (err: any) {
      setError(getErrorMessage(err, 'Laporan statistik pengguna tidak ditemukan.'));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const handleCopyLink = async () => {
    if (!userId) return;
    const url = getPublicStatsUrl(userId);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      alertActions.success('Tautan disalin', 'Link laporan progres siap dibagikan.');
    } else {
      alertActions.error('Gagal menyalin', `Salin manual: ${url}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background py-24">
        <PageLoader text="Memuat laporan progres belajar..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md border-border p-8 text-center">
          <XCircle className="mx-auto mb-3 size-10 text-destructive/80" />
          <h1 className="text-lg font-bold text-foreground">Laporan Tidak Ditemukan</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {error || 'Tautan statistik belajar tidak valid atau pengguna sudah tidak aktif.'}
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/">Kembali ke Beranda</Link>
          </Button>
        </Card>
      </div>
    );
  }

  const { profile, summary, programs, sessions, schedules, exams, certificates, activity_logs } =
    data;
  const statusMeta = getStatusMeta(profile.status);
  const schoolLine = [profile.school_level, profile.school_major, profile.school_name]
    .filter(Boolean)
    .join(' · ');
  const locationLine = [profile.city, profile.province].filter(Boolean).join(', ');

  const tabs: Array<{ key: TabKey; label: string; count?: number }> = [
    { key: 'overview', label: 'Ringkasan' },
    { key: 'programs', label: 'Program', count: programs.length },
    { key: 'sessions', label: 'Sesi & Jadwal', count: sessions.length + schedules.length },
    { key: 'exams', label: 'Ujian & Sertifikat', count: exams.length + certificates.length },
    { key: 'logs', label: 'Log Aktivitas', count: activity_logs.length },
  ];

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* Clean Public Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/logo/arkanin-logo.png"
              alt="Arkanin"
              className="size-8 shrink-0 rounded-lg object-contain"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold uppercase tracking-wider text-primary">
                Laporan Progres Belajar
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                Tautan publik resmi untuk orang tua &amp; wali
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopyLink()}
            className={cn(
              'h-9 shrink-0 rounded-lg text-xs font-medium',
              copied && 'border-chart-3 bg-chart-3/10 text-chart-3'
            )}
          >
            {copied ? <Check className="mr-1.5 size-3.5" /> : <Link2 className="mr-1.5 size-3.5" />}
            {copied ? 'Disalin' : 'Salin Link'}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        {/* Privacy-Safe Notice + Hero Profile Card */}
        <Card className="overflow-hidden border-chart-2/35 bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-chart-2 px-4 py-2.5 text-white dark:text-slate-950 sm:px-6">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <ShieldCheck className="size-4" />
              Laporan Progres Publik · Tanpa Data Privasi
            </span>
            {data.generated_at && (
              <span className="text-[11px] opacity-85 tabular-nums">
                Diperbarui {formatDateTime(data.generated_at)}
              </span>
            )}
          </div>

          <CardContent className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/15 text-xl font-bold text-primary sm:size-20 sm:text-2xl">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.name}
                    className="size-full rounded-2xl object-cover"
                  />
                ) : (
                  profile.initials
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                    {profile.name}
                  </h1>
                  <span className="rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                    ID #{profile.id}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className={cn('text-xs font-semibold', statusMeta.badgeClass)}>
                    {statusMeta.label}
                  </Badge>
                  {profile.is_verified && (
                    <Badge
                      variant="outline"
                      className="inline-flex items-center gap-1 border-chart-3/40 bg-chart-3/10 text-xs font-semibold text-chart-3"
                    >
                      <Lock className="size-3" />
                      Verificated
                    </Badge>
                  )}
                  {profile.roles.map((roleName) => (
                    <Badge
                      key={roleName}
                      variant="outline"
                      className={cn(
                        'inline-flex items-center gap-1 text-xs capitalize',
                        getRoleBadgeClass(roleName)
                      )}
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

                {/* Safe Non-Private Basic Info ONLY (NO email, NO WA/phone, NO street address) */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  {profile.branch_name && (
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="size-3.5 shrink-0 text-chart-2" />
                      <strong className="font-medium text-foreground">{profile.branch_name}</strong>
                    </span>
                  )}
                  {schoolLine && (
                    <span className="inline-flex items-center gap-1.5">
                      <School className="size-3.5 shrink-0 text-chart-3" />
                      <span>{schoolLine}</span>
                    </span>
                  )}
                  {locationLine && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3.5 shrink-0 text-primary" />
                      <span>{locationLine}</span>
                    </span>
                  )}
                  {profile.joined_at && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5 shrink-0" />
                      Bergabung {formatDate(profile.joined_at)}
                    </span>
                  )}
                </div>

                {profile.specialization && (
                  <p className="text-xs text-muted-foreground">
                    Bidang ajar: <span className="font-medium text-foreground">{profile.specialization}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Progress KPI Strip */}
            <div className="grid grid-cols-2 gap-3 border-t border-border/70 pt-4 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-chart-2/35 bg-chart-2/10 p-3">
                <p className="text-[11px] font-medium text-foreground/75">Progres Materi</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-chart-2">
                  {summary.avg_progress_percent}%
                </p>
                <p className="text-[10px] tabular-nums text-muted-foreground">
                  {summary.total_completed_lessons}/{summary.total_lessons} materi
                </p>
              </div>

              <div className="rounded-xl border border-primary/30 bg-primary/8 p-3">
                <p className="text-[11px] font-medium text-foreground/75">Program</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-primary">
                  {summary.total_programs}
                </p>
                <p className="text-[10px] tabular-nums text-muted-foreground">
                  {summary.active_programs} aktif · {summary.completed_programs} selesai
                </p>
              </div>

              <div className="rounded-xl border border-chart-3/35 bg-chart-3/10 p-3">
                <p className="text-[11px] font-medium text-foreground/75">Kehadiran Sesi</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">
                  {summary.attendance_rate}%
                </p>
                <p className="text-[10px] tabular-nums text-muted-foreground">
                  {summary.attended_sessions}/{summary.total_sessions} sesi
                </p>
              </div>

              <div className="rounded-xl border border-chart-4/35 bg-chart-4/10 p-3">
                <p className="text-[11px] font-medium text-foreground/75">Rata-rata Ujian</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">
                  {summary.avg_exam_score !== null ? summary.avg_exam_score : '-'}
                </p>
                <p className="text-[10px] tabular-nums text-muted-foreground">
                  {summary.passed_exams}/{summary.total_exams} lulus
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/35 p-3">
                <p className="text-[11px] font-medium text-foreground/75">Sertifikat</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                  {summary.total_certificates}
                </p>
                <p className="text-[10px] text-muted-foreground">Terbit resmi</p>
              </div>

              <div className="rounded-xl border border-border bg-muted/35 p-3">
                <p className="text-[11px] font-medium text-foreground/75">Rank &amp; Streak</p>
                <p className="mt-1 flex items-center gap-1 truncate text-base font-bold text-foreground">
                  <Sparkles className="size-4 shrink-0 text-chart-4" />
                  <span className="truncate">{summary.rank_title}</span>
                </p>
                <p className="flex items-center gap-1 text-[10px] tabular-nums text-muted-foreground">
                  <Flame className="size-3 text-chart-4" />
                  {summary.current_streak_days} hari · {summary.exp_total.toLocaleString('id-ID')} EXP
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Responsive Tab Navigation */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors',
                activeTab === tab.key
                  ? 'border-chart-2 bg-chart-2 text-white dark:text-slate-950'
                  : 'border-border bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                    activeTab === tab.key
                      ? 'bg-white/20 dark:bg-slate-950/15'
                      : 'bg-muted text-foreground'
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab: Overview */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <GraduationCap className="size-4 text-primary" />
                    Progres Program
                  </CardTitle>
                  {programs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('programs')}
                      className="text-xs font-semibold text-chart-2 hover:underline"
                    >
                      Lihat semua
                    </button>
                  )}
                </div>
                <CardDescription className="text-xs">
                  Ringkasan kemajuan belajar dari program yang diikuti
                </CardDescription>
              </CardHeader>
              <CardContent>
                {programs.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Belum ada program terdaftar.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {programs.slice(0, 4).map((prog) => (
                      <div key={prog.access_id} className="space-y-1.5 rounded-xl border border-border bg-muted/20 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">{prog.title}</p>
                          <Badge
                            variant="outline"
                            className={cn(
                              'shrink-0 text-[10px] font-semibold',
                              prog.status === 'ACTIVE'
                                ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                                : prog.status === 'COMPLETED'
                                  ? 'border-chart-2/40 bg-chart-2/10 text-chart-2'
                                  : 'border-destructive/40 bg-destructive/10 text-destructive'
                            )}
                          >
                            {prog.status}
                          </Badge>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              prog.progress_percent >= 100 ? 'bg-chart-3' : 'bg-chart-2'
                            )}
                            style={{ width: `${Math.min(100, Math.max(0, prog.progress_percent))}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
                          <span>
                            {prog.completed_lessons}/{prog.total_lessons} materi selesai
                          </span>
                          <span className="font-bold text-foreground">{prog.progress_percent}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="size-4 text-chart-2" />
                    Aktivitas Terbaru
                  </CardTitle>
                  {activity_logs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('logs')}
                      className="text-xs font-semibold text-chart-2 hover:underline"
                    >
                      Lihat semua
                    </button>
                  )}
                </div>
                <CardDescription className="text-xs">
                  Catatan aktivitas program, sesi, jadwal, dan pencapaian
                </CardDescription>
              </CardHeader>
              <CardContent>
                {activity_logs.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Belum ada catatan aktivitas terbaru.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activity_logs.slice(0, 6).map((log) => {
                      const meta = getLogIcon(log.type);
                      const Icon = meta.icon;
                      return (
                        <div
                          key={log.id}
                          className="flex items-start gap-3 rounded-xl border border-border/70 bg-background p-3"
                        >
                          <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg', meta.cls)}>
                            <Icon className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground">{log.title}</p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">{log.subtitle}</p>
                            {log.timestamp && (
                              <p className="mt-1 text-[10px] tabular-nums text-muted-foreground/80">
                                {formatDateTime(log.timestamp)}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tab: Programs */}
        {activeTab === 'programs' && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <GraduationCap className="size-4 text-primary" />
                Daftar Program ({programs.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {programs.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  Belum ada data program untuk ditampilkan.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {programs.map((prog) => (
                    <div key={prog.access_id} className="space-y-3 rounded-xl border border-border bg-muted/15 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-foreground">{prog.title}</h3>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {[prog.category, prog.mode].filter(Boolean).join(' · ') || 'Program Belajar'}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            'shrink-0 text-[10px] font-semibold',
                            prog.status === 'ACTIVE'
                              ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                              : prog.status === 'COMPLETED'
                                ? 'border-chart-2/40 bg-chart-2/10 text-chart-2'
                                : 'border-destructive/40 bg-destructive/10 text-destructive'
                          )}
                        >
                          {prog.status}
                        </Badge>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Penyelesaian Materi</span>
                          <span className="font-bold tabular-nums text-foreground">
                            {prog.completed_lessons}/{prog.total_lessons} ({prog.progress_percent}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              prog.progress_percent >= 100 ? 'bg-chart-3' : 'bg-chart-2'
                            )}
                            style={{ width: `${Math.min(100, Math.max(0, prog.progress_percent))}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
                        <span>Periode: {formatDate(prog.starts_at)} – {formatDate(prog.ends_at)}</span>
                        {prog.last_accessed_at && (
                          <span>Akses terakhir: {formatDate(prog.last_accessed_at)}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab: Sessions & Schedules */}
        {activeTab === 'sessions' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Calendar className="size-4 text-chart-3" />
                  Sesi Kelas &amp; Kehadiran ({sessions.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {sessions.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Belum ada sesi kelas tercatat.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {sessions.map((s) => (
                      <div key={s.id} className="space-y-1.5 rounded-xl border border-border bg-muted/15 p-3.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-foreground">{s.title}</p>
                          <Badge
                            variant="outline"
                            className={cn(
                              'shrink-0 text-[10px] font-semibold',
                              s.attendance_status && ['PRESENT', 'HADIR', 'ATTENDED'].includes(s.attendance_status)
                                ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                                : 'border-chart-2/35 bg-chart-2/10 text-chart-2'
                            )}
                          >
                            {s.attendance_status || s.status}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {[s.program_title, s.mode, s.location].filter(Boolean).join(' · ')}
                        </p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          {formatDateTime(s.starts_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarClock className="size-4 text-chart-4" />
                  Jadwal &amp; Booking Belajar ({schedules.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {schedules.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Belum ada jadwal booking sesi.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {schedules.map((sc) => (
                      <div key={sc.id} className="space-y-1.5 rounded-xl border border-border bg-muted/15 p-3.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-foreground">{sc.topic}</p>
                          <Badge variant="outline" className="shrink-0 text-[10px]">
                            {sc.status.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {[sc.program_title, sc.mode, sc.location].filter(Boolean).join(' · ')}
                        </p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          {sc.requested_date ? formatDate(sc.requested_date) : '-'}
                          {sc.start_time ? ` · ${sc.start_time}${sc.end_time ? `–${sc.end_time}` : ''}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tab: Exams & Certificates */}
        {activeTab === 'exams' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardCheck className="size-4 text-primary" />
                  Hasil Ujian &amp; Evaluasi ({exams.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {exams.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Belum ada riwayat ujian atau evaluasi.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {exams.map((ex) => (
                      <div key={ex.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/15 p-3.5 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{ex.title}</p>
                          <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                            {formatDateTime(ex.submitted_at || ex.started_at)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-lg font-bold tabular-nums text-foreground">
                            {ex.score_total !== null ? ex.score_total : '-'}
                          </p>
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-[10px] font-semibold',
                              ex.status !== 'COMPLETED'
                                ? 'border-chart-4/45 bg-chart-4/10 text-chart-4'
                                : ex.passed
                                  ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                                  : 'border-destructive/40 bg-destructive/10 text-destructive'
                            )}
                          >
                            {ex.status !== 'COMPLETED' ? 'Berlangsung' : ex.passed ? 'Lulus' : 'Belum Lulus'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Award className="size-4 text-chart-3" />
                  Sertifikat Terbit ({certificates.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {certificates.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Belum ada sertifikat resmi yang diterbitkan.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {certificates.map((cert) => (
                      <div key={cert.id} className="space-y-2 rounded-xl border border-chart-3/30 bg-chart-3/8 p-3.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">{cert.program_name}</p>
                            {cert.batch_name && (
                              <p className="text-[11px] text-muted-foreground">{cert.batch_name}</p>
                            )}
                          </div>
                          <CheckCircle2 className="size-4 shrink-0 text-chart-3" />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                          <span className="font-mono text-muted-foreground">
                            {cert.certificate_number} · {formatDate(cert.issued_at)}
                          </span>
                          <Link
                            href={`/certificates/verify/${encodeURIComponent(cert.certificate_number)}`}
                            className="inline-flex items-center gap-1 font-semibold text-chart-2 hover:underline"
                          >
                            Verifikasi
                            <ExternalLink className="size-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tab: Full Activity Logs */}
        {activeTab === 'logs' && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="size-4 text-chart-2" />
                Log Aktivitas Lengkap ({activity_logs.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Riwayat kronologis penyelesaian materi, kehadiran sesi, jadwal belajar, evaluasi, sertifikat, dan pencapaian.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activity_logs.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  Belum ada catatan log aktivitas.
                </p>
              ) : (
                <div className="relative space-y-3 pl-5 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-border">
                  {activity_logs.map((log) => {
                    const meta = getLogIcon(log.type);
                    const Icon = meta.icon;
                    return (
                      <div key={log.id} className="relative flex items-start gap-3">
                        <span
                          className={cn(
                            'absolute -left-5 top-1 flex size-5 items-center justify-center rounded-full border border-background ring-2 ring-border',
                            meta.cls
                          )}
                        >
                          <Icon className="size-2.5" />
                        </span>
                        <div className="flex-1 rounded-xl border border-border bg-card p-3.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-foreground">{log.title}</p>
                            {log.timestamp && (
                              <span className="text-[10px] tabular-nums text-muted-foreground">
                                {formatDateTime(log.timestamp)}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{log.subtitle}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Footer Disclaimer */}
        <footer className="rounded-xl border border-border/70 bg-muted/25 px-4 py-3 text-center text-[11px] text-muted-foreground">
          Demi menjaga privasi pengguna, halaman ini sengaja tidak menampilkan email, nomor telepon/WhatsApp, alamat rumah, maupun data transaksi keuangan.
        </footer>
      </main>
    </div>
  );
}
