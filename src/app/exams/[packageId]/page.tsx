'use client';

import React, { Suspense, useEffect, useState, use } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Info,
  KeyRound,
  Layers,
  Lock,
  Maximize2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageLoader, Spinner } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import type { ExamSectionMeta, ExamSecurityChecklist } from '@/types/cbt';

interface ExamPackageDetail {
  id: number;
  name: string;
  code?: string;
  description?: string | null;
  level: string;
  duration_minutes: number;
  timer_mode?: string;
  passing_grade?: number;
  question_count?: number;
  visual_mode?: string;
  scoring_mode?: string;
  irt_config?: { engine?: string; model?: string; output_scale?: string };
  prevent_backtracking?: boolean;
  enforce_section_timer?: boolean;
  randomize?: boolean;
  show_result_mode?: string;
  explanation_policy?: string;
  reward_points?: number;
  sections?: ExamSectionMeta[];
  security_checklist?: ExamSecurityChecklist;
}

function getScoringLabel(mode?: string, irtConfig?: ExamPackageDetail['irt_config']): string {
  switch (String(mode || 'same_weight').toLowerCase()) {
    case 'irt_classical':
      return irtConfig?.engine === 'ctt'
        ? 'CTT Proporsional'
        : `IRT ${String(irtConfig?.model || '2pl').toUpperCase()}`;
    case 'scale_score':
    case 'scale_tkp':
      return 'Skala Poin (TKP)';
    case 'custom_weight':
      return 'Bobot Kustom per Soal';
    default:
      return 'Bobot Sama';
  }
}

function getVisualModeLabel(mode?: string): string {
  if (mode === 'utbk') return 'Mode UTBK (Split Stimulus)';
  if (mode === 'cpns') return 'Mode CAT CPNS';
  return 'Mode Standar';
}

