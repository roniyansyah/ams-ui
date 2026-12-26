'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  Coins,
  FileText,
  HelpCircle,
  ListTree,
  Loader2,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trophy,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import IdentityForm from '@/components/profile/IdentityForm';
import MentorTopicSection from '@/components/profile/MentorTopicSection';
import StudentProfileCard from '@/components/profile/StudentProfileCard';
import { useAuthStore } from '@/store/useAuthStore';

interface SectionItem {
  id: string;
  label: string;
  description: string;
  icon: typeof User;
}

const SHORTCUT_GROUPS = [
  {
    id: 'learning',
    title: 'Belajar & Pencapaian',
    subtitle: 'Progres program, jadwal & lencana',
    surfaceClass:
      'from-primary/[0.08] via-primary/[0.03] to-card border-primary/20',
    accentClass: 'bg-primary/12 text-primary',
    links: [
      {
        href: '/workspace',
        label: 'Workspace Program',
        desc: 'Kelas & materi belajar',
        icon: BookOpen,
      },
      {
        href: '/workspace?tab=schedule',
        label: 'Jadwal & Booking',
        desc: 'Kalender & pengajuan sesi',
        icon: CalendarDays,
      },
      {
        href: '/achievements',
        label: 'Achievement',
        desc: 'Lencana & pencapaian',
        icon: Trophy,
      },
    ],
  },
  {
    id: 'finance',
    title: 'Keuangan & Transaksi',
    subtitle: 'Saldo terpadu, poin & riwayat order',
    surfaceClass:
      'from-emerald-500/[0.08] via-emerald-500/[0.03] to-card border-emerald-500/20',
    accentClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
    links: [
      {
        href: '/wallet',
        label: 'Dompet Saldo',
        desc: 'Saldo, escrow & slip mentor',
        icon: Wallet,
      },
      {
        href: '/saldo-dan-points',
        label: 'Saldo & Poin',
        desc: 'Ringkasan poin reward',
        icon: Coins,
      },
      {
        href: '/orders',
        label: 'Riwayat Order',
        desc: 'Order Program & Store',
        icon: ShoppingBag,
      },
    ],
  },
  {
    id: 'system',
    title: 'Pengaturan & Bantuan',
    subtitle: 'Keamanan akun, info & dukungan',
    surfaceClass:
      'from-amber-500/[0.09] via-amber-500/[0.03] to-card border-amber-500/20',
    accentClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    links: [
      {
        href: '/settings?tab=password',
        label: 'Keamanan & Sandi',
        desc: 'Ubah kata sandi akun',
        icon: ShieldCheck,
      },
      {
        href: '/notifications',
        label: 'Notifikasi',
        desc: 'Pembaruan terbaru Anda',
        icon: Bell,
      },
      {
        href: '/settings?tab=help',
        label: 'Pusat Bantuan',
        desc: 'FAQ & hubungi tim support',
        icon: HelpCircle,
      },
    ],
  },
];

