'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, BookOpen, Calendar, CheckCircle2, Lock, Users } from 'lucide-react';
import { EnrollmentCodeModal } from '@/components/programs/EnrollmentCodeModal';
import { getProgramPalette } from '@/components/programs/ProgramCard';
import { ProgramLearningPathView } from '@/components/programs/ProgramLearningPathView';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSalesStore } from '@/store/useSalesStore';
import type { ProgramBatch } from '@/types/sales';

function currency(value: string): string {
  const amount = Number(value);
  return amount === 0
    ? 'Gratis'
    : new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(amount);
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function ProgramDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const { currentProgram, fetchProgram, isLoading, error } = useSalesStore();
  const [enrolling, setEnrolling] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const checkoutCardRef = useRef<HTMLDivElement | null>(null);
  const id = params.id;

  useEffect(() => {
    if (id) void fetchProgram(id);
  }, [fetchProgram, id]);

  // Auto-select first open batch when program loads
  const openBatches = currentProgram?.batches?.filter((b) => b.status === 'OPEN') ?? [];
  useEffect(() => {
    if (openBatches.length === 1 && selectedBatchId === null) {
      setSelectedBatchId(openBatches[0].id);
    }
  }, [openBatches, selectedBatchId]);

  if (isLoading && !currentProgram) return <PageLoader />;
  if (!currentProgram || error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary/8 via-background to-chart-2/6">
        <div className="mx-auto grid min-h-[60vh] max-w-3xl place-items-center px-4 text-center">
          <div className="rounded-3xl border border-primary/20 bg-card/90 p-8 shadow-sm">
            <h1 className="text-2xl font-semibold">Program tidak ditemukan</h1>
            <p className="mt-2 text-muted-foreground">
              {error || 'Program ini tidak tersedia pada katalog publik.'}
            </p>
            <Button asChild className="mt-5">
              <Link href="/programs">Kembali ke katalog</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const program = currentProgram;
  const palette = getProgramPalette(program.category_type);
  const bannerImage = program.cover_url || program.thumbnail_url || null;
  const effectivePrice = (() => {
    if (!selectedBatchId) return program.base_price;
    const batch = openBatches.find((b) => b.id === selectedBatchId);
    return batch?.price_override ?? program.base_price;
  })();
  const isFreeProgram = Number(effectivePrice) === 0;
  const originalPrice = Number(program.original_price || 0);
  const hasDiscount = originalPrice > Number(effectivePrice) && originalPrice > 0;
  const discountPct = hasDiscount
    ? Math.round(((originalPrice - Number(effectivePrice)) / originalPrice) * 100)
    : 0;

  const acquire = async () => {
    if (!isAuthenticated) {
      router.push(`/auth/login?redirect=${encodeURIComponent(`/programs/${id}`)}`);
      return;
    }
    if (Number(effectivePrice) > 0) {
      const searchParams = new URLSearchParams({ program_id: String(program.id) });
      if (selectedBatchId) searchParams.set('batch_id', String(selectedBatchId));
      router.push(`/checkout?${searchParams.toString()}`);
      return;
    }
    setEnrolling(true);
    try {
      const response = await apiClient.access.freeEnroll(program.id, selectedBatchId);
      if (response.data) router.push(`/workspace/accesses/${response.data.id}`);
    } catch (requestError) {
      alertActions.error(
        'Enrollment gagal',
        getErrorMessage(requestError, 'Program gratis tidak dapat ditambahkan ke Workspace.')
      );
    } finally {
      setEnrolling(false);
    }
  };

  const scrollToCheckout = () => {
    checkoutCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <main className={cn('min-h-screen bg-gradient-to-b pb-36 lg:pb-20', palette.pageWash)}>
      <section className={cn('border-b', palette.divider)}>
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_360px] lg:gap-10 lg:px-8 lg:py-12">
          <div className="min-w-0 space-y-5">
            <Button
              asChild
              variant="outline"
              size="sm"
              className={cn('rounded-xl border', palette.badge)}
            >
              <Link href="/programs">
                <ArrowLeft className="mr-2 size-4" />
                Kembali ke Katalog
              </Link>
            </Button>

            {/* Clean Photo-Ready Cover / Banner — template fallback ONLY when empty */}
            <div
              className={cn(
                'relative aspect-[16/9] w-full overflow-hidden rounded-3xl border shadow-sm sm:aspect-[21/9]',
                bannerImage ? 'border-border bg-muted/30' : cn('border-border/70 bg-gradient-to-br', palette.tone)
              )}
            >
              {bannerImage ? (
                <img
                  src={bannerImage}
                  alt={program.name}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-2.5 p-6 text-center">
                  <div className="flex size-14 items-center justify-center rounded-2xl border border-border/60 bg-card/85 shadow-sm backdrop-blur-sm">
                    <BookOpen className={cn('size-7', palette.icon)} />
                  </div>
                  <span className={cn('text-xs font-bold uppercase tracking-wider', palette.accentText)}>
                    {program.category_type || 'Program Arkanin'}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              {/* Colored Labels */}
              <div className="flex flex-wrap gap-2">
                {program.category_type && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold uppercase tracking-wide',
                      palette.badge
                    )}
                  >
                    <span className={cn('size-1.5 rounded-[2px]', palette.dot)} aria-hidden="true" />
                    {program.category_type}
                  </span>
                )}
                {program.delivery_mode && (
                  <span className="rounded-lg border border-chart-3/30 bg-chart-3/12 px-2.5 py-1 text-xs font-semibold text-chart-3">
                    {program.delivery_mode}
                  </span>
                )}
                {hasDiscount && discountPct > 0 && (
                  <span className="rounded-lg bg-destructive px-2.5 py-1 text-xs font-bold text-destructive-foreground tabular-nums">
                    Hemat {discountPct}%
                  </span>
                )}
                {program.tags?.map((tag) => (
                  <span
                    key={tag.id}
                    className={cn('rounded-lg border px-2.5 py-1 text-xs font-medium', palette.metaText)}
                  >
                    {tag.name}
                  </span>
                ))}
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.6rem] lg:leading-tight">
                {program.name}
              </h1>
              <p className="max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                {program.short_description ||
                  'Program modular yang dirancang untuk pengalaman belajar terstruktur.'}
              </p>
            </div>
          </div>

          {/* Tinted Checkout Card */}
          <div id="biaya-checkout" ref={checkoutCardRef} className="scroll-mt-24 lg:self-start lg:pt-12">
            <Card className={cn('overflow-hidden border shadow-md', palette.cardSurface)}>
              <div className={cn('h-1.5 w-full', palette.bar)} aria-hidden="true" />
              <CardContent className="grid gap-5 p-6">
                <div>
                  <span className={cn('text-xs font-bold uppercase tracking-wider', palette.accentText)}>
                    Biaya Program
                  </span>
                  <div className="mt-1 flex flex-wrap items-baseline gap-2.5 tabular-nums">
                    <p
                      className={cn(
                        'text-3xl font-bold',
                        isFreeProgram ? 'text-chart-3' : 'text-foreground'
                      )}
                    >
                      {currency(effectivePrice)}
                    </p>
                    {hasDiscount && (
                      <span className="text-sm font-medium text-muted-foreground line-through">
                        {currency(program.original_price || '0')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Batch Selection */}
                {openBatches.length > 1 && (
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-foreground">
                      Pilih Batch Pelaksanaan
                    </label>
                    <div className="grid gap-2">
                      {openBatches.map((batch: ProgramBatch) => {
                        const isSelected = selectedBatchId === batch.id;
                        return (
                          <button
                            key={batch.id}
                            type="button"
                            onClick={() => setSelectedBatchId(batch.id)}
                            className={cn(
                              'flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors',
                              isSelected
                                ? cn('ring-1', palette.badge, 'border-current')
                                : 'border-border bg-background/80 hover:border-foreground/30'
                            )}
                          >
                            <div className="flex-1">
                              <p className="font-semibold text-foreground">{batch.name}</p>
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                                <Calendar className="size-3" />
                                {formatDate(batch.starts_at)} — {formatDate(batch.ends_at)}
                              </p>
                            </div>
                            {batch.capacity && (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                                <Users className="size-3" />
                                {batch.enrolled_count}/{batch.capacity}
                              </span>
                            )}
                            {isSelected && <CheckCircle2 className={cn('size-4', palette.accentText)} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {openBatches.length === 1 && (
                  <p className={cn('flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium', palette.metaText)}>
                    <Calendar className={cn('size-4 shrink-0', palette.accentText)} />
                    <span>
                      {openBatches[0].name} · {formatDate(openBatches[0].starts_at)}
                    </span>
                  </p>
                )}

                <Button
                  size="lg"
                  disabled={enrolling}
                  onClick={() => void acquire()}
                  className={cn('border font-semibold shadow-sm', palette.button)}
                >
                  {enrolling
                    ? 'Menambahkan…'
                    : isFreeProgram
                      ? 'Tambahkan ke Workspace'
                      : 'Lanjut ke checkout'}
                </Button>

                {/* Enrollment Code */}
                <div className="flex items-center justify-center">
                  <EnrollmentCodeModal />
                </div>

                <p className="text-center text-xs text-muted-foreground">
                  Akses akan terbit sebagai enrollment terpisah di Workspace Anda.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {/* Program Description inside colored surface card */}
        <section id="tentang-program" className="scroll-mt-24">
          <Card className={cn('overflow-hidden border border-l-4 shadow-sm', palette.cardSurface, palette.borderLeft)}>
            <CardContent className="p-6 sm:p-8">
              <span className={cn('inline-flex rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider', palette.badge)}>
                Overview
              </span>
              <h2 className="mt-2.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Tentang Program
              </h2>
              <div className="mt-3 max-w-4xl whitespace-pre-line text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
                {program.description ||
                  program.short_description ||
                  'Deskripsi Program akan segera tersedia.'}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Unified Learning Path & Collapsible Components with Sticky Side TOC */}
        <section className={cn('border-t pt-10', palette.divider)}>
          <ProgramLearningPathView
            components={program.components ?? []}
            mode="preview"
            isFreeProgram={isFreeProgram}
            subheading="Struktur Kurikulum"
            heading="Learning Path & Komponen"
            emptyMessage="Komponen akan ditampilkan setelah konfigurasi tersedia."
            extraSections={[
              {
                id: 'tentang-program',
                label: 'Tentang Program',
                description: 'Ringkasan & deskripsi lengkap',
              },
              {
                id: 'biaya-checkout',
                label: isFreeProgram ? 'Daftar Gratis' : 'Biaya & Checkout',
                description: isFreeProgram ? 'Tambahkan ke Workspace' : currency(effectivePrice),
              },
            ]}
            onLockedComponentClick={(item, lockState) => {
              alertActions.info(
                'Komponen terkunci',
                `${item.label || item.name}: ${lockState.reason}`
              );
              scrollToCheckout();
            }}
            renderComponentActions={(_, lockState) =>
              lockState.locked ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    scrollToCheckout();
                  }}
                  className={cn('h-8 gap-1.5 rounded-lg border text-xs font-semibold', palette.iconButton)}
                >
                  <Lock className="size-3" />
                  <span>Buka akses</span>
                </Button>
              ) : null
            }
            sideHeaderContent={
              <Button
                type="button"
                size="sm"
                className={cn('w-full rounded-xl border text-xs font-semibold shadow-sm', palette.button)}
                disabled={enrolling}
                onClick={() => void acquire()}
              >
                {enrolling
                  ? 'Menambahkan…'
                  : isFreeProgram
                    ? 'Daftar Gratis'
                    : 'Lanjut ke Checkout'}
              </Button>
            }
          />
        </section>
      </div>
    </main>
  );
}
