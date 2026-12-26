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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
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

function getCategoryLabel(category: string | null): string {
  if (category === 'book') return 'Buku Fisik';
  if (category === 'module') return 'Modul Cetak';
  if (category === 'merchandise') return 'Merchandise';
  return 'Produk Store';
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
      <div className="py-24">
        <PageLoader text="Memuat rincian produk..." />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-20 text-center">
        <Package className="mx-auto size-16 text-zinc-400" />
        <h2 className="text-xl font-bold">Produk Tidak Ditemukan</h2>
        <p className="text-sm text-zinc-500">
          Produk yang Anda cari mungkin telah dihapus atau dinonaktifkan.
        </p>
        <Button asChild>
          <Link href="/store">Kembali ke Store</Link>
        </Button>
      </div>
    );
  }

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
    <div className="mx-auto max-w-6xl space-y-8 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Back button */}
      <div>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-3 text-muted-foreground hover:text-foreground"
        >
          <Link href="/store">
            <ArrowLeft className="mr-2 size-4" /> Kembali ke Katalog Store
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Column: Product Image & Highlights */}
        <div className="space-y-5 lg:col-span-5">
          <div className="overflow-hidden rounded-3xl border border-border bg-card p-4">
            <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl bg-secondary">
              {product.image_url ? (
                <img
                  src={product.image_url}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <Package className="size-20 stroke-1" />
                  <span className="text-sm font-medium">{getCategoryLabel(product.category)}</span>
                </div>
              )}

              {/* Stock status badge */}
              <div className="absolute right-3 top-3">
                {isOutOfStock ? (
                  <Badge variant="destructive">Stok Habis</Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  >
                    Stok Tersedia ({product.stock})
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Highlights */}
          <Card className="rounded-2xl border-border bg-card shadow-none">
            <CardContent className="space-y-3.5 p-5 text-sm">
              <div className="flex items-center gap-3 text-foreground/85">
                <ShieldCheck className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>100% Produk Resmi &amp; Original Arkanin Education</span>
              </div>
              <div className="flex items-center gap-3 text-foreground/85">
                <Truck className="size-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>Ambil mandiri di kantor cabang atau kirim ke seluruh Indonesia</span>
              </div>
              <div className="flex items-center gap-3 text-foreground/85">
                <Sparkles className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Utamakan penukaran Poin Prestasi &amp; Presensi Anda</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Pure Product Info & Checkout CTA (Payment & Shipping centralized in /checkout/store) */}
        <div className="space-y-6 lg:col-span-7">
          <div className="space-y-3">
            {product.category && (
              <Badge variant="outline" className="text-xs uppercase tracking-wider">
                {getCategoryLabel(product.category)}
              </Badge>
            )}
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {product.name}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {product.description ||
                'Produk fisik resmi Arkanin yang siap diambil di kantor cabang maupun dikirim ke alamat Anda.'}
            </p>
          </div>

          {/* Pricing & Quantity Card */}
          <Card className="rounded-2xl border-border bg-card shadow-none">
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Harga Penukaran
                  </span>
                  <div className="flex flex-col items-start leading-tight tabular-nums">
                    {hasCash && (
                      <span className="text-2xl font-bold text-muted-foreground line-through decoration-muted-foreground/75 sm:text-3xl">
                        {currency(product.price_cash)}
                      </span>
                    )}
                    <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600 dark:text-amber-400 sm:text-base">
                      <Coins className="size-4 shrink-0" />
                      {product.price_points.toLocaleString('id-ID')} Poin
                    </span>
                  </div>
                </div>

                {/* Quantity selector */}
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-muted-foreground">Jumlah:</span>
                  <div className="flex items-center rounded-xl border border-border bg-background">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-9 rounded-l-xl"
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
                      className="size-9 rounded-r-xl"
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5 text-xs sm:text-sm">
                  <span className="text-muted-foreground">Subtotal ({quantity} barang)</span>
                  <div className="flex items-baseline gap-2.5 tabular-nums">
                    {hasCash && (
                      <span className="font-semibold text-muted-foreground line-through">
                        {currency(totalCashNeeded)}
                      </span>
                    )}
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      {totalPointsNeeded.toLocaleString('id-ID')} Poin
                    </span>
                  </div>
                </div>
              )}

              {isAuthenticated && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs">
                  <span className="font-medium text-amber-700 dark:text-amber-300 tabular-nums">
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

          {/* Centralized Checkout Notice & CTA */}
          <div className="space-y-4 rounded-2xl border border-border bg-secondary/40 p-5 sm:p-6">
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Pemilihan <strong className="text-foreground">metode pembayaran</strong> (Tukar Poin Penuh, Manual Transfer, atau Duitku), <strong className="text-foreground">voucher promo &amp; ongkir</strong>, <strong className="text-foreground">metode pengiriman</strong> (Ambil Mandiri Gratis / Kurir Ekspedisi), serta pengisian <strong className="text-foreground">alamat pengiriman</strong> dilakukan terpusat di halaman Checkout Store.
            </p>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="min-h-12 flex-1 rounded-xl font-semibold"
              >
                <ShoppingCart className="mr-2 size-4" />
                Tambah ke Keranjang
              </Button>

              <Button
                type="button"
                disabled={isOutOfStock}
                onClick={handleProceedToCheckout}
                className="min-h-12 flex-1 rounded-xl font-semibold"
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
          </div>
        </div>
      </div>
    </div>
  );
}
