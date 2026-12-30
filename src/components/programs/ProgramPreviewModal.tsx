'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  KeyRound,
  Layers,
  Lock,
  LockOpen,
  ShoppingCart,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  getComponentIcon,
  getTemplateLabel,
  groupComponentsIntoLearningPaths,
  isItemFreeAccess,
} from '@/components/programs/ProgramLearningPathView';
import { alertActions } from '@/store/useAlertStore';
import { useCartStore } from '@/store/useCartStore';
import type { Program } from '@/types/sales';

interface ProgramPreviewModalProps {
  program: Program;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenEnrollment: () => void;
}

function formatCurrency(value?: string | number | null): string {
  const amount = Number(value ?? 0);
  if (amount === 0) return 'Gratis';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ProgramPreviewModal({
  program,
  open,
  onOpenChange,
  onOpenEnrollment,
}: ProgramPreviewModalProps) {
  const router = useRouter();
  const addItem = useCartStore((s) => s.addItem);
  const setCartOpen = useCartStore((s) => s.setOpen);
  const inCart = useCartStore((s) => s.items.some((item) => item.id === program.id));

  const salePrice = Number(program.base_price || 0);
  const originalPrice = Number(program.original_price || 0);
  const hasDiscount = originalPrice > salePrice && originalPrice > 0;
  const isFree = salePrice === 0;

  const metaLabels = Array.from(
    new Set(
      [
        program.category_type,
        program.delivery_mode,
        ...(program.tags?.slice(0, 3).map((tag) => tag.name) ?? []),
      ].filter((value): value is string => Boolean(value))
    )
  );

  const enabledComponents = useMemo(
    () =>
      (program.components ?? [])
        .filter((component) => component.is_enabled !== false)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [program.components]
  );

  const learningPaths = useMemo(
    () =>
      groupComponentsIntoLearningPaths(enabledComponents, {
        mode: 'preview',
        isFreeProgram: isFree,
      }),
    [enabledComponents, isFree]
  );

  // Default: expand first Learning Path whenever modal opens
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  useEffect(() => {
    if (open && learningPaths.length > 0) {
      setExpandedKeys([learningPaths[0].key]);
    }
  }, [open, program.id, learningPaths]);

  const togglePath = (key: string) => {
    setExpandedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleCartClick = () => {
    if (isFree) {
      alertActions.info(
        'Program gratis',
        'Program gratis dapat langsung diakses dari halaman detail tanpa keranjang.'
      );
      onOpenChange(false);
      router.push(`/programs/${program.slug}`);
      return;
    }

    if (inCart) {
      onOpenChange(false);
      setCartOpen(true);
      return;
    }

    addItem(program);
    alertActions.success(
      'Masuk keranjang',
      `${program.name} ditambahkan ke keranjang. Buka ikon keranjang untuk checkout.`
    );
  };

  const handleDirectCheckout = () => {
    onOpenChange(false);
    if (isFree) {
      router.push(`/programs/${program.slug}`);
      return;
    }
    router.push(`/checkout?program_id=${program.id}`);
  };

  const handleOpenEnrollment = () => {
    onOpenChange(false);
    onOpenEnrollment();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden border-border bg-card p-0 text-card-foreground sm:max-w-lg sm:rounded-2xl">
        {/* Top-right Cart button pinned beside DialogContent's built-in Close (X) button */}
        <button
          type="button"
          onClick={handleCartClick}
          aria-label={
            isFree
              ? `Program gratis ${program.name}`
              : inCart
                ? `Buka ${program.name} di keranjang`
                : `Masukkan ${program.name} ke keranjang`
          }
          title={
            isFree
              ? 'Program gratis'
              : inCart
                ? 'Sudah di keranjang — buka keranjang'
                : 'Masukkan ke keranjang'
          }
          className={`absolute right-12 top-3 z-20 flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            inCart
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground'
          }`}
        >
          {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
        </button>

        {/* Pinned Header: stays fixed at top when body scrolls */}
        <div className="relative shrink-0 border-b border-primary/20 bg-gradient-to-br from-primary/10 via-card to-chart-2/8 px-5 pb-3.5 pr-24 pt-4 sm:px-6 sm:pb-4 sm:pr-24 sm:pt-5">
          <div className="h-1 w-full bg-gradient-to-r from-primary via-chart-2 to-chart-4 absolute inset-x-0 top-0" aria-hidden="true" />
          <DialogHeader className="space-y-2 text-left">
            {metaLabels.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {metaLabels.map((label) => (
                  <span
                    key={`${program.id}-preview-${label}`}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      label === program.category_type
                        ? 'border-primary/30 bg-primary/12 text-primary'
                        : label === program.delivery_mode
                          ? 'border-chart-3/30 bg-chart-3/12 text-chart-3'
                          : 'border-chart-2/25 bg-chart-2/10 text-chart-2'
                    }`}
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}

            <DialogTitle className="text-base font-bold leading-snug tracking-tight text-foreground sm:text-xl">
              {program.name}
            </DialogTitle>
          </DialogHeader>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            {program.short_description ||
              'Program belajar terstruktur untuk membantu Anda mencapai target.'}
          </DialogDescription>

          {/* Price Summary */}
          <div className="flex items-baseline justify-between gap-3 rounded-xl border border-primary/25 bg-gradient-to-r from-primary/10 to-chart-2/8 px-4 py-3">
            <span className="text-xs font-semibold text-primary">Biaya program</span>
            <div className="flex items-baseline gap-2 tabular-nums">
              {hasDiscount && (
                <span className="text-xs text-muted-foreground line-through">
                  {formatCurrency(originalPrice)}
                </span>
              )}
              <span className={`text-base font-bold sm:text-lg ${isFree ? 'text-chart-3' : 'text-foreground'}`}>
                {formatCurrency(salePrice)}
              </span>
            </div>
          </div>

        {/* Collapsible Learning Paths */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Learning Path & Komponen
            </h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              {learningPaths.length} path · {enabledComponents.length} komponen
            </span>
          </div>

          {learningPaths.length > 0 ? (
            <div className="space-y-2">
              {learningPaths.map((path) => {
                const isExpanded = expandedKeys.includes(path.key);
                const PadlockIcon = path.allUnlocked ? LockOpen : Lock;

                return (
                  <div
                    key={path.key}
                    className="overflow-hidden rounded-xl border border-border bg-background/60"
                  >
                    <button
                      type="button"
                      onClick={() => togglePath(path.key)}
                      aria-expanded={isExpanded}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${
                            path.allUnlocked
                              ? 'bg-chart-3/15 text-chart-3'
                              : 'bg-secondary text-muted-foreground'
                          }`}
                          title={
                            path.allUnlocked
                              ? 'Akses gratis tanpa enroll'
                              : 'Terkunci — perlu enroll atau beli program'
                          }
                        >
                          <PadlockIcon className="size-3.5" />
                        </span>

                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
                            {path.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {path.items.length} komponen
                            <span aria-hidden="true"> · </span>
                            <span
                              className={
                                path.allUnlocked
                                  ? 'font-semibold text-chart-3'
                                  : ''
                              }
                            >
                              {path.allUnlocked ? 'Akses Gratis' : 'Perlu Enroll'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <ChevronDown
                        className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          key={`${path.key}-body`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <ul className="divide-y divide-border border-t border-border bg-card/70">
                            {path.items.map((component, idx) => {
                              const Icon = getComponentIcon(component.icon, component.code);
                              const itemFree = isItemFreeAccess(component, isFree);
                              const ItemLockIcon = itemFree ? LockOpen : Lock;
                              const title = component.label?.trim() || component.name;
                              return (
                                <li
                                  key={component.id ?? `${component.code}-${idx}`}
                                  className="flex items-center gap-3 px-3.5 py-2.5"
                                >
                                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground/80">
                                    <Icon className="size-4" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">
                                      {title}
                                    </p>
                                    <p className="truncate text-[11px] text-muted-foreground">
                                      {getTemplateLabel(component)}
                                    </p>
                                  </div>
                                  <ItemLockIcon
                                    className={`size-3.5 shrink-0 ${
                                      itemFree
                                        ? 'text-chart-3'
                                        : 'text-muted-foreground/70'
                                    }`}
                                    aria-label={itemFree ? 'Akses gratis' : 'Terkunci'}
                                  />
                                </li>
                              );
                            })}
                          </ul>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border bg-background/50 px-3.5 py-4 text-center text-xs text-muted-foreground">
              Rincian komponen tersedia di halaman detail program.
            </p>
          )}
        </div>

        {/* 3 Vertical Center-Aligned Action Buttons */}
        <div className="flex flex-col items-center gap-2 border-t border-border pt-4">
          <Button
            asChild
            className="min-h-11 w-full max-w-xs justify-center gap-2 text-xs font-medium sm:min-h-10 sm:text-sm"
          >
            <Link href={`/programs/${program.slug}`} onClick={() => onOpenChange(false)}>
              <Layers className="size-4" />
              Lihat Detail Komponen
            </Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleDirectCheckout}
            className="min-h-11 w-full max-w-xs justify-center gap-2 text-xs font-medium sm:min-h-10 sm:text-sm"
          >
            <span>{isFree ? 'Daftar Gratis' : 'Checkout Langsung'}</span>
            <ArrowRight className="size-4" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={handleOpenEnrollment}
            className="h-auto min-h-10 w-full max-w-xs justify-center gap-2 whitespace-normal py-2 text-center text-xs font-medium leading-snug text-muted-foreground hover:text-foreground"
          >
            <KeyRound className="size-3.5 shrink-0" />
            <span>Punya kode pendaftaran? Masukkan Enrollment Code</span>
          </Button>
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
