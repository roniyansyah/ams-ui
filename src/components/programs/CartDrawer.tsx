'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  Coins,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { isItemSelected, useCartStore } from '@/store/useCartStore';

function formatRupiah(value?: string | number | null): string {
  const amount = Number(value ?? 0);
  if (amount === 0) return 'Gratis';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function getCategoryLabel(category?: string | null): string {
  switch (category) {
    case 'book':
      return 'Buku Fisik';
    case 'module':
      return 'Modul Cetak';
    case 'merchandise':
      return 'Merchandise';
    default:
      return 'Produk Fisik';
  }
}

function CheckButton({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        checked
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-background hover:border-foreground/40'
      }`}
    >
      {checked && <Check className="size-3.5 stroke-[2.5]" />}
    </button>
  );
}

export function CartDrawer() {
  const {
    items,
    storeItems,
    isOpen,
    setOpen,
    removeItem,
    toggleProgramSelected,
    setAllProgramsSelected,
    removeStoreItem,
    updateStoreItemQty,
    toggleStoreSelected,
    setAllStoreSelected,
  } = useCartStore();

  const selectedPrograms = items.filter(isItemSelected);
  const selectedStoreItems = storeItems.filter(isItemSelected);

  const allProgramsChecked = items.length > 0 && selectedPrograms.length === items.length;
  const allStoreChecked = storeItems.length > 0 && selectedStoreItems.length === storeItems.length;

  const programSubtotal = selectedPrograms.reduce((sum, item) => sum + Number(item.base_price || 0), 0);
  const storeSubtotalCash = selectedStoreItems.reduce(
    (sum, item) => sum + Number(item.price_cash || 0) * item.quantity,
    0
  );
  const storeSubtotalPoints = selectedStoreItems.reduce(
    (sum, item) => sum + Number(item.price_points || 0) * item.quantity,
    0
  );
  const selectedStoreQty = selectedStoreItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalStoreQty = storeItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalCount = items.length + totalStoreQty;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden border-border bg-card p-0 text-card-foreground sm:max-w-lg sm:rounded-2xl">
        {/* Pinned Header */}
        <div className="shrink-0 border-b border-border bg-card px-5 pb-3.5 pr-12 pt-5 sm:px-6">
          <DialogHeader className="space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <ShoppingCart className="size-5 text-primary" />
              Keranjang Belanja
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground sm:text-sm">
              {totalCount > 0
                ? `${items.length} program digital · ${totalStoreQty} produk fisik Store. Centang item yang siap di-checkout.`
                : 'Belum ada item di keranjang. Pilih Program atau Produk Fisik Store.'}
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Scrollable Body: Two Independent Sections (Program & Store) */}
        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
          {/* SECTION 1: PROGRAM DIGITAL */}
          <section className="space-y-3 rounded-2xl border border-border bg-background/50 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {items.length > 0 && (
                  <CheckButton
                    checked={allProgramsChecked}
                    label="Pilih semua program"
                    onClick={() => setAllProgramsSelected(!allProgramsChecked)}
                  />
                )}
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground">
                  <BookOpen className="size-3.5 text-indigo-600 dark:text-indigo-400" />
                  Program Digital
                </h3>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {selectedPrograms.length}/{items.length} dipilih
              </span>
            </div>

            {items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card/60 px-3.5 py-3 text-center text-xs text-muted-foreground">
                Belum ada program yang disimpan.
              </p>
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {items.map((item) => {
                  const checked = isItemSelected(item);
                  const hasDiscount =
                    item.original_price && Number(item.original_price) > Number(item.base_price);
                  const meta = [item.category_type, item.delivery_mode].filter(Boolean).join(' · ');
                  return (
                    <div
                      key={`prog-${item.id}`}
                      className={`flex items-start gap-2.5 p-3 transition-colors ${
                        checked ? '' : 'opacity-65'
                      }`}
                    >
                      <CheckButton
                        checked={checked}
                        label={`Pilih ${item.name}`}
                        onClick={() => toggleProgramSelected(item.id)}
                      />

                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/programs/${item.slug}`}
                          onClick={() => setOpen(false)}
                          className="line-clamp-2 text-sm font-semibold leading-snug text-foreground hover:underline"
                        >
                          {item.name}
                        </Link>
                        {meta && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{meta}</p>
                        )}
                        <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                          {hasDiscount && (
                            <span className="text-[11px] text-muted-foreground line-through">
                              {formatRupiah(item.original_price)}
                            </span>
                          )}
                          <span className="text-sm font-semibold text-foreground">
                            {formatRupiah(item.base_price)}
                          </span>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Hapus ${item.name} dari keranjang`}
                        onClick={() => removeItem(item.id)}
                        className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Program Subtotal + Independent Browse & Checkout Buttons */}
            {items.length > 0 && (
              <div className="flex items-baseline justify-between px-0.5 text-xs">
                <span className="text-muted-foreground">
                  Subtotal terpilih ({selectedPrograms.length})
                </span>
                <span className="text-sm font-bold tabular-nums text-foreground">
                  {formatRupiah(programSubtotal)}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="min-h-10 flex-1 justify-center text-xs"
                onClick={() => setOpen(false)}
              >
                <Link href="/programs">
                  <BookOpen className="mr-1.5 size-3.5" />
                  Telusuri Program Lainnya
                </Link>
              </Button>

              {selectedPrograms.length > 0 ? (
                <Button asChild size="sm" className="min-h-10 flex-1 justify-center text-xs">
                  <Link href="/checkout/program" onClick={() => setOpen(false)}>
                    Checkout Program ({selectedPrograms.length})
                    <ArrowRight className="ml-1.5 size-3.5" />
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled
                  className="min-h-10 flex-1 justify-center text-xs"
                >
                  Checkout Program
                </Button>
              )}
            </div>
          </section>

          {/* SECTION 2: PRODUK FISIK STORE */}
          <section className="space-y-3 rounded-2xl border border-border bg-background/50 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {storeItems.length > 0 && (
                  <CheckButton
                    checked={allStoreChecked}
                    label="Pilih semua produk store"
                    onClick={() => setAllStoreSelected(!allStoreChecked)}
                  />
                )}
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground">
                  <Package className="size-3.5 text-amber-600 dark:text-amber-400" />
                  Produk Store Fisik
                </h3>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {selectedStoreQty}/{totalStoreQty} dipilih
              </span>
            </div>

            {storeItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card/60 px-3.5 py-3 text-center text-xs text-muted-foreground">
                Belum ada produk fisik yang disimpan.
              </p>
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {storeItems.map((product) => {
                  const checked = isItemSelected(product);
                  return (
                    <div
                      key={`store-${product.id}`}
                      className={`flex items-start gap-2.5 p-3 transition-colors ${
                        checked ? '' : 'opacity-65'
                      }`}
                    >
                      <CheckButton
                        checked={checked}
                        label={`Pilih ${product.name}`}
                        onClick={() => toggleStoreSelected(product.id)}
                      />

                      <div className="flex min-w-0 flex-1 gap-2.5">
                        <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary text-muted-foreground">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="size-full object-cover"
                            />
                          ) : (
                            <Package className="size-4" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/store/${product.slug}`}
                            onClick={() => setOpen(false)}
                            className="line-clamp-1 text-sm font-semibold text-foreground hover:underline"
                          >
                            {product.name}
                          </Link>
                          <p className="text-[11px] text-muted-foreground">
                            {getCategoryLabel(product.category)} · Pengiriman fisik
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                            <span className="font-semibold text-foreground">
                              {formatRupiah(product.price_cash * product.quantity)}
                            </span>
                            {product.price_points > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-600 dark:text-amber-400">
                                <Coins className="size-3" />
                                {(product.price_points * product.quantity).toLocaleString('id-ID')} poin
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Hapus ${product.name} dari keranjang`}
                          onClick={() => removeStoreItem(product.id)}
                          className="size-7 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                        <div className="flex items-center rounded-lg border border-border bg-background">
                          <button
                            type="button"
                            aria-label="Kurangi jumlah"
                            onClick={() => updateStoreItemQty(product.id, product.quantity - 1)}
                            className="flex size-7 items-center justify-center rounded-l-lg hover:bg-muted"
                          >
                            <Minus className="size-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {product.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Tambah jumlah"
                            disabled={product.quantity >= product.stock}
                            onClick={() => updateStoreItemQty(product.id, product.quantity + 1)}
                            className="flex size-7 items-center justify-center rounded-r-lg hover:bg-muted disabled:opacity-40"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Store Subtotal + Independent Browse & Checkout Buttons */}
            {storeItems.length > 0 && (
              <div className="flex items-baseline justify-between px-0.5 text-xs">
                <span className="text-muted-foreground">
                  Subtotal terpilih ({selectedStoreQty})
                </span>
                <span className="text-right tabular-nums">
                  <span className="text-sm font-bold text-foreground">
                    {formatRupiah(storeSubtotalCash)}
                  </span>
                  {storeSubtotalPoints > 0 && (
                    <span className="ml-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                      / {storeSubtotalPoints.toLocaleString('id-ID')} poin
                    </span>
                  )}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="min-h-10 flex-1 justify-center text-xs"
                onClick={() => setOpen(false)}
              >
                <Link href="/store">
                  <Package className="mr-1.5 size-3.5" />
                  Pilih Produk di Store
                </Link>
              </Button>

              {selectedStoreItems.length > 0 ? (
                <Button asChild size="sm" className="min-h-10 flex-1 justify-center text-xs">
                  <Link href="/checkout/store" onClick={() => setOpen(false)}>
                    Checkout Store ({selectedStoreQty})
                    <ArrowRight className="ml-1.5 size-3.5" />
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled
                  className="min-h-10 flex-1 justify-center text-xs"
                >
                  Checkout Store
                </Button>
              )}
            </div>
          </section>

          <p className="text-center text-[11px] text-muted-foreground">
            Item yang tidak dicentang tetap aman tersimpan di keranjang untuk di-checkout kapan saja.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
