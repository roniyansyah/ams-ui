'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Calendar, CheckCircle2, Lock, Users } from 'lucide-react';
import { EnrollmentCodeModal } from '@/components/programs/EnrollmentCodeModal';
import { ProgramLearningPathView } from '@/components/programs/ProgramLearningPathView';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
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
      <div className="mx-auto grid min-h-[60vh] max-w-3xl place-items-center px-4 text-center">
        <div>
          <h1 className="text-2xl font-semibold">Program tidak ditemukan</h1>
          <p className="mt-2 text-muted-foreground">
            {error || 'Program ini tidak tersedia pada katalog publik.'}
          </p>
          <Button asChild className="mt-5">
            <Link href="/programs">Kembali ke katalog</Link>
          </Button>
        </div>
      </div>
    );
  }

  const program = currentProgram;
  const effectivePrice = (() => {
    if (!selectedBatchId) return program.base_price;
    const batch = openBatches.find((b) => b.id === selectedBatchId);
    return batch?.price_override ?? program.base_price;
  })();
  const isFreeProgram = Number(effectivePrice) === 0;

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
    <main className="min-h-screen pb-36 lg:pb-20">
      <section className="border-b border-border bg-muted/35">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_340px] lg:gap-10 lg:px-8 lg:py-14">
          <div className="min-w-0">
            <Button asChild variant="ghost" className="mb-5 -ml-3">
              <Link href="/programs">
                <ArrowLeft className="mr-2 size-4" />
                Katalog
              </Link>
            </Button>

            <div className="mb-4 flex flex-wrap gap-2">
              {program.category_type && <Badge variant="outline">{program.category_type}</Badge>}
              {program.delivery_mode && <Badge variant="outline">{program.delivery_mode}</Badge>}
              {program.tags?.map((tag) => (
                <Badge key={tag.id} variant="secondary">
                  {tag.name}
                </Badge>
              ))}
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
              {program.name}
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              {program.short_description ||
                'Program modular yang dirancang untuk pengalaman belajar terstruktur.'}
            </p>
          </div>

          <div id="biaya-checkout" ref={checkoutCardRef} className="scroll-mt-24 self-end">
            <Card className="border-border bg-card shadow-none">
              <CardContent className="grid gap-5 p-6">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Biaya Program
                  </span>
                  <p className="mt-1 text-3xl font-semibold text-primary tabular-nums">
                    {currency(effectivePrice)}
                  </p>
                </div>

                {/* Batch Selection */}
                {openBatches.length > 1 && (
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">
                      Pilih Batch Pelaksanaan
                    </label>
                    <div className="grid gap-2">
                      {openBatches.map((batch: ProgramBatch) => (
                        <button
                          key={batch.id}
                          type="button"
                          onClick={() => setSelectedBatchId(batch.id)}
                          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                            selectedBatchId === batch.id
                              ? 'border-primary bg-primary/5 ring-1 ring-primary'
                              : 'border-border hover:border-foreground/30'
                          }`}
                        >
                          <div className="flex-1">
                            <p className="font-medium">{batch.name}</p>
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
                          {selectedBatchId === batch.id && (
                            <CheckCircle2 className="size-4 text-primary" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {openBatches.length === 1 && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="size-4 shrink-0" />
                    <span>
                      {openBatches[0].name} · {formatDate(openBatches[0].starts_at)}
                    </span>
                  </p>
                )}

                <Button size="lg" disabled={enrolling} onClick={() => void acquire()}>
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

      <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {/* Program Description */}
        <section id="tentang-program" className="scroll-mt-24">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            Overview
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
            Tentang Program
          </h2>
          <div className="mt-4 max-w-4xl whitespace-pre-line text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
            {program.description ||
              program.short_description ||
              'Deskripsi Program akan segera tersedia.'}
          </div>
        </section>

        {/* Unified Learning Path & Collapsible Components with Sticky Side TOC */}
        <section className="border-t border-border pt-10">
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
              alertActions.success(
                'Komponen terkunci',
                `${item.label || item.name}: ${lockState.reason}`
              );
              scrollToCheckout();
            }}
            renderComponentActions={(_, lockState) =>
              lockState.locked ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    scrollToCheckout();
                  }}
                  className="h-8 gap-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground"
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
                className="w-full rounded-xl text-xs font-medium"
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
