'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Truck,
} from 'lucide-react';
import { getStoreCategoryMeta } from '@/components/store/StoreProductCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useCartStore } from '@/store/useCartStore';

interface StoreProduct {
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

function currency(val: string | number | null): string {
  if (!val) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val));
}

export default function ProductDetailPage() {
  const params = useParams();
  const slug = params?.slug as string;
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const addStoreItem = useCartStore((s) => s.addStoreItem);
  const selectOnlyStoreItem = useCartStore((s) => s.selectOnlyStoreItem);
  const setCartOpen = useCartStore((s) => s.setOpen);

  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [userPoints, setUserPoints] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    apiClient.store
      .productDetail(slug)
      .then((res) => {
        if (!active) return;
        setProduct(res.data ?? null);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Failed to load product detail:', err);
        setProduct(null);
        alertActions.error('Produk tidak ditemukan atau tidak aktif.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!isAuthenticated) {
      setUserPoints(0);
      return;
    }
    let active = true;
    apiClient.points
      .me()
      .then((res) => {
        if (active && res.data && typeof res.data.balance === 'number') {
          setUserPoints(res.data.balance);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-chart-4/10 via-background to-chart-2/8 py-24">
        <PageLoader text="Memuat rincian produk..." />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-chart-4/10 via-background to-chart-2/8 px-4 py-20">
        <div className="mx-auto max-w-lg space-y-4 rounded-3xl border border-chart-4/25 bg-card/90 p-8 text-center shadow-sm">
          <Package className="mx-auto size-16 text-muted-foreground" />
          <h2 className="text-xl font-bold">Produk Tidak Ditemukan</h2>
          <p className="text-sm text-muted-foreground">
            Produk yang Anda cari mungkin telah dihapus atau dinonaktifkan.
          </p>
          <Button asChild>
            <Link href="/store">Kembali ke Store</Link>
          </Button>
        </div>
      </div>
    );
  }

  const categoryMeta = getStoreCategoryMeta(product.category);
  const CategoryIcon = categoryMeta.icon;
  const isOutOfStock = product.stock <= 0;
  const hasCash = Boolean(product.price_cash && Number(product.price_cash) > 0);
  const totalPointsNeeded = product.price_points * quantity;
  const totalCashNeeded = Number(product.price_cash ?? 0) * quantity;
  const hasEnoughPoints = userPoints >= totalPointsNeeded;

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addStoreItem(product, quantity);
    alertActions.success(
      'Masuk keranjang',
      `${product.name} (${quantity}x) ditambahkan ke keranjang.`
    );
    setCartOpen(true);
  };

  const handleProceedToCheckout = () => {
    if (isOutOfStock) return;
    addStoreItem(product, quantity);
    selectOnlyStoreItem(product.id);
    router.push('/checkout/store');
  };

  return (
    <main className={cn('min-h-screen bg-gradient-to-b pb-20 pt-6', categoryMeta.pageWash)}>
      <div className="mx-auto max-w-6xl space-y-7 px-4 sm:px-6 lg:px-8">
        {/* Back button */}
        <div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className={cn('rounded-xl border', categoryMeta.badge)}
          >
            <Link href="/store">
              <ArrowLeft className="mr-2 size-4" /> Kembali ke Katalog Store
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Clean Photo-Ready Image & Tinted Highlights */}
          <div className="space-y-5 lg:col-span-5">
            <Card className={cn('overflow-hidden rounded-3xl border shadow-sm', categoryMeta.cardSurface)}>
              <div className={cn('h-1.5 w-full', categoryMeta.bar)} aria-hidden="true" />
              <div className="p-4">
                <div
                  className={cn(
                    'relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-border/50',
                    product.image_url ? 'bg-muted/30' : cn('bg-gradient-to-br', categoryMeta.tone)
                  )}
                >
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-3 px-6 text-center">
                      <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-card/85 shadow-sm backdrop-blur-sm">
                        <CategoryIcon className={cn('size-8', categoryMeta.iconClass)} />
                      </div>
                      <span className={cn('text-sm font-bold tracking-wide', categoryMeta.iconClass)}>
                        {categoryMeta.label}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </Card>

            {/* Tinted Highlights */}
            <Card className={cn('rounded-2xl border shadow-sm', categoryMeta.cardSurface)}>
              <CardContent className="space-y-3.5 p-5 text-sm">
                <div className="flex items-center gap-3 text-foreground/90">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-chart-3/30 bg-chart-3/12 text-chart-3">
                    <ShieldCheck className="size-4" />
                  </span>
                  <span>100% Produk Resmi &amp; Original Arkanin Education</span>
                </div>
                <div className="flex items-center gap-3 text-foreground/90">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-chart-2/30 bg-chart-2/12 text-chart-2">
                    <Truck className="size-4" />
                  </span>
                  <span>Ambil mandiri di kantor cabang atau kirim ke seluruh Indonesia</span>
                </div>
                <div className="flex items-center gap-3 text-foreground/90">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-chart-4/30 bg-chart-4/12 text-chart-4">
                    <Sparkles className="size-4" />
                  </span>
                  <span>Utamakan penukaran Poin Prestasi &amp; Presensi Anda</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Colored Labels, Tinted Pricing Card & Dynamic Buttons */}
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold uppercase tracking-wider',
                    categoryMeta.badge
                  )}
                >
                  <span className={cn('size-1.5 rounded-[2px]', categoryMeta.dot)} aria-hidden="true" />
                  {categoryMeta.label}
                </span>
                {isOutOfStock ? (
                  <span className="rounded-lg bg-destructive px-2.5 py-1 text-xs font-bold text-destructive-foreground">
                    Stok Habis
                  </span>
                ) : (
                  <span className="rounded-lg border border-chart-3/35 bg-chart-3/15 px-2.5 py-1 text-xs font-bold text-chart-3">
                    Stok Tersedia ({product.stock})
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
                {product.name}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                {product.description ||
                  'Produk fisik resmi Arkanin yang siap diambil di kantor cabang maupun dikirim ke alamat Anda.'}
              </p>
            </div>

            {/* Tinted Pricing & Quantity Card */}
            <Card className="overflow-hidden rounded-2xl border border-chart-4/35 bg-gradient-to-br from-chart-4/12 via-card to-card shadow-sm">
              <div className="h-1.5 w-full bg-chart-4" aria-hidden="true" />
              <CardContent className="space-y-5 p-5 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-chart-4">
                      Harga Penukaran
                    </span>
                    <div className="flex flex-col items-start leading-tight tabular-nums">
                      {hasCash && (
                        <span className="text-2xl font-bold text-muted-foreground line-through decoration-muted-foreground/75 sm:text-3xl">
                          {currency(product.price_cash)}
                        </span>
                      )}
                      <span className="mt-1 inline-flex items-center gap-1.5 text-base font-bold text-chart-4 sm:text-lg">
                        <Coins className="size-4 shrink-0" />
                        {product.price_points.toLocaleString('id-ID')} Poin
                      </span>
                    </div>
                  </div>

                  {/* Quantity selector */}
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-muted-foreground">Jumlah:</span>
                    <div className="flex items-center rounded-xl border border-chart-4/30 bg-background/90">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-9 rounded-l-xl hover:bg-chart-4/15 hover:text-chart-4"
                        disabled={quantity <= 1 || isOutOfStock}
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        aria-label="Kurangi jumlah"
                      >
                        <Minus className="size-3.5" />
                      </Button>
                      <span className="w-9 text-center text-sm font-bold tabular-nums">
                        {quantity}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-9 rounded-r-xl hover:bg-chart-4/15 hover:text-chart-4"
                        disabled={quantity >= product.stock || isOutOfStock}
                        onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                        aria-label="Tambah jumlah"
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                {quantity > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-chart-4/25 pt-3.5 text-xs sm:text-sm">
                    <span className="text-muted-foreground">Subtotal ({quantity} barang)</span>
                    <div className="flex items-baseline gap-2.5 tabular-nums">
                      {hasCash && (
                        <span className="font-semibold text-muted-foreground line-through">
                          {currency(totalCashNeeded)}
                        </span>
                      )}
                      <span className="font-bold text-chart-4">
                        {totalPointsNeeded.toLocaleString('id-ID')} Poin
                      </span>
                    </div>
                  </div>
                )}

                {isAuthenticated && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-chart-4/30 bg-chart-4/12 p-3 text-xs">
                    <span className="font-medium text-chart-4 tabular-nums">
                      Saldo Poin Anda: <strong>{userPoints.toLocaleString('id-ID')} Poin</strong>
                    </span>
                    {!hasEnoughPoints && (
                      <span className="font-semibold text-destructive tabular-nums">
                        Kurang {(totalPointsNeeded - userPoints).toLocaleString('id-ID')} Poin
                      </span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Centralized Checkout Notice & Colored CTA Buttons */}
            <Card className={cn('rounded-2xl border shadow-sm', categoryMeta.cardSurface)}>
              <CardContent className="space-y-4 p-5 sm:p-6">
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Pemilihan <strong className="text-foreground">metode pembayaran</strong> (Tukar Poin Penuh, Manual Transfer, atau Duitku), <strong className="text-foreground">voucher promo &amp; ongkir</strong>, <strong className="text-foreground">metode pengiriman</strong> (Ambil Mandiri Gratis / Kurir Ekspedisi), serta pengisian <strong className="text-foreground">alamat pengiriman</strong> dilakukan terpusat di halaman Checkout Store.
                </p>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isOutOfStock}
                    onClick={handleAddToCart}
                    className={cn(
                      'min-h-12 flex-1 rounded-xl border font-semibold',
                      categoryMeta.iconButton
                    )}
                  >
                    <ShoppingCart className="mr-2 size-4" />
                    Tambah ke Keranjang
                  </Button>

                  <Button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={handleProceedToCheckout}
                    className={cn(
                      'min-h-12 flex-1 rounded-xl border font-semibold shadow-sm',
                      categoryMeta.button
                    )}
                  >
                    {isOutOfStock ? (
                      'Stok Habis'
                    ) : (
                      <>
                        Lanjut ke Checkout
                        <ArrowRight className="ml-2 size-4" />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
