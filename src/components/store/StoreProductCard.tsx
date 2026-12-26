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
        tone: 'from-amber-50 to-stone-100 dark:from-amber-950/35 dark:to-zinc-900',
      };
    case 'module':
      return {
        label: 'Modul Cetak',
        shortLabel: 'Modul',
        icon: Layers,
        tone: 'from-sky-50 to-slate-100 dark:from-sky-950/35 dark:to-zinc-900',
      };
    case 'merchandise':
      return {
        label: 'Merchandise',
        shortLabel: 'Merch',
        icon: Shirt,
        tone: 'from-stone-100 to-zinc-200/80 dark:from-zinc-800/80 dark:to-zinc-900',
      };
    default:
      return {
        label: 'Produk Store',
        shortLabel: 'Store',
        icon: Package,
        tone: 'from-stone-100 to-zinc-200/80 dark:from-zinc-800/80 dark:to-zinc-900',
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

  const metaLabels = [
    categoryMeta.label,
    isOutOfStock ? 'Stok habis' : `Stok ${product.stock}`,
  ];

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
        <Card className="group flex flex-row items-center gap-3 overflow-hidden border-border bg-card p-3 shadow-none transition-colors hover:border-foreground/25 sm:gap-4 sm:p-4">
          <Link
            href={`/store/${product.slug}`}
            aria-label={`Lihat detail ${product.name}`}
            className={`relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br sm:size-20 ${categoryMeta.tone}`}
          >
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
              />
            ) : (
              <CategoryIcon className="size-5 text-foreground/65 sm:size-6" />
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <Link
              href={`/store/${product.slug}`}
              className="focus-visible:outline-none focus-visible:underline"
            >
              <h2 className="line-clamp-1 text-sm font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-foreground/80 sm:text-base">
                {product.name}
              </h2>
            </Link>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground sm:text-xs">
              <span>{categoryMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isOutOfStock
                    ? 'font-medium text-destructive'
                    : 'text-emerald-700 dark:text-emerald-400'
                }
              >
                {isOutOfStock ? 'Stok habis' : `Stok ${product.stock}`}
              </span>
            </div>

            <p className="mt-1 hidden text-xs text-muted-foreground sm:line-clamp-1">
              {product.description || 'Produk fisik resmi Arkanin yang siap dikirim atau diambil di cabang.'}
            </p>

            {/* Mobile inline price (left) + actions (right) */}
            <div className="mt-2 flex items-end justify-between gap-2 sm:hidden">
              <div className="flex flex-col items-start leading-tight tabular-nums">
                {hasCash && (
                  <span className="text-sm font-semibold text-muted-foreground line-through decoration-muted-foreground/75">
                    {formatStoreRupiah(product.price_cash)}
                  </span>
                )}
                {hasPoints && (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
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
                  className={`flex size-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 ${
                    inCart
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground'
                  }`}
                >
                  {inCart ? <Check className="size-3.5" /> : <ShoppingCart className="size-3.5" />}
                </button>

                <Button asChild variant="outline" size="sm" className="h-8 whitespace-nowrap px-2.5 text-xs">
                  <Link href={`/store/${product.slug}`}>Lihat Detail</Link>
                </Button>
              </div>
            </div>
          </div>

          {/* Desktop right block: price (left) + actions (right) */}
          <div className="hidden shrink-0 items-center gap-4 sm:flex">
            <div className="flex flex-col items-start text-left leading-tight tabular-nums">
              {hasCash && (
                <span className="text-base font-semibold text-muted-foreground line-through decoration-muted-foreground/75">
                  {formatStoreRupiah(product.price_cash)}
                </span>
              )}
              {hasPoints && (
                <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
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
                className={`flex size-9 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 ${
                  inCart
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground'
                }`}
              >
                {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
              </button>

              <Button asChild variant="outline" size="sm" className="h-9 whitespace-nowrap px-3 text-xs">
                <Link href={`/store/${product.slug}`}>
                  Lihat Detail <ArrowRight className="ml-1 size-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="group relative flex h-full flex-col overflow-hidden border-border bg-card shadow-none transition-colors hover:border-foreground/25">
          {/* Top-right Add-to-Cart icon button */}
          <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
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
              className={`flex size-10 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 sm:size-9 ${
                inCart
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border/80 bg-card/90 text-foreground backdrop-blur-md hover:bg-primary hover:text-primary-foreground'
              }`}
            >
              {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
            </button>
          </div>

          {/* Thumbnail */}
          <Link
            href={`/store/${product.slug}`}
            aria-label={`Lihat detail ${product.name}`}
            className={`relative grid aspect-[16/10] w-full shrink-0 place-items-center overflow-hidden bg-gradient-to-br ${categoryMeta.tone}`}
          >
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 px-4 text-center">
                <CategoryIcon className="size-8 text-foreground/65" />
                <span className="text-[11px] font-medium tracking-wide text-foreground/55">
                  {categoryMeta.label}
                </span>
              </div>
            )}
          </Link>

          {/* Body */}
          <CardContent className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
            <div>
              <Link
                href={`/store/${product.slug}`}
                className="focus-visible:outline-none focus-visible:underline"
              >
                <h2 className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-foreground/80">
                  {product.name}
                </h2>
              </Link>

              {/* Unboxed metadata below title (category + stock status) */}
              <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                {metaLabels.map((label, idx) => (
                  <span key={`${product.id}-${label}`} className="inline-flex items-center gap-1.5">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span
                      className={
                        idx === 1
                          ? isOutOfStock
                            ? 'font-medium text-destructive'
                            : 'text-emerald-700 dark:text-emerald-400'
                          : undefined
                      }
                    >
                      {label}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
              {product.description ||
                'Produk fisik resmi Arkanin yang siap dikirim atau diambil di cabang.'}
            </p>

            {/* Footer: Crossed-out cash price (larger) & primary points (smaller) on left, Lihat Detail CTA on right */}
            <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3.5">
              <div className="flex flex-col items-start text-left leading-tight tabular-nums">
                {hasCash && (
                  <span className="text-base font-semibold text-muted-foreground line-through decoration-muted-foreground/75 sm:text-lg">
                    {formatStoreRupiah(product.price_cash)}
                  </span>
                )}
                {hasPoints && (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    <Coins className="size-3.5 shrink-0" />
                    {product.price_points.toLocaleString('id-ID')} Poin
                  </span>
                )}
              </div>

              <Button
                asChild
                variant="outline"
                size="sm"
                className="min-h-10 shrink-0 whitespace-nowrap px-3 text-xs sm:min-h-9"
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
