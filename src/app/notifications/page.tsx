'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  Layers,
  ListFilter,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type NotificationCategory = 'academic' | 'finance' | 'announcement';
type CategoryFilter = 'all' | NotificationCategory;
type ReadStatusFilter = 'all' | 'unread' | 'read';
type FloatingPanelKey = 'A' | 'B' | 'C' | null;

interface NotificationItem {
  id: string;
  type: NotificationCategory;
  title: string;
  message: string;
  time: string;
  read: boolean;
  link?: string;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: '1',
    type: 'academic',
    title: 'Sesi Belajar Dimulai Hari Ini',
    message:
      'Kelas bimbingan intensif Anda akan dimulai pukul 16:00 WIB. Pastikan link Zoom dan modul sudah diunduh.',
    time: '15 menit lalu',
    read: false,
    link: '/workspace?tab=schedule',
  },
  {
    id: '2',
    type: 'academic',
    title: 'Pengajuan Jadwal Menunggu Persetujuan Admin',
    message:
      'Usulan sesi Bedah Soal Peluang & Kombinatorika telah diterima. Saldo escrow ditahan sementara hingga disetujui Admin & Mentor.',
    time: '45 menit lalu',
    read: false,
    link: '/workspace?tab=schedule',
  },
  {
    id: '3',
    type: 'academic',
    title: 'TryOut CBT Baru Tersedia',
    message:
      'Paket simulasi ujian SKD CPNS 2026 telah dibuka. Kerjakan sekarang untuk mengumpulkan poin reward!',
    time: '2 jam lalu',
    read: false,
    link: '/exams',
  },
  {
    id: '4',
    type: 'finance',
    title: 'Escrow Booking Jadwal Dicatat',
    message:
      'Dana sebesar Rp130.000 ditahan sementara di dompet Anda untuk pengajuan sesi mentoring.',
    time: '4 jam lalu',
    read: true,
    link: '/wallet',
  },
  {
    id: '5',
    type: 'finance',
    title: 'Pembayaran Program Terverifikasi',
    message:
      'Order #ORD-2026-0042 telah berhasil diverifikasi oleh tim keuangan. Akses program telah aktif.',
    time: '1 hari lalu',
    read: true,
    link: '/orders',
  },
  {
    id: '6',
    type: 'announcement',
    title: 'Event Poin Ganda di Store',
    message:
      'Dapatkan 2x bonus poin untuk setiap pengerjaan latihan soal minggu ini. Tukarkan dengan buku modul gratis!',
    time: '2 hari lalu',
    read: true,
    link: '/store',
  },
];

const CATEGORY_META: Record<
  NotificationCategory,
  {
    label: string;
    description: string;
    icon: typeof BookOpen;
    iconBg: string;
    activeBorder: string;
  }