function ExamStartContent({ params }: { params: Promise<{ packageId: string }> }) {
  const { packageId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const programAccessId = Number(searchParams.get('program_access_id'));

  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [examPackage, setExamPackage] = useState<ExamPackageDetail | null>(null);
  const [tokenCode, setTokenCode] = useState('');

  useEffect(() => {
    const fetchPackage = async () => {
      try {
        if (!Number.isInteger(programAccessId) || programAccessId <= 0) {
          setError('Enrollment ujian tidak valid. Buka kembali ujian melalui Workspace.');
          setIsFetching(false);
          return;
        }
        const res = await apiClient.cbt.getPackage(packageId, programAccessId);
        if (res.success && res.data) {
          setExamPackage(res.data);
        } else {
          setError('Ujian tidak ditemukan.');
        }
      } catch (err: any) {
        setError(getErrorMessage(err, 'Gagal memuat informasi ujian.'));
      } finally {
        setIsFetching(false);
      }
    };
    void fetchPackage();
  }, [packageId, programAccessId]);

  const requireToken = Boolean(examPackage?.security_checklist?.require_token);
  const security = examPackage?.security_checklist || {};

  const handleStartExam = async () => {
    if (requireToken && !tokenCode.trim()) {
      const message = 'Masukkan Token Ujian dari pengawas terlebih dahulu.';
      setError(message);
      alertActions.error('Token diperlukan', message);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.cbt.startExam(
        parseInt(packageId, 10),
        programAccessId,
        tokenCode.trim() ? tokenCode.trim().toUpperCase() : undefined
      );
      if (res.success && res.data) {
        const { attempt_id, restored } = res.data;
        alertActions.success(
          restored ? 'Melanjutkan sesi ujian' : 'Ujian berhasil dimulai',
          `${examPackage?.name || `Paket ujian #${packageId}`} siap dikerjakan.`
        );
        router.push(`/exams/session/${attempt_id}`);
      } else {
        const message = res.message || 'Gagal memulai ujian';
        setError(message);
        alertActions.error('Gagal memulai ujian', message);
      }
    } catch (err: any) {
      const message = getErrorMessage(err, 'Terjadi kesalahan saat memulai ujian.');
      setError(message);
      alertActions.error('Gagal memulai ujian', message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return <PageLoader message="Memuat detail ujian..." />;
  }

  if (error && !examPackage) {
    return (
      <div className="container max-w-3xl py-12">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" className="mt-4" onClick={() => router.back()}>
          Kembali
        </Button>
      </div>
    );
  }

  const totalQuestions =
    examPackage?.question_count ??
    examPackage?.sections?.reduce((sum, s) => sum + (s.question_count || 0), 0) ??
    0;

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="uppercase">{examPackage?.level}</Badge>
            {examPackage?.code && (
              <Badge variant="secondary" className="font-mono text-[11px]">{examPackage.code}</Badge>
            )}
            <Badge variant="outline">{getVisualModeLabel(examPackage?.visual_mode)}</Badge>
            <Badge variant="outline" className="border-chart-3/40 text-chart-3">
              {getScoringLabel(examPackage?.scoring_mode, examPackage?.irt_config)}
            </Badge>
          </div>
          <div>
            <CardTitle className="text-2xl">{examPackage?.name || 'Konfirmasi Ujian'}</CardTitle>
            <CardDescription className="mt-1">
              {examPackage?.description || 'Harap baca petunjuk dan aturan keamanan di bawah ini sebelum memulai ujian.'}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Perhatian</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Key Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="size-3.5" /> Durasi
              </div>
              <div className="mt-1 text-base font-bold tabular-nums">
                {examPackage?.timer_mode === 'no_limit'
                  ? 'Tanpa Batas'
                  : `${examPackage?.duration_minutes ?? 0} Menit`}
              </div>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Layers className="size-3.5" /> Jumlah Soal
              </div>
              <div className="mt-1 text-base font-bold tabular-nums">{totalQuestions} Soal</div>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Award className="size-3.5" /> Batas Lulus
              </div>
              <div className="mt-1 text-base font-bold tabular-nums">{examPackage?.passing_grade ?? 60}</div>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sparkles className="size-3.5" /> Reward Lulus
              </div>
              <div className="mt-1 text-base font-bold tabular-nums">+{examPackage?.reward_points ?? 50} Poin</div>
            </div>
          </div>

          {/* Section Breakdown */}
          {Array.isArray(examPackage?.sections) && examPackage.sections.length > 0 && (
            <div className="space-y-2 rounded-lg border p-4">
              <h3 className="flex items-center text-sm font-semibold">
                <Layers className="mr-2 size-4" /> Struktur Sub-Tes ({examPackage.sections.length})
              </h3>
              <div className="divide-y">
                {examPackage.sections.map((sec, idx) => (
                  <div key={sec.id ?? idx} className="flex items-center justify-between py-2 text-sm">
                    <span className="font-medium">
                      {idx + 1}. {sec.subject}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {sec.question_count} soal
                      {sec.section_timer_minutes ? ` · ${sec.section_timer_minutes} mnt` : ''}
                      {sec.transition_mode === 'intermission_break' && sec.break_duration_seconds > 0
                        ? ` · jeda ${sec.break_duration_seconds} dtk`
                        : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Security & Proctoring Rules */}
          <div className="space-y-2.5 rounded-lg border bg-muted/30 p-4">
            <h3 className="flex items-center text-sm font-semibold">
              <ShieldCheck className="mr-2 size-4 text-chart-3" /> Aturan Keamanan &amp; Pengawasan
            </h3>
            <div className="flex flex-wrap gap-2">
              <Badge variant={security.block_tab_switch !== false ? 'default' : 'outline'} className="text-xs">
                Deteksi Pindah Tab
              </Badge>
              {security.fullscreen_lock && (
                <Badge variant="outline" className="text-xs border-amber-500/40 text-amber-700 dark:text-amber-400">
                  <Maximize2 className="mr-1 size-3" /> Wajib Fullscreen
                </Badge>
              )}
              {security.disable_copy_paste && (
                <Badge variant="outline" className="text-xs border-amber-500/40 text-amber-700 dark:text-amber-400">
                  <Lock className="mr-1 size-3" /> Anti Copy-Paste
                </Badge>
              )}
              {examPackage?.prevent_backtracking && (
                <Badge variant="outline" className="text-xs border-rose-500/40 text-rose-700 dark:text-rose-400">
                  Tidak Bisa Kembali ke Soal Sebelumnya
                </Badge>
              )}
              {requireToken && (
                <Badge variant="outline" className="text-xs border-chart-2/40 text-chart-2">
                  <KeyRound className="mr-1 size-3" /> Wajib Token Pengawas
                </Badge>
              )}
            </div>
            <ul className="list-inside list-decimal space-y-1 pt-1 text-xs text-muted-foreground">
              <li>Pastikan koneksi internet stabil selama mengerjakan ujian.</li>
              <li>Jawaban dan tanda ragu-ragu tersimpan otomatis ke server.</li>
              <li>Aktivitas keluar tab atau fullscreen tercatat di log pengawas (Live Proctoring).</li>
              {examPackage?.scoring_mode === 'irt_classical' && (
                <li>Skor akhir menggunakan kalibrasi IRT/CTT setelah ujian dipublikasikan oleh Admin.</li>
              )}
            </ul>
          </div>

          {/* Token Gate */}
          {requireToken && (
            <div className="space-y-2 rounded-lg border border-chart-2/40 bg-chart-2/5 p-4">
              <Label htmlFor="exam-token" className="flex items-center gap-1.5 text-sm font-semibold">
                <KeyRound className="size-4 text-chart-2" /> Token Ujian (Wajib)
              </Label>
              <Input
                id="exam-token"
                value={tokenCode}
                onChange={(e) => setTokenCode(e.target.value.toUpperCase())}
                placeholder="Contoh: ARKN-2026"
                className="font-mono uppercase tracking-widest"
                autoComplete="off"
              />
              <p className="text-xs text-muted-foreground">
                Minta token aktif kepada pengawas atau admin sesi ujian Anda.
              </p>
            </div>
          )}

          {examPackage?.timer_mode !== 'no_limit' && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertTitle>Waktu Pengerjaan</AlertTitle>
              <AlertDescription>
                Timer berjalan otomatis selama {examPackage?.duration_minutes} menit. Jika waktu habis,
                ujian akan dikumpulkan secara otomatis.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>

        <CardFooter className="flex justify-between gap-3">
          <Button variant="outline" onClick={() => router.back()}>
            Kembali
          </Button>
          <Button onClick={handleStartExam} disabled={isLoading}>
            {isLoading ? (
              <>
                <Spinner size="sm" variant="white" className="mr-2" /> Memproses...
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-2 h-4 w-4" /> Mulai Ujian Sekarang
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function ExamStartPage(props: { params: Promise<{ packageId: string }> }) {
  return (
    <Suspense fallback={<PageLoader message="Memuat detail ujian…" />}>
      <ExamStartContent params={props.params} />
    </Suspense>
  );
}
