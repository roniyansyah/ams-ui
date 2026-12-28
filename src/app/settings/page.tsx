'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Coins,
  FileText,
  HelpCircle,
  ListTree,
  Loader2,
  Monitor,
  Moon,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import HelpCenter from '@/components/profile/HelpCenter';
import PasswordForm from '@/components/profile/PasswordForm';
import { MentorWithdrawalChannelSection } from '@/components/profile/MentorWithdrawalChannelSection';

interface SectionItem {
  id: string;
  label: string;
  description: string;
  icon: typeof Settings;
}

interface NotificationPrefs {
  schedule_reminder: boolean;
  booking_updates: boolean;
  promo_announcement: boolean;
}

const PREFS_STORAGE_KEY = 'arkanin_user_notification_prefs';

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  schedule_reminder: true,
  booking_updates: true,
  promo_announcement: true,
};

const RELATED_GROUPS = [
  {
    id: 'account',
    title: 'Akun & Identitas',
    subtitle: 'Data diri & informasi profil',
    surfaceClass: 'from-primary/[0.08] via-primary/[0.03] to-card border-primary/20',
    accentClass: 'bg-primary/12 text-primary',
    links: [
      {
        href: '/profile',
        label: 'Profil Utama',
        desc: 'Foto, nama & kontak OTP',
        icon: User,
      },
      {
        href: '/profile#profile-identity',
        label: 'Data Tambahan',
        desc: 'TTL, wali, sekolah & alamat',
        icon: FileText,
      },
    ],
  },
  {
    id: 'finance',
    title: 'Keamanan Keuangan',
    subtitle: 'PIN dompet & saldo terpadu',
    surfaceClass:
      'from-emerald-500/[0.08] via-emerald-500/[0.03] to-card border-emerald-500/20',
    accentClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
    links: [
      {
        href: '/wallet',
        label: 'PIN & Dompet Saldo',
        desc: 'Atur PIN 6-digit & escrow',
        icon: Wallet,
      },
      {
        href: '/saldo-dan-points',
        label: 'Saldo & Poin',
        desc: 'Riwayat & penukaran poin',
        icon: Coins,
      },
    ],
  },
  {
    id: 'info',
    title: 'Informasi & Transaksi',
    subtitle: 'Pembaruan sistem & order',
    surfaceClass: 'from-amber-500/[0.09] via-amber-500/[0.03] to-card border-amber-500/20',
    accentClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    links: [
      {
        href: '/notifications',
        label: 'Notifikasi',
        desc: 'Semua info & pengumuman',
        icon: Bell,
      },
      {
        href: '/orders',
        label: 'Riwayat Order',
        desc: 'Order Program & Store',
        icon: ShoppingBag,
      },
    ],
  },
];

