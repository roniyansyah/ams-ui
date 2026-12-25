'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Check, Eye, KeyRound, ShoppingCart } from 'lucide-react';
import { motion } from 'framer-motion';
import { EnrollmentCodeModal } from '@/components/programs/EnrollmentCodeModal';
import { ProgramPreviewModal } from '@/components/programs/ProgramPreviewModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { alertActions } from '@/store/useAlertStore';
import { useCartStore } from '@/store/useCartStore';
import type { Program } from '@/types/sales';

interface ProgramCardProps {
  program: Program;
  index?: number;
  layout?: 'list' | 'grid';
}

function currency(value?: string | number | null): string {
  const amount = Number(value ?? 0);
  if (amount === 0) return 'Gratis';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function getVisualTone(program: Program): string {
  switch (program.category_type) {
    case 'Chapter':
      return 'from-amber-50 to-stone-100 dark:from-amber-950/35 dark:to-zinc-900';
    case 'Partnership':
      return 'from-sky-50 to-slate-100 dark:from-sky-950/35 dark:to-zinc-900';
    default:
      return 'from-stone-100 to-zinc-200/80 dark:from-zinc-800/80 dark:to-zinc-900';
  }
}

export default function ProgramCard({ program, index = 0, layout = 'grid' }: ProgramCardProps) {
  const router = useRouter();
  const isList = layout === 'list';
  const addItem = useCartStore((s) => s.addItem);
  const setCartOpen = useCartStore((s) => s.setOpen);
  const inCart = useCartStore((s) => s.items.some((item) => item.id === program.id));

  const [previewOpen, setPreviewOpen] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);

  const salePrice = Number(program.base_price || 0);
  const originalPrice = Number(program.original_price || 0);
  const hasDiscount = originalPrice > salePrice && originalPrice > 0;
  const isFree = salePrice === 0;

  // Unboxed typographic tag labels placed below the title
  const metaLabels = Array.from(
    new Set(
      [
        program.category_type,
        program.delivery_mode,
        ...(program.tags?.slice(0, 3).map((tag) => tag.name) ?? []),
        program.children?.length ? 'Collection' : null,
      ].filter((value): value is string => Boolean(value))
    )
  );

  const handleCartClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (isFree) {
      alertActions.success(
        'Program gratis',
        'Program gratis didaftarkan langsung dari halaman detail tanpa proses checkout.'
      );
      router.push(`/programs/${program.slug}`);
      return;
    }

    if (inCart) {
      setCartOpen(true);
      return;
    }

    addItem(program);
    alertActions.success(
      'Masuk keranjang',
      `${program.name} ditambahkan ke keranjang. Klik ikon keranjang untuk checkout.`
    );
  };

  const handleLockClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setEnrollOpen(true);
  };

  const handleOpenPreview = (event: React.MouseEvent) => {
    event.preventDefault();
    setPreviewOpen(true);
  };

  return (
    <>
      <motion.article
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, delay: Math.min(index * 0.025, 0.16) }}
        className="h-full"
      >
        {isList ? (
          /* Minimalist horizontal List layout (distinct on both mobile & desktop) */
          <Card className="group flex flex-row items-center gap-3 overflow-hidden border-border bg-card p-3 shadow-none transition-colors hover:border-foreground/25 sm:gap-4 sm:p-4">
            <Link
              href={`/programs/${program.slug}`}
              onClick={handleOpenPreview}
              aria-label={`Lihat ringkasan ${program.name}`}
              className={`relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br sm:size-20 ${getVisualTone(
                program
              )}`}
            >
              {program.thumbnail_url ? (
                <img
                  src={program.thumbnail_url}
                  alt={program.name}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                />
              ) : (
                <BookOpen className="size-5 text-foreground/65 sm:size-6" />
              )}
            </Link>

            <div className="min-w-0 flex-1">
              <Link
                href={`/programs/${program.slug}`}
                onClick={handleOpenPreview}
                className="focus-visible:outline-none focus-visible:underline"
              >
                <h2 className="line-clamp-1 text-sm font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-foreground/80 sm:text-base">
                  {program.name}
                </h2>
              </Link>

              {metaLabels.length > 0 && (
                <div className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground sm:text-xs">
                  {metaLabels.join(' · ')}
                </div>
              )}

              <p className="mt-1 hidden text-xs text-muted-foreground sm:line-clamp-1">
                {program.short_description ||
                  'Program belajar terstruktur untuk membantu Anda mencapai target.'}
              </p>

              {/* Mobile inline price + compact actions row */}
              <div className="mt-1.5 flex items-center justify-between gap-2 sm:hidden">
                <div className="flex flex-wrap items-baseline gap-1.5 leading-tight tabular-nums">
                  <span className="text-sm font-semibold text-foreground">
                    {currency(salePrice)}
                  </span>
                  {hasDiscount && (
                    <span className="text-[10px] text-muted-foreground line-through">
                      {currency(originalPrice)}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleLockClick}
                    aria-label={`Masukkan enrollment code untuk ${program.name}`}
                    title="Masukkan enrollment code"
                    className="flex size-8 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <KeyRound className="size-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleCartClick}
                    aria-label={
                      isFree
                        ? `Daftar ${program.name}`
                        : inCart
                          ? `Lihat ${program.name} di keranjang`
                          : `Tambah ${program.name} ke keranjang`
                    }
                    title={inCart ? 'Buka keranjang' : 'Tambah ke keranjang'}
                    className={`flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      inCart
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground'
                    }`}
                  >
                    {inCart ? <Check className="size-3.5" /> : <ShoppingCart className="size-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    aria-label={`Lihat detail ${program.name}`}
                    title="Lihat detail"
                    className="flex size-8 items-center justify-center rounded-lg border border-border bg-secondary text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Eye className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop right price + compact actions */}
            <div className="hidden shrink-0 items-center gap-4 sm:flex">
              <div className="flex flex-col items-end text-right leading-tight tabular-nums">
                {hasDiscount && (
                  <span className="text-[11px] text-muted-foreground line-through">
                    {currency(originalPrice)}
                  </span>
                )}
                <span className="text-base font-semibold text-foreground">
                  {currency(salePrice)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleLockClick}
                  aria-label={`Masukkan enrollment code untuk ${program.name}`}
                  title="Masukkan enrollment code"
                  className="flex size-9 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <KeyRound className="size-4" />
                </button>

                <button
                  type="button"
                  onClick={handleCartClick}
                  aria-label={
                    isFree
                      ? `Daftar ${program.name}`
                      : inCart
                        ? `Lihat ${program.name} di keranjang`
                        : `Tambah ${program.name} ke keranjang`
                  }
                  title={inCart ? 'Sudah di keranjang — buka keranjang' : 'Tambah ke keranjang'}
                  className={`flex size-9 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    inCart
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground'
                  }`}
                >
                  {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
                </button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewOpen(true)}
                  className="h-9 whitespace-nowrap px-3 text-xs"
                >
                  Lihat Detail
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          /* Standard Grid Card layout */
          <Card className="group relative flex h-full flex-col overflow-hidden border-border bg-card shadow-none transition-colors hover:border-foreground/25">
            {/* Top-right Lock (Enrollment Code) + Cart icon buttons */}
            <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleLockClick}
                aria-label={`Masukkan enrollment code untuk ${program.name}`}
                title="Masukkan enrollment code"
                className="flex size-10 items-center justify-center rounded-xl border border-border/80 bg-card/90 text-foreground backdrop-blur-md transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-9"
              >
                <KeyRound className="size-4" />
              </button>

              <button
                type="button"
                onClick={handleCartClick}
                aria-label={
                  isFree
                    ? `Daftar ${program.name}`
                    : inCart
                      ? `Lihat ${program.name} di keranjang`
                      : `Tambah ${program.name} ke keranjang`
                }
                title={
                  isFree
                    ? 'Daftar program gratis'
                    : inCart
                      ? 'Sudah di keranjang — buka keranjang'
                      : 'Tambah ke keranjang'
                }
                className={`flex size-10 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-9 ${
                  inCart
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border/80 bg-card/90 text-foreground backdrop-blur-md hover:bg-primary hover:text-primary-foreground'
                }`}
              >
                {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
              </button>
            </div>

            {/* Thumbnail header */}
            <Link
              href={`/programs/${program.slug}`}
              onClick={handleOpenPreview}
              aria-label={`Lihat ringkasan ${program.name}`}
              className={`relative grid aspect-[16/10] w-full shrink-0 place-items-center overflow-hidden bg-gradient-to-br ${getVisualTone(
                program
              )}`}
            >
              {program.thumbnail_url ? (
                <img
                  src={program.thumbnail_url}
                  alt={program.name}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 px-4 text-center">
                  <BookOpen className="size-8 text-foreground/65" />
                  <span className="text-[11px] font-medium tracking-wide text-foreground/55">
                    {program.category_type || 'Program'}
                  </span>
                </div>
              )}
            </Link>

            {/* Body */}
            <CardContent className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
              <div>
                <Link
                  href={`/programs/${program.slug}`}
                  onClick={handleOpenPreview}
                  className="focus-visible:outline-none focus-visible:underline"
                >
                  <h2 className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-foreground/80">
                    {program.name}
                  </h2>
                </Link>

                {/* Tags / labels positioned BELOW the title as clean unboxed metadata */}
                {metaLabels.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                    {metaLabels.map((label, idx) => (
                      <span key={`${program.id}-${label}`} className="inline-flex items-center gap-1.5">
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{label}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                {program.short_description ||
                  'Program belajar terstruktur untuk membantu Anda mencapai target.'}
              </p>

              {/* Footer: Lihat Detail popup trigger on left, strikethrough & sale price on bottom-right */}
              <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewOpen(true)}
                  className="min-h-10 shrink-0 whitespace-nowrap px-3 text-xs sm:min-h-9"
                >
                  Lihat Detail
                </Button>

                <div className="flex flex-col items-end text-right leading-tight tabular-nums">
                  {hasDiscount && (
                    <span className="text-[11px] text-muted-foreground line-through">
                      {currency(originalPrice)}
                    </span>
                  )}
                  <span className="text-sm font-semibold text-foreground sm:text-base">
                    {currency(salePrice)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </motion.article>

      <ProgramPreviewModal
        program={program}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        onOpenEnrollment={() => setEnrollOpen(true)}
      />

      <EnrollmentCodeModal
        open={enrollOpen}
        onOpenChange={setEnrollOpen}
        programName={program.name}
      />
    </>
  );
}