function ProfileContent() {
  const { user } = useAuthStore();

  const isMentor = Boolean(
    user?.roles?.some((r) => r === 'mentor' || r === 'mentor_utama' || r === 'mentor_harian') ||
      user?.mentor
  );

  const [showMentorSection, setShowMentorSection] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState('profile-overview');
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isMentor) setShowMentorSection(true);
  }, [isMentor]);

  const sections = useMemo<SectionItem[]>(() => {
    const list: SectionItem[] = [
      {
        id: 'profile-overview',
        label: 'Profil Utama',
        description: 'Foto, nama, kontak OTP & cabang',
        icon: User,
      },
    ];
    if (showMentorSection) {
      list.push({
        id: 'profile-mentor',
        label: 'Spesialisasi Mentor',
        description: 'Topik belajar & bidang ajar',
        icon: BookOpen,
      });
    }
    list.push(
      {
        id: 'profile-identity',
        label: 'Data Tambahan',
        description: 'TTL, sekolah, wali & lokasi',
        icon: FileText,
      },
      {
        id: 'profile-shortcuts',
        label: 'Akses Cepat & Tautan',
        description: 'Pintasan ke fitur & pengaturan',
        icon: Settings,
      }
    );
    return list;
  }, [showMentorSection]);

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

  // Scroll-spy to highlight current section in floating navigation panel
  useEffect(() => {
    const handleScroll = () => {
      const probeY = 180;
      let current = sections[0]?.id ?? 'profile-overview';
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

  const getRoleBadge = () => {
    const roles = user?.roles || [];
    if (roles.includes('superadmin') || roles.includes('super_admin')) {
      return {
        label: 'AMS Super Admin',
        className: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400',
      };
    }
    if (roles.includes('admin') || roles.includes('manajer_cabang')) {
      return {
        label: 'ASA Admin Cabang',
        className: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
      };
    }
    if (roles.includes('finance') || roles.includes('keuangan')) {
      return {
        label: 'ASD Keuangan',
        className: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
      };
    }
    if (isMentor) {
      return {
        label: 'A-Team Mentor',
        className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      };
    }
    if (roles.includes('student')) {
      return {
        label: 'A+ Student Plus',
        className: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
      };
    }
    return {
      label: 'Member Arkanin',
      className: 'border-primary/20 bg-primary/10 text-primary',
    };
  };

  const roleBadge = getRoleBadge();
  const activeIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSectionId)
  );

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
            Identitas Akun
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Profil Pengguna
              </h1>
              <Badge
                variant="outline"
                className={`border px-2.5 py-0.5 text-[10px] font-semibold ${roleBadge.className}`}
              >
                {roleBadge.label}
              </Badge>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Kelola identitas utama, kontak OTP, cabang belajar, data tambahan, dan akses cepat ke layanan akun Anda.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-9 gap-1.5 self-start rounded-xl text-xs sm:self-auto"
          >
            <Link href="/settings">
              <Settings className="size-3.5 text-primary" />
              Pengaturan Akun
            </Link>
          </Button>
        </div>
      </header>

      {/* Stacked Page Sections */}
      <div className="space-y-10">
        {/* Section 1: Main Profile Overview */}
        <section id="profile-overview" className="scroll-mt-24 space-y-4">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Profil Utama
              </h2>
              <p className="text-xs text-muted-foreground">
                Foto, nama lengkap, email/WhatsApp OTP, dan cabang terdaftar.
              </p>
            </div>
          </div>

          <StudentProfileCard />

          {!isMentor && (
            <div className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-muted/25 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-muted-foreground">
                <BookOpen className="size-4 shrink-0 text-emerald-500" />
                <span>
                  Ingin melihat atau mengisi <strong>Learning Topic</strong> spesialisasi mentor?
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowMentorSection((prev) => !prev)}
                className="h-8 self-start rounded-xl text-xs font-semibold text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400 sm:self-auto"
              >
                {showMentorSection ? 'Sembunyikan' : 'Tampilkan Bagian Mentor'}
              </Button>
            </div>
          )}
        </section>

        {/* Section 2: Mentor Topic (when mentor or toggled on) */}
        {showMentorSection && (
          <section
            id="profile-mentor"
            className="scroll-mt-24 border-t border-border/70 pt-8 space-y-4"
          >
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Spesialisasi Mentor
              </h2>
              <p className="text-xs text-muted-foreground">
                Bidang ajar dan topik pembelajaran yang ditampilkan kepada siswa.
              </p>
            </div>
            <MentorTopicSection />
          </section>
        )}

        {/* Section 3: Additional Identity Data */}
        <section
          id="profile-identity"
          className="scroll-mt-24 border-t border-border/70 pt-8 space-y-4"
        >
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Data Tambahan &amp; Identitas
            </h2>
            <p className="text-xs text-muted-foreground">
              Tempat/tanggal lahir, data orang tua/wali, sekolah, lokasi peta, dan foto rumah.
            </p>
          </div>
          <IdentityForm />
        </section>

        {/* Section 4: Gradient-Grouped Shortcuts to Related Pages */}
        <section
          id="profile-shortcuts"
          className="scroll-mt-24 border-t border-border/70 pt-8 space-y-5"
        >
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Akses Cepat &amp; Halaman Terkait
            </h2>
            <p className="text-xs text-muted-foreground">
              Dikelompokkan agar mudah berpindah antara aktivitas belajar, transaksi, dan pengaturan akun.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {SHORTCUT_GROUPS.map((group) => (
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

      {/* Bottom-Left Floating Page Navigation Dock (consistent with app-wide pattern) */}
      <div
        ref={dockRef}
        aria-label="Navigasi bagian halaman Profil"
        className="fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6"
      >
        <AnimatePresence>
          {dockOpen && (
            <motion.div
              key="profile-page-nav-panel"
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
                      Navigasi Profil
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
                  href="/settings"
                  onClick={() => setDockOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <Settings className="size-3.5 text-primary" />
                  Buka Pengaturan Akun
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
            aria-label="Buka navigasi halaman Profil"
            title="Navigasi Halaman Profil"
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

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="container flex min-h-[50vh] items-center justify-center py-20">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