function SettingsContent() {
  const searchParams = useSearchParams();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIF_PREFS);
  const [dockOpen, setDockOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState('settings-password');
  const dockRef = useRef<HTMLDivElement | null>(null);

  const sections = useMemo<SectionItem[]>(
    () => [
      {
        id: 'settings-password',
        label: 'Keamanan & Kata Sandi',
        description: 'Ubah sandi login akun',
        icon: ShieldCheck,
      },
      {
        id: 'settings-preferences',
        label: 'Preferensi Aplikasi',
        description: 'Tema tampilan & notifikasi',
        icon: SlidersHorizontal,
      },
      {
        id: 'settings-help',
        label: 'Pusat Bantuan',
        description: 'FAQ & hubungi tim support',
        icon: HelpCircle,
      },
      {
        id: 'settings-shortcuts',
        label: 'Halaman Terkait',
        description: 'Pintasan profil, PIN & info',
        icon: Settings,
      },
    ],
    []
  );

  // Hydrate theme mount flag & notification preferences from localStorage
  useEffect(() => {
    setMounted(true);
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
        setNotifPrefs({
          schedule_reminder: parsed.schedule_reminder ?? true,
          booking_updates: parsed.booking_updates ?? true,
          promo_announcement: parsed.promo_announcement ?? true,
        });
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const togglePref = (key: keyof NotificationPrefs) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  // Honor deep-link query params (?tab=help | ?tab=password | ?tab=preferences)
  useEffect(() => {
    const tab = searchParams.get('tab');
    const targetId =
      tab === 'help'
        ? 'settings-help'
        : tab === 'preferences'
          ? 'settings-preferences'
          : tab === 'password'
            ? 'settings-password'
            : null;
    if (!targetId) return;
    const t = setTimeout(() => {
      setActiveSectionId(targetId);
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => clearTimeout(t);
  }, [searchParams]);

  // Close floating dock on outside click or Escape key
  useEffect(() => {
    if (!dockOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setDockOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDockOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dockOpen]);

  // Scroll-spy to highlight current section
  useEffect(() => {
    const handleScroll = () => {
      const probeY = 180;
      let current = sections[0]?.id ?? 'settings-password';
      for (const sec of sections) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= probeY) {
          current = sec.id;
        }
      }
      setActiveSectionId(current);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [sections]);

  const jumpToSection = useCallback((id: string) => {
    setActiveSectionId(id);
    setDockOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const activeIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSectionId)
  );

  const themeOptions = [
    { id: 'light', label: 'Terang', icon: Sun },
    { id: 'dark', label: 'Gelap', icon: Moon },
    { id: 'system', label: 'Sistem', icon: Monitor },
  ] as const;

  const prefItems: Array<{
    key: keyof NotificationPrefs;
    title: string;
    description: string;
  }> = [
    {
      key: 'schedule_reminder',
      title: 'Pengingat Jadwal Sesi',
      description: 'Tampilkan pengingat sebelum sesi belajar atau mengajar dimulai.',
    },
    {
      key: 'booking_updates',
      title: 'Pembaruan Status Booking & Escrow',
      description: 'Info saat Admin atau Mentor meninjau pengajuan jadwal Anda.',
    },
    {
      key: 'promo_announcement',
      title: 'Promo & Event Poin',
      description: 'Pengumuman event bonus poin, tryout terbuka, dan promo store.',
    },
  ];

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
            Keamanan &amp; Preferensi
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              <Settings className="size-7 text-primary" />
              Pengaturan Akun
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Kelola kata sandi, tampilan tema, preferensi notifikasi, dan pusat bantuan. Data identitas diri ada di halaman Profil.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-9 gap-1.5 self-start rounded-xl text-xs sm:self-auto"
          >
            <Link href="/profile">
              <User className="size-3.5 text-primary" />
              Buka Profil Lengkap
            </Link>
          </Button>
        </div>
      </header>

      {/* Stacked Page Sections */}
      <div className="space-y-10">
        {/* Section 1: Password & Security */}
        <section id="settings-password" className="scroll-mt-24 space-y-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Keamanan &amp; Kata Sandi
            </h2>
            <p className="text-xs text-muted-foreground">
              Perbarui kata sandi secara berkala untuk menjaga keamanan akses akun Anda.
            </p>
          </div>
          <PasswordForm />
        </section>

        {/* Section 2: Appearance & Notification Preferences */}
        <section
          id="settings-preferences"
          className="scroll-mt-24 border-t border-border/70 pt-8 space-y-4"
        >
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Preferensi Aplikasi
            </h2>
            <p className="text-xs text-muted-foreground">
              Atur tema tampilan aplikasi dan jenis pemberitahuan yang ingin Anda terima.
            </p>
          </div>

          <div className="space-y-5 rounded-2xl border border-border bg-card p-5">
            {/* Theme Selector */}
            <div className="space-y-2.5">
              <div>
                <p className="text-sm font-semibold text-foreground">Tema Tampilan</p>
                <p className="text-xs text-muted-foreground">
                  Pilih mode terang, gelap, atau mengikuti pengaturan perangkat Anda.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:max-w-sm">
                {themeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const isActive = mounted && theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      aria-pressed={isActive}
                      className={`flex h-10 items-center justify-center gap-2 rounded-xl border text-xs font-medium transition-colors ${
                        isActive
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                          : 'border-border bg-background text-foreground hover:bg-muted'
                      }`}
                    >
                      <Icon className="size-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-px bg-border/70" />

            {/* Notification Preference Toggles */}
            <div className="space-y-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Preferensi Notifikasi</p>
                <p className="text-xs text-muted-foreground">
                  Tersimpan pada perangkat ini dan siap disinkronkan ke server saat API backend terhubung.
                </p>
              </div>

              <div className="divide-y divide-border/60 rounded-xl border border-border/70 bg-background/60">
                {prefItems.map((item) => {
                  const enabled = notifPrefs[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">{item.title}</p>
                        <p className="text-[11px] text-muted-foreground">{item.description}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={item.title}
                        onClick={() => togglePref(item.key)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          enabled
                            ? 'border-primary bg-primary'
                            : 'border-border bg-muted'
                        }`}
                      >
                        <span
                          className={`inline-block size-4 rounded-full bg-white shadow-sm transition-transform ${
                            enabled ? 'translate-x-5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Mentor Withdrawal Channel (rendered only for mentor accounts) */}
        <MentorWithdrawalChannelSection />

        {/* Section 3: Help Center */}
        <section
          id="settings-help"
          className="scroll-mt-24 border-t border-border/70 pt-8 space-y-4"
        >
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Pusat Bantuan
            </h2>
            <p className="text-xs text-muted-foreground">
              Panduan cepat, pertanyaan umum, dan saluran dukungan Arkanin.
            </p>
          </div>
          <HelpCenter />
        </section>

        {/* Section 4: Subtle Gradient-Grouped Shortcuts to Related Pages */}
        <section
          id="settings-shortcuts"
          className="scroll-mt-24 border-t border-border/70 pt-8 space-y-5"
        >
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Pengaturan &amp; Halaman Terkait
            </h2>
            <p className="text-xs text-muted-foreground">
              Pintasan terkelompok menuju identitas diri, keamanan finansial, dan informasi transaksi.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {RELATED_GROUPS.map((group) => (
              <div
                key={group.id}
                className={`flex flex-col rounded-2xl border bg-gradient-to-br p-4 ${group.surfaceClass}`}
              >
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-foreground">{group.title}</h3>
                  <p className="text-[11px] text-muted-foreground">{group.subtitle}</p>
                </div>

                <div className="space-y-2">
                  {group.links.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="group flex items-center justify-between gap-2.5 rounded-xl border border-border/60 bg-card/85 px-3 py-2.5 backdrop-blur-sm transition-colors hover:border-border hover:bg-card"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${group.accentClass}`}
                          >
                            <Icon className="size-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {item.label}
                            </p>
                            <p className="truncate text-[10px] text-muted-foreground">
                              {item.desc}
                            </p>
                          </div>
                        </div>
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Mobile backdrop only when floating panel is open */}
      <AnimatePresence>
        {dockOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] md:hidden"
            aria-hidden="true"
            onClick={() => setDockOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Bottom-Left Floating Page Navigation Dock (consistent with /profile, /workspace, Program Detail) */}
      <div
        ref={dockRef}
        aria-label="Navigasi bagian halaman Pengaturan"
        className="fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6"
      >
        <AnimatePresence>
          {dockOpen && (
            <motion.div
              key="settings-page-nav-panel"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-full left-0 mb-3 flex max-h-[68vh] w-[calc(100vw-24px)] max-w-[320px] flex-col overflow-hidden rounded-2xl border border-border bg-card/98 shadow-2xl backdrop-blur-md"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ListTree className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold leading-tight text-foreground">
                      Navigasi Pengaturan
                    </h3>
                    <p className="truncate text-[11px] leading-tight text-muted-foreground tabular-nums">
                      {sections.length} bagian halaman
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  aria-label="Tutup panel navigasi"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-1.5 overflow-y-auto p-3">
                {sections.map((sec, idx) => {
                  const isActive = activeSectionId === sec.id;
                  const Icon = sec.icon;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => jumpToSection(sec.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-primary/35 bg-primary/5'
                          : 'border-border/60 bg-background/50 hover:bg-muted/60'
                      }`}
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-xs ${
                            isActive
                              ? 'font-semibold text-foreground'
                              : 'font-medium text-foreground/90'
                          }`}
                        >
                          {idx + 1}. {sec.label}
                        </p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {sec.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-border bg-muted/20 p-3">
                <Link
                  href="/profile"
                  onClick={() => setDockOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <User className="size-3.5 text-primary" />
                  Buka Profil Lengkap
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col items-stretch gap-1 rounded-2xl border border-border/90 bg-card/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-expanded={dockOpen}
            aria-label="Buka navigasi halaman Pengaturan"
            title="Navigasi Halaman Pengaturan"
            className={`relative flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              dockOpen
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {dockOpen ? (
              <X className="size-4 shrink-0" />
            ) : (
              <ListTree className="size-4 shrink-0" />
            )}
            <span className="text-[11px] font-semibold tabular-nums">
              {dockOpen ? 'Tutup' : `${activeIndex + 1}/${sections.length}`}
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="container flex min-h-[50vh] items-center justify-center py-20">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
