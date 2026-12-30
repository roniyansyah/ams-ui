'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Coins,
  Layers,
  Package,
  RotateCcw,
  Search,
  Shirt,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import StoreProductCard, {
  getStoreCategoryMeta,
  type StoreProductItem,
} from '@/components/store/StoreProductCard';
import { StoreProductCardSkeleton } from '@/components/store/StoreProductCardSkeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ViewToggle, type ViewMode } from '@/components/ui/view-toggle';
import { apiClient } from '@/lib/api';

const PAGE_SIZE_OPTIONS = [6, 10, 12, 20, 50] as const;

const STORE_CATEGORIES = [
  { id: 'book', label: 'Buku Fisik', icon: BookOpen },
  { id: 'module', label: 'Modul Cetak', icon: Layers },
  { id: 'merchandise', label: 'Merchandise', icon: Shirt },
] as const;

type PointSortOption = 'default' | 'points_asc' | 'points_desc';

const POINT_SORT_OPTIONS: { id: PointSortOption; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'points_asc', label: 'Poin Terendah' },
  { id: 'points_desc', label: 'Poin Tertinggi' },
];

const POINT_RANGE_PRESETS = [
  { id: 'low', label: '≤ 400 Poin', min: '', max: '400' },
  { id: 'mid', label: '401–550 Poin', min: '401', max: '550' },
  { id: 'high', label: '> 550 Poin', min: '551', max: '' },
] as const;

type FloatingPanelKey = 'A' | 'B' | null;