> = {
  academic: {
    label: 'Akademik & Jadwal',
    description: 'Sesi kelas, booking & tryout CBT',
    icon: BookOpen,
    iconBg: 'bg-primary/10 text-primary',
    activeBorder: 'border-primary/60 bg-primary/5',
  },
  finance: {
    label: 'Transaksi & Escrow',
    description: 'Order, pembayaran & hold saldo',
    icon: CreditCard,
    iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    activeBorder: 'border-emerald-500/60 bg-emerald-500/5',
  },
  announcement: {
    label: 'Promo & Pengumuman',
    description: 'Event poin & info platform terbaru',
    icon: Sparkles,
    iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    activeBorder: 'border-amber-500/60 bg-amber-500/5',
  },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [openPanel, setOpenPanel] = useState<FloatingPanelKey>(null);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [readStatus, setReadStatus] = useState<ReadStatusFilter>('all');

  const floatingDockRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Close open floating panel on outside pointer or Escape key (matching /programs & /orders)
  useEffect(() => {
    if (!openPanel) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (floatingDockRef.current && !floatingDockRef.current.contains(event.target as Node)) {
        setOpenPanel(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenPanel(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPanel]);

  useEffect(() => {
    if (openPanel === 'A') {
      const t = setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [openPanel]);

  const counts = useMemo(() => {
    return {
      all: notifications.length,
      academic: notifications.filter((n) => n.type === 'academic').length,
      finance: notifications.filter((n) => n.type === 'finance').length,
      announcement: notifications.filter((n) => n.type === 'announcement').length,
      unread: notifications.filter((n) => !n.read).length,
      read: notifications.filter((n) => n.read).length,
    };
  }, [notifications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((item) => {
      if (selectedCategory !== 'all' && item.type !== selectedCategory) return false;
      if (readStatus === 'unread' && item.read) return false;
      if (readStatus === 'read' && !item.read) return false;
      if (q) {
        const hay = `${item.title} ${item.message} ${CATEGORY_META[item.type].label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notifications, search, selectedCategory, readStatus]);

  const searchActive = search.trim().length > 0;
  const categoryActiveCount = selectedCategory !== 'all' ? 1 : 0;
  const statusActiveCount = readStatus !== 'all' ? 1 : 0;
  const hasAnyFilter = searchActive || categoryActiveCount > 0 || statusActiveCount > 0;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const toggleRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n)));
  };

  const resetAllFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setReadStatus('all');
  };

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 pb-28 sm:px-6 md:pb-20">
      {/* Editorial Header */}
      <header className="mb-8 border-b border-border/70 pb-6">
        <div className="mb-2 flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="size-8 rounded-lg md:hidden"
            aria-label="Kembali"
          >
            <Link href="/">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Pusat Informasi
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-semibold tracking-tight sm:text-4xl">
              <Bell className="size-7 text-primary" />
              Notifikasi
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {counts.unread > 0
                ? `${counts.unread} notifikasi belum dibaca dari total ${counts.all} pembaruan.`
                : `Semua ${counts.all} notifikasi telah dibaca.`}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {hasAnyFilter && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetAllFilters}
                className="h-9 gap-1.5 rounded-xl text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="size-3.5" />
                Reset Filter
              </Button>
            )}
            {counts.unread > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={markAllRead}
                className="h-9 gap-1.5 rounded-xl text-xs"
              >
                <CheckCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Tandai Semua Dibaca
              </Button>
            )}
          </div>
        </div>

        {/* Active filter readout strip (no bulky tab bars) */}
        {hasAnyFilter && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Filter aktif:</span>
            {searchActive && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1 font-medium text-primary hover:bg-primary/10"
              >
                “{search.trim()}”
                <X className="size-3" />
              </button>
            )}
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/5 px-2.5 py-1 font-medium text-indigo-700 hover:bg-indigo-500/10 dark:text-indigo-300"
              >
                {CATEGORY_META[selectedCategory].label}
                <X className="size-3" />
              </button>
            )}
            {readStatus !== 'all' && (
              <button
                type="button"
                onClick={() => setReadStatus('all')}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-1 font-medium text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
              >
                {readStatus === 'unread' ? 'Belum Dibaca' : 'Sudah Dibaca'}
                <X className="size-3" />
              </button>
            )}
          </div>
        )}
      </header>

      {/* Notification Feed */}
      <section aria-label="Daftar Notifikasi">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/40 px-6 py-16 text-center">
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Bell className="size-6" />
            </div>
            <p className="font-semibold text-foreground">Tidak Ada Notifikasi yang Cocok</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
              Coba ubah kata kunci pencarian atau filter kategori/status melalui panel navigasi di kiri bawah.
            </p>
            {hasAnyFilter && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetAllFilters}
                className="mt-4 h-9 rounded-xl text-xs"
              >
                Tampilkan Semua Notifikasi
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card">
            {filtered.map((item) => {
              const meta = CATEGORY_META[item.type];
              const Icon = item.title.toLowerCase().includes('jadwal') ? CalendarClock : meta.icon;

              return (
                <article
                  key={item.id}
                  className={`flex items-start gap-3.5 p-4 transition-colors sm:p-5 ${
                    !item.read
                      ? 'bg-primary/[0.035] hover:bg-primary/[0.06]'
                      : 'hover:bg-muted/30'
                  }`}
                >
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}
                  >
                    <Icon className="size-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-2">
                        {!item.read && (
                          <span
                            className="size-2 shrink-0 rounded-full bg-primary"
                            aria-label="Belum dibaca"
                          />
                        )}
                        <h2
                          className={`truncate text-sm ${
                            !item.read
                              ? 'font-semibold text-foreground'
                              : 'font-medium text-foreground/90'
                          }`}
                        >
                          {item.title}
                        </h2>
                      </div>
                      <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="size-3" />
                        {item.time}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                      {item.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                      {item.link && (
                        <Link
                          href={item.link}
                          onClick={() => {
                            if (!item.read) toggleRead(item.id);
                          }}
                          className="font-semibold text-primary hover:underline"
                        >
                          Buka Detail &rarr;
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleRead(item.id)}
                        className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <CheckCircle2 className="size-3.5" />
                        {item.read ? 'Tandai belum dibaca' : 'Tandai sudah dibaca'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Mobile backdrop only when floating panel is open */}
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

      {/* UNIFIED Bottom-Left Floating Dock & Panels (consistent with /programs & /orders) */}
      <div
        ref={floatingDockRef}
        aria-label="Panel pencarian dan filter notifikasi mengambang"
        className="fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6"
      >
        <AnimatePresence>
          {openPanel && (
            <motion.div
              key={openPanel}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-full left-0 mb-3 flex max-h-[68vh] w-[calc(100vw-24px)] max-w-[350px] flex-col overflow-hidden rounded-2xl border border-border bg-card/98 shadow-2xl backdrop-blur-md md:bottom-0 md:left-full md:mb-0 md:ml-3 md:max-h-[78vh] md:w-[340px]"
            >
              {/* Panel Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex size-7 items-center justify-center rounded-lg ${
                      openPanel === 'A'
                        ? 'bg-primary/10 text-primary'
                        : openPanel === 'B'
                          ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {openPanel === 'A' && <Search className="size-4" />}
                    {openPanel === 'B' && <Layers className="size-4" />}
                    {openPanel === 'C' && <ListFilter className="size-4" />}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold leading-tight text-foreground">
                      {openPanel === 'A'
                        ? 'Cari Notifikasi'
                        : openPanel === 'B'
                          ? 'Kategori Notifikasi'
                          : 'Status Baca'}
                    </h3>
                    <p className="text-[11px] leading-tight text-muted-foreground">
                      {openPanel === 'A'
                        ? 'Judul, isi pesan, atau kategori'
                        : openPanel === 'B'
                          ? 'Saring berdasarkan jenis informasi'
                          : 'Tampilkan belum/sudah dibaca'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  aria-label="Tutup panel"
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Panel Body */}
              <div className="overflow-y-auto p-4">
                {/* Panel A: Search */}
                {openPanel === 'A' && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      ref={searchInputRef}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setOpenPanel(null);
                      }}
                      placeholder="Cari jadwal, order, escrow, promo..."
                      className="h-10 rounded-xl bg-background pl-9 pr-9 text-sm"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        aria-label="Hapus kata kunci"
                        className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Panel B: Category */}
                {openPanel === 'B' && (
                  <div className="flex flex-col gap-2">
                    {[
                      {
                        id: 'all' as CategoryFilter,
                        label: 'Semua Notifikasi',
                        description: 'Seluruh pembaruan akun Anda',
                        count: counts.all,
                        icon: Bell,
                        iconBg: 'bg-primary/10 text-primary',
                        activeBorder: 'border-primary/60 bg-primary/5',
                      },
                      {
                        id: 'academic' as CategoryFilter,
                        ...CATEGORY_META.academic,
                        count: counts.academic,
                      },
                      {
                        id: 'finance' as CategoryFilter,
                        ...CATEGORY_META.finance,
                        count: counts.finance,
                      },
                      {
                        id: 'announcement' as CategoryFilter,
                        ...CATEGORY_META.announcement,
                        count: counts.announcement,
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const isActive = selectedCategory === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSelectedCategory(opt.id);
                            setOpenPanel(null);
                          }}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                            isActive
                              ? opt.activeBorder
                              : 'border-border bg-background hover:bg-muted/60'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${opt.iconBg}`}
                            >
                              <Icon className="size-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground">{opt.label}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {opt.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                              {opt.count}
                            </span>
                            <span
                              className={`flex size-5 items-center justify-center rounded-full border ${
                                isActive
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-transparent text-transparent'
                              }`}
                              aria-hidden="true"
                            >
                              <Check className="size-3" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Panel C: Read Status */}
                {openPanel === 'C' && (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-2">
                      {[
                        {
                          id: 'all' as ReadStatusFilter,
                          label: 'Semua Status',
                          count: counts.all,
                          dotClass: 'bg-zinc-400',
                        },
                        {
                          id: 'unread' as ReadStatusFilter,
                          label: 'Belum Dibaca',
                          count: counts.unread,
                          dotClass: 'bg-primary',
                        },
                        {
                          id: 'read' as ReadStatusFilter,
                          label: 'Sudah Dibaca',
                          count: counts.read,
                          dotClass: 'bg-emerald-500',
                        },
                      ].map((opt) => {
                        const isActive = readStatus === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setReadStatus(opt.id);
                              setOpenPanel(null);
                            }}
                            className={`flex h-10 items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs font-medium transition-colors ${
                              isActive
                                ? 'border-amber-500/60 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                                : 'border-border bg-background text-foreground hover:bg-muted'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <span className={`size-2 rounded-full ${opt.dotClass}`} />
                              {opt.label}
                            </span>
                            <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                              {opt.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {counts.unread > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          markAllRead();
                          setOpenPanel(null);
                        }}
                        className="w-full gap-1.5 rounded-xl text-xs"
                      >
                        <CheckCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        Tandai Semua Dibaca
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Unified Panel Footer */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-2.5">
                <span className="text-xs text-muted-foreground tabular-nums">
                  <strong className="font-semibold text-foreground">{filtered.length}</strong>{' '}
                  notifikasi cocok
                </span>
                <div className="flex items-center gap-1.5">
                  {((openPanel === 'A' && searchActive) ||
                    (openPanel === 'B' && categoryActiveCount > 0) ||
                    (openPanel === 'C' && statusActiveCount > 0)) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (openPanel === 'A') setSearch('');
                        else if (openPanel === 'B') setSelectedCategory('all');
                        else setReadStatus('all');
                      }}
                      className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Reset
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpenPanel(null)}
                    className="h-8 rounded-lg px-3 text-xs"
                  >
                    {openPanel === 'A' ? 'Lihat hasil' : 'Terapkan'}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tidy Unified Vertical Trigger Dock (A: Cari, B: Kategori, C: Status) */}
        <div className="flex flex-col items-stretch gap-1 rounded-2xl border border-border/90 bg-card/95 p-1.5 shadow-lg backdrop-blur-md">
          {/* Panel A: Search */}
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'A' ? null : 'A'))}
            aria-expanded={openPanel === 'A'}
            aria-label="Cari notifikasi"
            title="Cari notifikasi"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'A' || searchActive
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground hover:bg-muted'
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
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Cari
            </span>
            {searchActive && openPanel !== 'A' && (
              <span
                className="absolute right-1.5 top-1.5 size-2 rounded-full bg-emerald-400 ring-2 ring-primary"
                aria-label="Pencarian aktif"
              />
            )}
          </button>

          <div className="mx-2 h-px bg-border/70" aria-hidden="true" />

          {/* Panel B: Category */}
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'B' ? null : 'B'))}
            aria-expanded={openPanel === 'B'}
            aria-label="Filter kategori notifikasi"
            title="Kategori Notifikasi"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'B' || categoryActiveCount > 0
                ? 'bg-indigo-600 text-white shadow-sm dark:bg-indigo-500'
                : 'text-foreground hover:bg-muted'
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
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Kategori
            </span>
            {categoryActiveCount > 0 && openPanel !== 'B' && (
              <span
                className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-indigo-700 tabular-nums shadow-sm"
                aria-label="Filter kategori aktif"
              >
                {categoryActiveCount}
              </span>
            )}
          </button>

          <div className="mx-2 h-px bg-border/70" aria-hidden="true" />

          {/* Panel C: Read Status */}
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === 'C' ? null : 'C'))}
            aria-expanded={openPanel === 'C'}
            aria-label="Filter status baca notifikasi"
            title="Status Baca"
            className={`group relative flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              openPanel === 'C' || statusActiveCount > 0
                ? 'bg-amber-600 text-white shadow-sm dark:bg-amber-500 dark:text-zinc-950'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {openPanel === 'C' ? (
              <X className="size-4 shrink-0" />
            ) : (
              <ListFilter className="size-4 shrink-0" />
            )}
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                openPanel === 'C'
                  ? 'ml-2 max-w-[72px] opacity-100'
                  : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[72px] md:group-hover:opacity-100'
              }`}
            >
              Status
            </span>
            {statusActiveCount > 0 && openPanel !== 'C' && (
              <span
                className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-amber-800 tabular-nums shadow-sm dark:bg-zinc-950 dark:text-amber-400"
                aria-label="Filter status aktif"
              >
                {statusActiveCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
