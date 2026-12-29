'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  Clock,
  Home,
  Layers,
  Lock,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { Progress } from '@/components/ui/progress';
import { apiClient } from '@/lib/api';
import { SafeHtmlRenderer } from '@/lib/safe-html';
import { cn } from '@/lib/utils';
import type { ExamResult } from '@/types/cbt';

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

function formatAnswerValue(val: any): string {
  if (val === undefined || val === null || val === '') return '—';
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'object') {
    if ('value' in val) return String(val.value);
    if ('accepted' in val && Array.isArray(val.accepted)) return val.accepted.join(' / ');
    if ('map' in val && val.map) return Object.entries(val.map).map(([k, v]) => `${k}: ${v}`).join(', ');
    if ('pairs' in val && val.pairs) return Object.entries(val.pairs).map(([k, v]) => `${k} → ${v}`).join(', ');
    if ('order' in val && Array.isArray(val.order)) return val.order.join(' → ');
    if ('marker_ids' in val && Array.isArray(val.marker_ids)) return val.marker_ids.join(', ');
    if ('token_ids' in val && Array.isArray(val.token_ids)) return val.token_ids.join(', ');
    return JSON.stringify(val);
  }
  return String(val);
}

export default function ExamResultPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId: attemptIdStr } = use(params);
  const attemptId = parseInt(attemptIdStr, 10);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchResult = async () => {
      try {
        const res = await apiClient.cbt.getResult(attemptId);
        if (res.success && res.data) {
          setResult(res.data);
        } else {
          setError(res.message || 'Gagal memuat hasil ujian');
        }
      } catch (err: any) {
        setError(err.message || 'Terjadi kesalahan saat memuat hasil');
      } finally {
        setIsLoading(false);
      }
    };

    void fetchResult();
  }, [attemptId]);

  if (isLoading) {
    return <PageLoader message="Memuat hasil ujian..." />;
  }

  if (error || !result) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-12 text-center">
        <h1 className="mb-2 text-2xl font-bold text-destructive">Hasil Tidak Tersedia</h1>
        <p className="mb-6 text-sm text-muted-foreground">{error}</p>
        <Button asChild>
          <Link href="/workspace">Kembali ke Workspace</Link>
        </Button>
      </div>
    );
  }

  const isPendingPublish = result.scoring_mode === 'irt_classical' && !result.is_published;
  const passed = Boolean(result.passed);
  const displayScore = isPendingPublish ? result.raw_score ?? 0 : result.final_score ?? result.score_total ?? 0;
  const retakeHref = result.program_access_id
    ? `/exams/${result.package_id}?program_access_id=${result.program_access_id}`
    : `/exams/${result.package_id}`;
  const reviewItems = Array.isArray(result.review) ? result.review : [];

  return (
    <div className="container mx-auto max-w-4xl space-y-6 px-4 py-10">
      {/* Main Score Summary Card */}
      <Card>
        <CardHeader className="text-center">
          <div
            className={cn(
              'mx-auto mb-3 flex size-16 items-center justify-center rounded-full',
              isPendingPublish
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : passed
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
            )}
          >
            {isPendingPublish ? (
              <Clock className="size-8" />
            ) : passed ? (
              <CheckCircle2 className="size-8" />
            ) : (
              <XCircle className="size-8" />
            )}
          </div>
          <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
            {result.scoring_mode === 'irt_classical' && (
              <Badge variant="outline" className="border-chart-3/40 text-chart-3">
                IRT {result.irt_model ? result.irt_model.toUpperCase() : '2PL'} · Skala {result.output_scale === '100_1000' ? '100–1000' : '0–100'}
              </Badge>
            )}
            {!isPendingPublish && (
              <Badge variant={passed ? 'default' : 'destructive'}>
                {passed ? 'LULUS' : 'BELUM LULUS'}
              </Badge>
            )}
            {result.grade && (
              <Badge variant="secondary" className="font-bold">Grade {result.grade}</Badge>
            )}
          </div>
          <CardTitle className="text-2xl sm:text-3xl">
            {isPendingPublish ? 'Menunggu Publikasi Skor Akhir' : 'Ujian Selesai!'}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {result.package_name} · Attempt #{result.attempt_id}
          </p>
        </CardHeader>

        <CardContent className="space-y-6">
          {isPendingPublish && (
            <Alert>
              <Clock className="h-4 w-4" />
              <AlertTitle>Skor Akhir Sedang Dikalibrasi</AlertTitle>
              <AlertDescription>
                Paket ini menggunakan penilaian IRT/CTT. Skor akhir resmi akan tampil setelah seluruh peserta selesai
                dan Admin mempublikasikan hasil kalibrasi. Saat ini ditampilkan skor mentah sementara.
              </AlertDescription>
            </Alert>
          )}

          {/* Hero Score */}
          <div className="rounded-xl border bg-muted/40 p-6 text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isPendingPublish ? 'Skor Mentah (Sementara)' : 'Skor Akhir'}
            </div>
            <div className="mt-1 text-5xl font-extrabold text-primary tabular-nums sm:text-6xl">
              {Number(displayScore).toLocaleString('id-ID', { maximumFractionDigits: 2 })}
            </div>
            {result.passing_grade !== undefined && !isPendingPublish && (
              <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                Batas lulus: {result.passing_grade}
                {result.percentage !== undefined ? ` · Persentase benar: ${result.percentage}%` : ''}
              </p>
            )}
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground">Skor Mentah</div>
              <div className="mt-1 text-lg font-bold tabular-nums">{result.raw_score ?? 0}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground">Theta (θ)</div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {result.theta_estimate !== null && result.theta_estimate !== undefined
                  ? result.theta_estimate.toFixed(2)
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Sparkles className="size-3" /> Reward Poin
              </div>
              <div className="mt-1 text-lg font-bold text-chart-3 tabular-nums">
                +{result.reward_points ?? 0}
              </div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <ShieldAlert className="size-3" /> Pindah Tab
              </div>
              <div className={cn('mt-1 text-lg font-bold tabular-nums', (result.tab_switch_count ?? 0) > 0 && 'text-amber-600')}>
                {result.tab_switch_count ?? 0}x
              </div>
            </div>
          </div>

          <div className="text-center text-xs text-muted-foreground">
            Dikumpulkan pada {formatDate(new Date(result.submitted_at))}
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap justify-center gap-3">
          <Button asChild variant="outline">
            <Link href="/workspace">
              <Home className="mr-2 size-4" /> Kembali ke Workspace
            </Link>
          </Button>
          <Button asChild>
            <Link href={retakeHref}>
              <RotateCcw className="mr-2 size-4" /> Lihat / Ulangi Ujian
            </Link>
          </Button>
        </CardFooter>
      </Card>

      {/* Section Breakdown */}
      {Array.isArray(result.section_breakdown) && result.section_breakdown.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Layers className="size-5 text-chart-2" /> Rincian per Sub-Tes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {result.section_breakdown.map((sec) => (
              <div key={sec.section_id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{sec.section_name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {sec.correct}/{sec.total} benar · Skor {sec.score}/{sec.max_score} ({sec.percentage}%)
                  </span>
                </div>
                <Progress value={Math.min(100, Math.max(0, sec.percentage))} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Answer Review & Explanation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Award className="size-5 text-chart-3" /> Pembahasan &amp; Evaluasi Jawaban
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reviewItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center text-muted-foreground">
              <Lock className="mb-2 size-7 opacity-60" />
              <p className="text-sm font-medium">Pembahasan belum tersedia</p>
              <p className="mt-1 text-xs">
                {result.explanation_policy === 'hidden'
                  ? 'Admin menyembunyikan pembahasan untuk paket ujian ini.'
                  : 'Pembahasan akan dibuka sesuai jadwal publikasi Admin.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviewItems.map((item, idx) => (
                <div key={item.question_id} className="space-y-3 rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold tabular-nums">Soal {idx + 1}</span>
                      {item.learning_topic && (
                        <Badge variant="outline" className="text-[10px]">{item.learning_topic}</Badge>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px]',
                        item.is_correct === 1
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          : item.is_correct === 0
                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400'
                            : 'text-muted-foreground'
                      )}
                    >
                      {item.is_correct === 1 ? 'Benar' : item.is_correct === 0 ? 'Salah' : 'Tidak Dinilai Otomatis'}
                    </Badge>
                  </div>

                  <div className="text-sm leading-relaxed">
                    <SafeHtmlRenderer html={item.stem} format={item.stem_format || 'markdown'} />
                  </div>

                  <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-md bg-muted/50 px-3 py-2">
                      <span className="text-muted-foreground">Jawaban Anda: </span>
                      <span className="font-semibold">{formatAnswerValue(item.user_answer)}</span>
                    </div>
                    <div className="rounded-md bg-emerald-500/5 px-3 py-2">
                      <span className="text-muted-foreground">Kunci Jawaban: </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatAnswerValue(item.correct_answer)}
                      </span>
                    </div>
                  </div>

                  {item.explanation && (
                    <div className="rounded-lg border border-chart-2/30 bg-chart-2/5 p-3 text-xs leading-relaxed">
                      <div className="mb-1 font-semibold text-chart-2">Pembahasan</div>
                      <SafeHtmlRenderer
                        html={item.explanation}
                        format={item.explanation_format || 'markdown'}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