export default function StorePage() {
  const [products, setProducts] = useState<StoreProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<PointSortOption>('default');
  const [minPointsInput, setMinPointsInput] = useState('');
  const [maxPointsInput, setMaxPointsInput] = useState('');

  const [view, setView] = useState<ViewMode>('grid');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(10);

  // Bottom-left floating side panels: A = Cari Produk, B = Kategori & Poin
  const [openPanel, setOpenPanel] = useState<FloatingPanelKey>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const floatingDockRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Fetch all active products once for snappy local filtering, sorting & pagination
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient.store
      .products()
      .then((res) => {
        if (!active) return;
        const items = res.data?.data || res.data || [];
        setProducts(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (!active) return;
        setProducts([]);
        setError('Produk Store belum dapat dimuat saat ini.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-focus search input when Panel A opens
  useEffect(() => {
    if (openPanel === 'A') {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 80);
      return () => window.clearTimeout(id);
    }
  }, [openPanel]);

  // Close open floating panel on outside pointer or Escape key
  useEffect(() => {
    if (!openPanel) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (floatingDockRef.current && !floatingDockRef.current.contains(event.target as Node)) {
        setOpenPanel(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenPanel(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPanel]);

  const parsedMinPoints = minPointsInput.trim() === '' ? null : Number(minPointsInput);
  const parsedMaxPoints = maxPointsInput.trim() === '' ? null : Number(maxPointsInput);
  const validMinPoints =
    parsedMinPoints !== null && Number.isFinite(parsedMinPoints) && parsedMinPoints >= 0
      ? parsedMinPoints
      : null;
  const validMaxPoints =
    parsedMaxPoints !== null && Number.isFinite(parsedMaxPoints) && parsedMaxPoints >= 0
      ? parsedMaxPoints
      : null;

  const hasPointRange = validMinPoints !== null || validMaxPoints !== null;
  const normalizedSearch = search.trim().toLocaleLowerCase('id-ID');

  const filteredAndSorted = useMemo(() => {
    const filtered = products.filter((product) => {
      const catLabel = getStoreCategoryMeta(product.category).label;
      const matchesSearch =
        !normalizedSearch ||
        [product.name, product.description ?? '', product.category ?? '', catLabel].some((value) =>
          value.toLocaleLowerCase('id-ID').includes(normalizedSearch)
        );

      const matchesCategory =
        !selectedCategory ||
        String(product.category ?? '').toLowerCase() === selectedCategory.toLowerCase();

      const pts = Number(product.price_points ?? 0);
      const matchesMin = validMinPoints === null || pts >= validMinPoints;
      const matchesMax = validMaxPoints === null || pts <= validMaxPoints;

      return matchesSearch && matchesCategory && matchesMin && matchesMax;
    });

    if (sortBy === 'points_asc') {
      return [...filtered].sort((a, b) => Number(a.price_points ?? 0) - Number(b.price_points ?? 0));
    }
    if (sortBy === 'points_desc') {
      return [...filtered].sort((a, b) => Number(b.price_points ?? 0) - Number(a.price_points ?? 0));
    }
    return filtered;
  }, [products, normalizedSearch, selectedCategory, validMinPoints, validMaxPoints, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, filteredAndSorted.length);
  const paginated = filteredAndSorted.slice(startIndex, endIndex);

  useEffect(() => {
    setPage(1);
  }, [search, selectedCategory, sortBy, minPointsInput, maxPointsInput, perPage]);

  const searchActive = Boolean(search.trim());
  const filterActiveCount =
    (selectedCategory ? 1 : 0) + (sortBy !== 'default' ? 1 : 0) + (hasPointRange ? 1 : 0);
  const hasAnyFilter = searchActive || filterActiveCount > 0;

  const resetPointFilters = () => {
    setSortBy('default');
    setMinPointsInput('');
    setMaxPointsInput('');
  };

  const resetAllFilters = () => {
    setSearch('');
    setSelectedCategory(null);
    resetPointFilters();
    setOpenPanel(null);
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    setPage(clamped);
    if (resultsRef.current) {
      const top = resultsRef.current.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const visiblePageNumbers = useMemo(() => {
    const pages: number[] = [];
    const windowStart = Math.max(1, safePage - 2);
    const windowEnd = Math.min(totalPages, windowStart + 4);
    for (let p = windowStart; p <= windowEnd; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [safePage, totalPages]);

  const activeCategoryLabel = selectedCategory
    ? STORE_CATEGORIES.find((c) => c.id === selectedCategory)?.label ?? selectedCategory
    : null;

  const activeSortLabel =
    sortBy === 'points_asc'
      ? 'Poin Terendah'
      : sortBy === 'points_desc'
        ? 'Poin Tertinggi'
        : null;

  const activePointRangeLabel = useMemo(() => {
    if (validMinPoints !== null && validMaxPoints !== null) {
      return `${validMinPoints.toLocaleString('id-ID')}–${validMaxPoints.toLocaleString('id-ID')} Poin`;
    }
    if (validMinPoints !== null) {
      return `≥ ${validMinPoints.toLocaleString('id-ID')} Poin`;
    }
    if (validMaxPoints !== null) {
      return `≤ ${validMaxPoints.toLocaleString('id-ID')} Poin`;
    }
    return null;
  }, [validMinPoints, validMaxPoints]);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-gradient-to-b from-chart-4/12 via-background to-chart-2/10">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[420px] bg-gradient-to-br from-chart-4/10 via-primary/8 to-transparent"
        aria-hidden="true"
      />
      <main className="mx-auto w-full max-w-7xl px-4 pb-44 pt-6 sm:px-6 md:pb-24 md:pt-8 lg:px-8">
        {/* Clean Photo-Ready Header Card with Dynamic Color Palette accents */}
        <header className="relative overflow-hidden rounded-3xl border border-chart-4/30 bg-gradient-to-br from-chart-4/10 via-card to-chart-2/10 p-6 shadow-sm sm:p-9 md:p-10">
          <div className="h-1.5 w-full bg-gradient-to-r from-chart-4 via-primary to-chart-2 absolute inset-x-0 top-0" aria-hidden="true" />
          <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-chart-4/35 bg-chart-4/15 px-2.5 py-1 text-xs font-bold tracking-wide text-chart-4">
                <Sparkles className="size-3.5" />
                Katalog Store Arkanin
              </span>
              <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                Produk Fisik &amp; Reward
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Jelajahi buku fisik, modul cetak, dan merchandise resmi Arkanin. Tukar dengan poin belajar Anda atau lanjutkan pembayaran tunai langsung saat checkout.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5 tabular-nums">
              <div className="rounded-2xl border border-chart-4/30 bg-chart-4/12 px-4 py-2.5">
                <p className="text-[11px] font-semibold text-chart-4">Total Produk</p>
                <p className="text-xl font-bold text-foreground">{products.length}</p>
              </div>
              <div className="rounded-2xl border border-chart-2/30 bg-chart-2/12 px-4 py-2.5">
                <p className="text-[11px] font-semibold text-chart-2">Cocok Filter</p>
                <p className="text-xl font-bold text-foreground">{filteredAndSorted.length}</p>
              </div>
            </div>
          </div>
        </header>

      {/* Quick 1-Tap Category Filter Strip */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => setSelectedCategory(null)}
          className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
            selectedCategory === null
              ? 'border-primary bg-primary text-primary-foreground shadow-sm'
              : 'border-border bg-card text-foreground hover:bg-muted'
          }`}
        >
          Semua Produk
        </button>
        {STORE_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const active = selectedCategory === cat.id;
          const meta = getStoreCategoryMeta(cat.id);
          return (
            <button
              key={`quick-store-${cat.id}`}
              type="button"
              onClick={() =>
                setSelectedCategory((prev) => (prev === cat.id ? null : cat.id))
              }
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active ? `${meta.button} shadow-sm` : `${meta.badge} hover:opacity-85`
              }`}
            >
              <Icon className="size-3.5" />
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Catalog Toolbar + Active Filter Summary Chips + ViewToggle */}
      <div
        ref={resultsRef}
        className="mb-5 mt-5 flex flex-col gap-3 border-b border-border/70 pb-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <p className="text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">{filteredAndSorted.length}</span> produk tersedia
          </p>

          {searchActive && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Search className="size-3 text-muted-foreground" />
              <span className="max-w-[160px] truncate">{search.trim()}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {activeCategoryLabel && (
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-chart-2/35 bg-chart-2/10 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-chart-2/15"
            >
              <span className="size-1.5 rounded-[1px] bg-chart-2" aria-hidden="true" />
              <span>{activeCategoryLabel}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {activeSortLabel && (
            <button
              type="button"
              onClick={() => setSortBy('default')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-chart-4/35 bg-chart-4/10 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-chart-4/15"
            >
              <ArrowUpDown className="size-3 text-chart-4" />
              <span>{activeSortLabel}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {activePointRangeLabel && (
            <button
              type="button"
              onClick={() => {
                setMinPointsInput('');
                setMaxPointsInput('');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-chart-4/35 bg-chart-4/10 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-chart-4/15"
            >
              <Coins className="size-3 text-chart-4" />
              <span>{activePointRangeLabel}</span>
              <X className="size-3 opacity-70" />
            </button>
          )}

          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              <RotateCcw className="size-3" />
              Reset
            </button>
          )}
        </div>

        <div className="shrink-0 self-end sm:self-auto">
          <ViewToggle view={view} onViewChange={setView} />
        </div>
      </div>

      {/* Error Notice */}
      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Product Grid / List */}
      {loading && products.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <StoreProductCardSkeleton key={item} />
          ))}
        </div>
      ) : paginated.length > 0 ? (
        <div
          className={
            view === 'grid'
              ? 'grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4'
              : 'grid gap-2.5 sm:gap-3'
          }
        >
          {paginated.map((product, index) => (
            <StoreProductCard
              key={product.id}
              product={product}
              index={index}
              layout={view}
            />
          ))}
        </div>
      ) : (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-border bg-card/50 p-6 text-center">
          <div>
            <Package className="mx-auto mb-3 size-8 text-muted-foreground" />
            <h2 className="text-base font-semibold text-foreground">
              Produk tidak ditemukan
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Buka panel kiri bawah untuk mengubah pencarian, kategori, urutan, atau rentang poin.
            </p>
            {hasAnyFilter && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetAllFilters}
                className="mt-4 min-h-10"
              >
                <RotateCcw className="mr-2 size-4" />
                Reset semua filter
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Pagination */}
      {filteredAndSorted.length > 0 && (
        <nav
          aria-label="Navigasi halaman katalog store"
          className="mt-8 flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between md:pl-16"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
            <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
              Menampilkan <span className="font-medium text-foreground">{startIndex + 1}</span>–
              <span className="font-medium text-foreground">{endIndex}</span> dari{' '}
              <span className="font-medium text-foreground">{filteredAndSorted.length}</span> produk
            </p>

            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-xs text-muted-foreground">Per halaman:</span>
              <Select
                value={String(perPage)}
                onValueChange={(value) => setPerPage(Number(value))}
              >
                <SelectTrigger
                  aria-label="Jumlah produk per halaman"
                  className="h-9 w-[76px] bg-card text-xs tabular-nums"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover text-popover-foreground">
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <SelectItem key={size} value={String(size)} className="text-xs tabular-nums">
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage <= 1 || loading}
              onClick={() => handlePageChange(safePage - 1)}
              className="min-h-11 gap-1 px-3.5 text-xs sm:min-h-9"
            >
              <ChevronLeft className="size-4" />
              Prev
            </Button>

            <span className="px-2 text-xs font-medium text-muted-foreground tabular-nums sm:hidden">
              Hal {safePage} / {totalPages}
            </span>

            <div className="hidden items-center gap-1 sm:flex">
              {visiblePageNumbers.map((pageNum) => {
                const isActive = pageNum === safePage;
                return (
                  <Button
                    key={pageNum}
                    type="button"
                    variant={isActive ? 'default' : 'outline'}
                    size="icon"
                    disabled={loading}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handlePageChange(pageNum)}
                    className="size-9 text-xs tabular-nums"
                  >
                    {pageNum}
                  </Button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages || loading}
              onClick={() => handlePageChange(safePage + 1)}
              className="min-h-11 gap-1 px-3.5 text-xs sm:min-h-9"
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </nav>
      )}

      {/* Mobile backdrop only when a panel is open */}
      <AnimatePresence>
        {openPanel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] md:hidden"
            aria-hidden="true"
            onClick={() => setOpenPanel(null)}
          />
        )}
      </AnimatePresence>

      {/* Bottom-Left Floating Side Panels A (Search) & B (Kategori & Poin) */}
      <div
        ref={floatingDockRef}
        aria-label="Panel pencarian dan filter store mengambang"
        className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 z-40 md:bottom-6 md:left-6"
      >
        <AnimatePresence>
          {openPanel && (
            <motion.div
              key={openPanel}
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="absolute bottom-full left-0 mb-2.5 max-h-[60vh] w-[calc(100vw-24px)] overflow-y-auto rounded-2xl border border-border bg-card/98 p-4 shadow-xl backdrop-blur-md md:bottom-0 md:left-full md:mb-0 md:ml-3 md:max-h-[74vh] md:w-[356px]"
            >
              {/* Panel Header */}
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <div className="flex items-center gap-2">
                  {openPanel === 'A' ? (
                    <Search className="size-4 text-primary" />
                  ) : (
                    <Layers className="size-4 text-chart-2" />
                  )}
                  <span className="text-sm font-semibold text-foreground">
                    {openPanel === 'A' ? 'Cari Produk Store' : 'Kategori & Filter Poin'}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {((openPanel === 'A' && searchActive) ||
                    (openPanel === 'B' && filterActiveCount > 0)) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (openPanel === 'A') setSearch('');
                        else {
                          setSelectedCategory(null);
                          resetPointFilters();
                        }
                      }}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpenPanel(null)}
                    aria-label="Tutup panel"
                    className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </div>

              {/* Panel Body */}
              {openPanel === 'A' ? (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      ref={searchInputRef}
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') setOpenPanel(null);
                      }}
                      placeholder="Cari buku, modul, merchandise..."
                      className="min-h-11 bg-background pl-9 pr-9 text-sm"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        aria-label="Hapus kata kunci"
                        className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="tabular-nums">{filteredAndSorted.length} produk cocok</span>
                    <button
                      type="button"
                      onClick={() => setOpenPanel(null)}
                      className="font-medium text-foreground underline underline-offset-2"
                    >
                      Lihat hasil
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Category */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Kategori Produk
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {STORE_CATEGORIES.map((cat) => {
                        const Icon = cat.icon;
                        const isActive = selectedCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() =>
                              setSelectedCategory((prev) => (prev === cat.id ? null : cat.id))
                            }
                            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                              isActive
                                ? 'border-chart-2 bg-chart-2 text-primary-foreground'
                                : 'border-border bg-background text-foreground hover:bg-muted'
                            }`}
                          >
                            <Icon className="size-3.5" />
                            <span>{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sort by Points */}
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <ArrowUpDown className="size-3" />
                      Urutkan Berdasarkan Poin
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {POINT_SORT_OPTIONS.map((opt) => {
                        const isActive = sortBy === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSortBy(opt.id)}
                            className={`inline-flex min-h-9 items-center rounded-lg border px-3 text-xs font-medium transition-colors ${
                              isActive
                                ? 'border-chart-4 bg-chart-4 text-primary-foreground'
                                : 'border-border bg-background text-foreground hover:bg-muted'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Point Range Presets + Custom Min/Max */}
                  <div className="space-y-2.5 border-t border-border pt-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Coins className="size-3" />
                      Rentang Poin
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {POINT_RANGE_PRESETS.map((preset) => {
                        const isActive =
                          minPointsInput === preset.min && maxPointsInput === preset.max;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              if (isActive) {
                                setMinPointsInput('');
                                setMaxPointsInput('');
                              } else {
                                setMinPointsInput(preset.min);
                                setMaxPointsInput(preset.max);
                              }
                            }}
                            className={`inline-flex min-h-8 items-center rounded-lg border px-2.5 text-xs font-medium tabular-nums transition-colors ${
                              isActive
                                ? 'border-chart-4 bg-chart-4 text-primary-foreground'
                                : 'border-border bg-background text-foreground hover:bg-muted'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <div className="space-y-1">
                        <label
                          htmlFor="store-min-points"
                          className="text-[11px] text-muted-foreground"
                        >
                          Poin Min
                        </label>
                        <Input
                          id="store-min-points"
                          type="number"
                          min={0}
                          inputMode="numeric"
                          placeholder="0"
                          value={minPointsInput}
                          onChange={(e) => setMinPointsInput(e.target.value)}
                          className="h-9 bg-background text-xs tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="store-max-points"
                          className="text-[11px] text-muted-foreground"
                        >
                          Poin Maks
                        </label>
                        <Input
                          id="store-max-points"
                          type="number"
                          min={0}
                          inputMode="numeric"
                          placeholder="Tanpa batas"
                          value={maxPointsInput}
                          onChange={(e) => setMaxPointsInput(e.target.value)}
                          className="h-9 bg-background text-xs tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Vertical Icon Trigger Stack */}
        <div className="flex flex-col items-start gap-2">
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'A' ? null : 'A'))}
            aria-expanded={openPanel === 'A'}
            aria-label="Cari produk store"
            title="Cari produk"
            className={`group relative flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-xs font-medium shadow-md backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'A' || searchActive
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card/95 text-foreground hover:bg-card'
            }`}
          >
            {openPanel === 'A' ? (
              <X className="size-4 shrink-0" />
            ) : (
              <Search className="size-4 shrink-0" />
            )}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'A'
                  ? 'ml-2 max-w-[90px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[90px] md:group-hover:opacity-100'
              }`}
            >
              Cari
            </span>
            {searchActive && (
              <span
                className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-card bg-chart-3"
                aria-label="Pencarian aktif"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'B' ? null : 'B'))}
            aria-expanded={openPanel === 'B'}
            aria-label="Filter kategori, urutan, dan rentang poin"
            title="Kategori & Filter Poin"
            className={`group relative flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-xs font-medium shadow-md backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'B' || filterActiveCount > 0
                ? 'border-chart-2 bg-chart-2 text-primary-foreground'
                : 'border-border bg-card/95 text-foreground hover:bg-card'
            }`}
          >
            {openPanel === 'B' ? (
              <X className="size-4 shrink-0" />
            ) : (
              <Layers className="size-4 shrink-0" />
            )}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'B'
                  ? 'ml-2 max-w-[110px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[110px] md:group-hover:opacity-100'
              }`}
            >
              Kategori &amp; Poin
            </span>
            {filterActiveCount > 0 && (
              <span
                className="absolute -right-1 -top-1 inline-flex size-[18px] items-center justify-center rounded-full border-2 border-card bg-foreground text-[10px] font-bold text-background tabular-nums"
                aria-label={`${filterActiveCount} filter aktif`}
              >
                {filterActiveCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </main>
    </div>
  );
}
