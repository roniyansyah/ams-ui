'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  Coins,
  Layers,
  Package,
  Shirt,
  ShoppingCart,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { alertActions } from '@/store/useAlertStore';
import { useCartStore } from '@/store/useCartStore';
import { cn } from '@/lib/utils';

export interface StoreProductItem {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_points: number;
  price_cash: string | number | null;
  stock: number;
  is_active: boolean;
  category: string | null;
}

interface StoreProductCardProps {
  product: StoreProductItem;
  index?: number;
  layout?: 'list' | 'grid';
}

export function formatStoreRupiah(value?: string | number | null): string {
  const amount = Number(value ?? 0);
  if (amount <= 0) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getStoreCategoryMeta(category?: string | null) {
  switch (category) {
    case 'book':
      return {
        label: 'Buku Fisik',
        shortLabel: 'Buku',
        icon: BookOpen,
        tone: 'from-chart-4/25 via-chart-4/12 to-muted',
        cardSurface: 'border-chart-4/30 bg-gradient-to-br from-chart-4/10 via-card to-card hover:border-chart-4/60',
        pageWash: 'from-chart-4/12 via-background to-chart-2/6',
        bar: 'bg-chart-4',
        borderLeft: 'border-l-chart-4',
        dot: 'bg-chart-4',
        iconClass: 'text-chart-4',
        badge: 'border-chart-4/35 bg-chart-4/15 text-chart-4',
        button: 'border-chart-4 bg-chart-4 text-primary-foreground hover:bg-chart-4/90',
        iconButton: 'border-chart-4/30 bg-chart-4/10 text-chart-4 hover:bg-chart-4 hover:text-primary-foreground',
        divider: 'border-chart-4/20',
      };
    case 'module':
      return {
        label: 'Modul Cetak',
        shortLabel: 'Modul',
        icon: Layers,
        tone: 'from-chart-2/25 via-chart-2/12 to-muted',
        cardSurface: 'border-chart-2/30 bg-gradient-to-br from-chart-2/10 via-card to-card hover:border-chart-2/60',
        pageWash: 'from-chart-2/12 via-background to-chart-4/6',
        bar: 'bg-chart-2',
        borderLeft: 'border-l-chart-2',
        dot: 'bg-chart-2',
        iconClass: 'text-chart-2',
        badge: 'border-chart-2/35 bg-chart-2/15 text-chart-2',
        button: 'border-chart-2 bg-chart-2 text-primary-foreground hover:bg-chart-2/90',
        iconButton: 'border-chart-2/30 bg-chart-2/10 text-chart-2 hover:bg-chart-2 hover:text-primary-foreground',
        divider: 'border-chart-2/20',
      };
    case 'merchandise':
      return {
        label: 'Merchandise',
        shortLabel: 'Merch',
        icon: Shirt,
        tone: 'from-chart-3/25 via-chart-3/12 to-muted',
        cardSurface: 'border-chart-3/30 bg-gradient-to-br from-chart-3/10 via-card to-card hover:border-chart-3/60',
        pageWash: 'from-chart-3/12 via-background to-primary/6',
        bar: 'bg-chart-3',
        borderLeft: 'border-l-chart-3',
        dot: 'bg-chart-3',
        iconClass: 'text-chart-3',
        badge: 'border-chart-3/35 bg-chart-3/15 text-chart-3',
        button: 'border-chart-3 bg-chart-3 text-primary-foreground hover:bg-chart-3/90',
        iconButton: 'border-chart-3/30 bg-chart-3/10 text-chart-3 hover:bg-chart-3 hover:text-primary-foreground',
        divider: 'border-chart-3/20',
      };
    default:
      return {
        label: 'Produk Store',
        shortLabel: 'Store',
        icon: Package,
        tone: 'from-primary/20 via-secondary to-muted',
        cardSurface: 'border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card hover:border-primary/55',
        pageWash: 'from-primary/10 via-background to-chart-4/6',
        bar: 'bg-primary',
        borderLeft: 'border-l-primary',
        dot: 'bg-primary',
        iconClass: 'text-primary',
        badge: 'border-primary/30 bg-primary/12 text-primary',
        button: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
        iconButton: 'border-primary/25 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground',
        divider: 'border-primary/20',
      };
  }
}

export default function StoreProductCard({
  product,
  index = 0,
  layout = 'grid',
}: StoreProductCardProps) {
  const isList = layout === 'list';
  const addStoreItem = useCartStore((s) => s.addStoreItem);
  const setCartOpen = useCartStore((s) => s.setOpen);
  const inCart = useCartStore((s) => s.storeItems.some((item) => item.id === product.id));

  const categoryMeta = getStoreCategoryMeta(product.category);
  const CategoryIcon = categoryMeta.icon;
  const isOutOfStock = product.stock <= 0;
  const hasPoints = product.price_points > 0;
  const hasCash = Boolean(product.price_cash && Number(product.price_cash) > 0);

  const handleCartClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (isOutOfStock) return;
    if (inCart) {
      setCartOpen(true);
      return;
    }

    addStoreItem(product, 1);
    alertActions.success(
      'Masuk keranjang',
      `${product.name} ditambahkan ke keranjang belanja.`
    );
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: Math.min(index * 0.025, 0.16) }}
      className="h-full"
    >
      {isList ? (
        <Card
          className={cn(
            'group flex flex-row items-center gap-3 overflow-hidden border border-l-4 p-3 shadow-sm transition-all duration-200 hover:shadow-md sm:gap-4 sm:p-4',
            categoryMeta.cardSurface,
            categoryMeta.borderLeft
          )}
        >
          <Link
            href={`/store/${product.slug}`}
            aria-label={`Lihat detail ${product.name}`}
            className={cn(
              'relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-border/60 sm:size-20',
              product.image_url ? 'bg-muted/30' : cn('bg-gradient-to-br', categoryMeta.tone)
            )}
          >
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.05]"
              />
            ) : (
              <CategoryIcon className={cn('size-5 sm:size-6', categoryMeta.iconClass)} />
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                  categoryMeta.badge
                )}
              >
                <span className={cn('size-1.5 rounded-[2px]', categoryMeta.dot)} aria-hidden="true" />
                {categoryMeta.label}
              </span>
              <span
                className={cn(
                  'rounded-md border px-2 py-0.5 text-[10px] font-semibold',
                  isOutOfStock
                    ? 'border-destructive/30 bg-destructive/12 text-destructive'
                    : 'border-chart-3/30 bg-chart-3/12 text-chart-3'
                )}
              >
                {isOutOfStock ? 'Stok habis' : `Stok ${product.stock}`}
              </span>
            </div>

            <Link
              href={`/store/${product.slug}`}
              className="focus-visible:outline-none focus-visible:underline"
            >
              <h2 className="mt-1 line-clamp-1 text-sm font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-base">
                {product.name}
              </h2>
            </Link>

            <p className="mt-0.5 hidden text-xs text-muted-foreground sm:line-clamp-1">
              {product.description || 'Produk fisik resmi Arkanin yang siap dikirim atau diambil di cabang.'}
            </p>

            {/* Mobile inline price + colored buttons */}
            <div className="mt-2 flex items-end justify-between gap-2 sm:hidden">
              <div className="flex flex-col items-start leading-tight tabular-nums">
                {hasCash && (
                  <span className="text-xs font-semibold text-muted-foreground line-through decoration-muted-foreground/75">
                    {formatStoreRupiah(product.price_cash)}
                  </span>
                )}
                {hasPoints && (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-chart-4">
                    <Coins className="size-3 shrink-0" />
                    {product.price_points.toLocaleString('id-ID')} Poin
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleCartClick}
                  aria-label={
                    inCart
                      ? `Lihat ${product.name} di keranjang`
                      : `Tambah ${product.name} ke keranjang`
                  }
                  title={
                    isOutOfStock
                      ? 'Stok habis'
                      : inCart
                        ? 'Sudah di keranjang — buka keranjang'
                        : 'Tambah ke keranjang'
                  }
                  className={cn(
                    'flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45',
                    inCart ? 'border-chart-3 bg-chart-3 text-primary-foreground' : categoryMeta.iconButton
                  )}
                >
                  {inCart ? <Check className="size-3.5" /> : <ShoppingCart className="size-3.5" />}
                </button>

                <Button
                  asChild
                  size="sm"
                  className={cn('h-8 whitespace-nowrap border px-2.5 text-xs font-semibold shadow-sm', categoryMeta.button)}
                >
                  <Link href={`/store/${product.slug}`}>Lihat Detail</Link>
                </Button>
              </div>
            </div>
          </div>

          {/* Desktop right block */}
          <div className="hidden shrink-0 items-center gap-4 sm:flex">
            <div className="flex flex-col items-end text-right leading-tight tabular-nums">
              {hasCash && (
                <span className="text-xs font-medium text-muted-foreground line-through decoration-muted-foreground/75">
                  {formatStoreRupiah(product.price_cash)}
                </span>
              )}
              {hasPoints && (
                <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-chart-4">
                  <Coins className="size-3.5 shrink-0" />
                  {product.price_points.toLocaleString('id-ID')} Poin
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleCartClick}
                aria-label={
                  inCart
                    ? `Lihat ${product.name} di keranjang`
                    : `Tambah ${product.name} ke keranjang`
                }
                title={
                  isOutOfStock
                    ? 'Stok habis'
                    : inCart
                      ? 'Sudah di keranjang — buka keranjang'
                      : 'Tambah ke keranjang'
                }
                className={cn(
                  'flex size-9 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45',
                  inCart ? 'border-chart-3 bg-chart-3 text-primary-foreground' : categoryMeta.iconButton
                )}
              >
                {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
              </button>

              <Button
                asChild
                size="sm"
                className={cn('h-9 whitespace-nowrap border px-3 text-xs font-semibold shadow-sm', categoryMeta.button)}
              >
                <Link href={`/store/${product.slug}`}>
                  Lihat Detail <ArrowRight className="ml-1 size-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Card
          className={cn(
            'group relative flex h-full flex-col overflow-hidden border shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md',
            categoryMeta.cardSurface
          )}
        >
          {/* Thin dynamic Color Palette top accent bar */}
          <div className={cn('h-1.5 w-full shrink-0', categoryMeta.bar)} aria-hidden="true" />

          {/* Clean Thumbnail Area — photo unobstructed; template only when empty */}
          <Link
            href={`/store/${product.slug}`}
            aria-label={`Lihat detail ${product.name}`}
            className={cn(
              'relative grid aspect-[16/10] w-full shrink-0 place-items-center overflow-hidden border-b border-border/50',
              product.image_url ? 'bg-muted/30' : cn('bg-gradient-to-br', categoryMeta.tone)
            )}
          >
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 px-4 text-center">
                <div className="flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-card/85 shadow-sm backdrop-blur-sm">
                  <CategoryIcon className={cn('size-6', categoryMeta.iconClass)} />
                </div>
                <span className={cn('text-[11px] font-bold tracking-wide', categoryMeta.iconClass)}>
                  {categoryMeta.label}
                </span>
              </div>
            )}
          </Link>

          {/* Body with colored labels, tinted card surface, and colored CTA buttons */}
          <CardContent className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
            {/* Colored Category & Stock Labels + Cart button kept out of photo */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                    categoryMeta.badge
                  )}
                >
                  <span className={cn('size-1.5 rounded-[2px]', categoryMeta.dot)} aria-hidden="true" />
                  {categoryMeta.shortLabel}
                </span>
                <span
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[10px] font-semibold',
                    isOutOfStock
                      ? 'border-destructive/30 bg-destructive/12 text-destructive'
                      : 'border-chart-3/30 bg-chart-3/12 text-chart-3'
                  )}
                >
                  {isOutOfStock ? 'Habis' : `Stok ${product.stock}`}
                </span>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleCartClick}
                aria-label={
                  inCart
                    ? `Lihat ${product.name} di keranjang`
                    : `Tambah ${product.name} ke keranjang`
                }
                title={
                  isOutOfStock
                    ? 'Stok habis'
                    : inCart
                      ? 'Sudah di keranjang — buka keranjang'
                      : 'Tambah ke keranjang'
                }
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45',
                  inCart ? 'border-chart-3 bg-chart-3 text-primary-foreground' : categoryMeta.iconButton
                )}
              >
                {inCart ? <Check className="size-3.5" /> : <ShoppingCart className="size-3.5" />}
              </button>
            </div>

            <div>
              <Link
                href={`/store/${product.slug}`}
                className="focus-visible:outline-none focus-visible:underline"
              >
                <h2 className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
                  {product.name}
                </h2>
              </Link>
            </div>

            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
              {product.description ||
                'Produk fisik resmi Arkanin yang siap dikirim atau diambil di cabang.'}
            </p>

            {/* Footer */}
            <div className={cn('mt-auto flex items-end justify-between gap-3 border-t pt-3.5', categoryMeta.divider)}>
              <div className="flex flex-col items-start text-left leading-tight tabular-nums">
                {hasCash && (
                  <span className="text-xs font-medium text-muted-foreground line-through decoration-muted-foreground/75 sm:text-sm">
                    {formatStoreRupiah(product.price_cash)}
                  </span>
                )}
                {hasPoints && (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-chart-4">
                    <Coins className="size-3.5 shrink-0" />
                    {product.price_points.toLocaleString('id-ID')} Poin
                  </span>
                )}
              </div>

              <Button
                asChild
                size="sm"
                className={cn(
                  'min-h-10 shrink-0 whitespace-nowrap border px-3.5 text-xs font-semibold shadow-sm sm:min-h-9',
                  categoryMeta.button
                )}
              >
                <Link href={`/store/${product.slug}`}>
                  Lihat Detail <ArrowRight className="ml-1 size-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </motion.article>
  );
}
