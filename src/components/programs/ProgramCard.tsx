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
import { cn } from '@/lib/utils';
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

export function getProgramPalette(categoryType?: string | null) {
  switch (categoryType) {
    case 'Chapter':
      return {
        tone: 'from-chart-2/25 via-chart-2/12 to-muted',
        cardSurface: 'border-chart-2/30 bg-gradient-to-br from-chart-2/10 via-card to-card hover:border-chart-2/60',
        pageWash: 'from-chart-2/12 via-background to-chart-4/6',
        bar: 'bg-chart-2',
        borderLeft: 'border-l-chart-2',
        dot: 'bg-chart-2',
        icon: 'text-chart-2',
        badge: 'border-chart-2/35 bg-chart-2/15 text-chart-2',
        button: 'border-chart-2 bg-chart-2 text-primary-foreground hover:bg-chart-2/90',
        iconButton: 'border-chart-2/30 bg-chart-2/10 text-chart-2 hover:bg-chart-2 hover:text-primary-foreground',
        metaText: 'border-chart-2/20 bg-chart-2/8 text-foreground/85',
        accentText: 'text-chart-2',
        divider: 'border-chart-2/20',
      };
    case 'Partnership':
      return {
        tone: 'from-chart-4/25 via-chart-4/12 to-muted',
        cardSurface: 'border-chart-4/30 bg-gradient-to-br from-chart-4/10 via-card to-card hover:border-chart-4/60',
        pageWash: 'from-chart-4/12 via-background to-chart-2/6',
        bar: 'bg-chart-4',
        borderLeft: 'border-l-chart-4',
        dot: 'bg-chart-4',
        icon: 'text-chart-4',
        badge: 'border-chart-4/35 bg-chart-4/15 text-chart-4',
        button: 'border-chart-4 bg-chart-4 text-primary-foreground hover:bg-chart-4/90',
        iconButton: 'border-chart-4/30 bg-chart-4/10 text-chart-4 hover:bg-chart-4 hover:text-primary-foreground',
        metaText: 'border-chart-4/20 bg-chart-4/8 text-foreground/85',
        accentText: 'text-chart-4',
        divider: 'border-chart-4/20',
      };
    default:
      return {
        tone: 'from-primary/20 via-chart-3/12 to-muted',
        cardSurface: 'border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card hover:border-primary/55',
        pageWash: 'from-primary/10 via-background to-chart-3/6',
        bar: 'bg-primary',
        borderLeft: 'border-l-primary',
        dot: 'bg-primary',
        icon: 'text-primary',
        badge: 'border-primary/30 bg-primary/12 text-primary',
        button: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
        iconButton: 'border-primary/25 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground',
        metaText: 'border-primary/20 bg-primary/8 text-foreground/85',
        accentText: 'text-primary',
        divider: 'border-primary/20',
      };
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
  const discountPct = hasDiscount ? Math.round(((originalPrice - salePrice) / originalPrice) * 100) : 0;
  const isFree = salePrice === 0;
  const palette = getProgramPalette(program.category_type);
  const imageSrc = program.thumbnail_url || program.cover_url || null;

  const metaLabels = Array.from(
    new Set(
      [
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
      alertActions.info(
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
          /* Horizontal List layout with dynamic Color Palette card tint, labels, and buttons */
          <Card
            className={cn(
              'group flex flex-row items-center gap-3 overflow-hidden border border-l-4 p-3 shadow-sm transition-all duration-200 hover:shadow-md sm:gap-4 sm:p-4',
              palette.cardSurface,
              palette.borderLeft
            )}
          >
            <Link
              href={`/programs/${program.slug}`}
              onClick={handleOpenPreview}
              aria-label={`Lihat ringkasan ${program.name}`}
              className={cn(
                'relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-border/60 sm:size-20',
                imageSrc ? 'bg-muted/30' : cn('bg-gradient-to-br', palette.tone)
              )}
            >
              {imageSrc ? (
                <img
                  src={imageSrc}
                  alt={program.name}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.05]"
                />
              ) : (
                <BookOpen className={cn('size-5 sm:size-6', palette.icon)} />
              )}
            </Link>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {program.category_type && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                      palette.badge
                    )}
                  >
                    <span className={cn('size-1.5 rounded-[2px]', palette.dot)} aria-hidden="true" />
                    {program.category_type}
                  </span>
                )}
                {program.delivery_mode && (
                  <span className="rounded-md border border-chart-3/30 bg-chart-3/12 px-2 py-0.5 text-[10px] font-semibold text-chart-3">
                    {program.delivery_mode}
                  </span>
                )}
                {hasDiscount && discountPct > 0 && (
                  <span className="rounded-md bg-destructive px-1.5 py-0.5 text-[10px] font-bold text-destructive-foreground tabular-nums">
                    -{discountPct}%
                  </span>
                )}
              </div>

              <Link
                href={`/programs/${program.slug}`}
                onClick={handleOpenPreview}
                className="focus-visible:outline-none focus-visible:underline"
              >
                <h2 className="mt-1 line-clamp-1 text-sm font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-base">
                  {program.name}
                </h2>
              </Link>

              <p className="mt-0.5 hidden text-xs text-muted-foreground sm:line-clamp-1">
                {program.short_description ||
                  'Program belajar terstruktur untuk membantu Anda mencapai target.'}
              </p>

              {/* Mobile inline price + colored action buttons */}
              <div className="mt-2 flex items-center justify-between gap-2 sm:hidden">
                <div className="flex flex-wrap items-baseline gap-1.5 leading-tight tabular-nums">
                  <span
                    className={cn(
                      'text-sm font-bold',
                      isFree ? 'text-chart-3' : 'text-foreground'
                    )}
                  >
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
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      palette.iconButton
                    )}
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
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      inCart ? 'border-chart-3 bg-chart-3 text-primary-foreground' : palette.iconButton
                    )}
                  >
                    {inCart ? <Check className="size-3.5" /> : <ShoppingCart className="size-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    aria-label={`Lihat detail ${program.name}`}
                    title="Lihat detail"
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      palette.button
                    )}
                  >
                    <Eye className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop right price + colored action buttons */}
            <div className="hidden shrink-0 items-center gap-4 sm:flex">
              <div className="flex flex-col items-end text-right leading-tight tabular-nums">
                {hasDiscount && (
                  <span className="text-[11px] text-muted-foreground line-through">
                    {currency(originalPrice)}
                  </span>
                )}
                <span
                  className={cn(
                    'text-base font-bold',
                    isFree ? 'text-chart-3' : 'text-foreground'
                  )}
                >
                  {currency(salePrice)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleLockClick}
                  aria-label={`Masukkan enrollment code untuk ${program.name}`}
                  title="Masukkan enrollment code"
                  className={cn(
                    'flex size-9 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    palette.iconButton
                  )}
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
                  className={cn(
                    'flex size-9 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    inCart ? 'border-chart-3 bg-chart-3 text-primary-foreground' : palette.iconButton
                  )}
                >
                  {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
                </button>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => setPreviewOpen(true)}
                  className={cn('h-9 whitespace-nowrap border px-3 text-xs font-semibold shadow-sm', palette.button)}
                >
                  Lihat Detail
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          /* Standard Grid Card layout: dynamic Color Palette on card surface, labels & buttons; photo area kept clean */
          <Card
            className={cn(
              'group relative flex h-full flex-col overflow-hidden border shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md',
              palette.cardSurface
            )}
          >
            {/* Thin dynamic Color Palette top accent bar */}
            <div className={cn('h-1.5 w-full shrink-0', palette.bar)} aria-hidden="true" />

            {/* Clean Thumbnail Area — photo renders unobstructed; Color Palette template shows ONLY when empty */}
            <Link
              href={`/programs/${program.slug}`}
              onClick={handleOpenPreview}
              aria-label={`Lihat ringkasan ${program.name}`}
              className={cn(
                'relative grid aspect-[16/10] w-full shrink-0 place-items-center overflow-hidden border-b border-border/50',
                imageSrc ? 'bg-muted/30' : cn('bg-gradient-to-br', palette.tone)
              )}
            >
              {imageSrc ? (
                <img
                  src={imageSrc}
                  alt={program.name}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 px-4 text-center">
                  <div className="flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-card/85 shadow-sm backdrop-blur-sm">
                    <BookOpen className={cn('size-6', palette.icon)} />
                  </div>
                  <span className={cn('text-[11px] font-bold tracking-wide', palette.accentText)}>
                    {program.category_type || 'Program'}
                  </span>
                </div>
              )}
            </Link>

            {/* Body with colored labels, tinted surface, and colored CTA buttons */}
            <CardContent className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
              {/* Colored Labels Row (kept out of the photo so real images remain clean) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {program.category_type && (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                        palette.badge
                      )}
                    >
                      <span className={cn('size-1.5 rounded-[2px]', palette.dot)} aria-hidden="true" />
                      {program.category_type}
                    </span>
                  )}
                  {hasDiscount && discountPct > 0 && (
                    <span className="rounded-md bg-destructive px-2 py-0.5 text-[10px] font-bold text-destructive-foreground tabular-nums">
                      -{discountPct}%
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleLockClick}
                    aria-label={`Masukkan enrollment code untuk ${program.name}`}
                    title="Masukkan enrollment code"
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      palette.iconButton
                    )}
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
                    title={
                      isFree
                        ? 'Daftar program gratis'
                        : inCart
                          ? 'Sudah di keranjang — buka keranjang'
                          : 'Tambah ke keranjang'
                    }
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      inCart ? 'border-chart-3 bg-chart-3 text-primary-foreground' : palette.iconButton
                    )}
                  >
                    {inCart ? <Check className="size-3.5" /> : <ShoppingCart className="size-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <Link
                  href={`/programs/${program.slug}`}
                  onClick={handleOpenPreview}
                  className="focus-visible:outline-none focus-visible:underline"
                >
                  <h2 className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
                    {program.name}
                  </h2>
                </Link>

                {/* Colored tag labels below title */}
                {metaLabels.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {metaLabels.map((label) => (
                      <span
                        key={`${program.id}-${label}`}
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-[11px] font-medium',
                          label === program.delivery_mode
                            ? 'border-chart-3/30 bg-chart-3/12 text-chart-3'
                            : palette.metaText
                        )}
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                {program.short_description ||
                  'Program belajar terstruktur untuk membantu Anda mencapai target.'}
              </p>

              {/* Footer: Colored Lihat Detail CTA on left, price on bottom-right */}
              <div className={cn('mt-auto flex items-end justify-between gap-3 border-t pt-3.5', palette.divider)}>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setPreviewOpen(true)}
                  className={cn(
                    'min-h-10 shrink-0 whitespace-nowrap border px-3.5 text-xs font-semibold shadow-sm sm:min-h-9',
                    palette.button
                  )}
                >
                  Lihat Detail
                </Button>

                <div className="flex flex-col items-end text-right leading-tight tabular-nums">
                  {hasDiscount && (
                    <span className="text-[11px] text-muted-foreground line-through">
                      {currency(originalPrice)}
                    </span>
                  )}
                  <span
                    className={cn(
                      'text-sm font-bold sm:text-base',
                      isFree ? 'text-chart-3' : 'text-foreground'
                    )}
                  >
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
