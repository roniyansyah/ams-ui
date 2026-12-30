'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpenCheck,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type AuthShellVariant = 'login' | 'register' | 'forgot';

interface AuthShellProps {
  variant: AuthShellVariant;
  backHref?: string;
  backLabel?: string;
  badgeText: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const SHOWCASE_COPY: Record<
  AuthShellVariant,
  {
    eyebrow: string;
    heading: string;
    subtitle: string;
    highlights: Array<{
      icon: typeof BookOpenCheck;
      title: string;
      text: string;
      tone: string;
    }>;
  }
> = {
  login: {
    eyebrow: 'Portal Belajar Arkanin',
    heading: 'Lanjutkan perjalanan belajar Anda',
    subtitle:
      'Akses program aktif, jadwal mentoring, progres latihan, dan poin reward dari satu tempat yang terintegrasi.',
    highlights: [
      {
        icon: BookOpenCheck,
        title: 'Workspace Terstruktur',
        text: 'Semua modul, sesi, dan tugas tersusun rapi mengikuti learning path program Anda.',
        tone: 'border-chart-2/30 bg-chart-2/12 text-chart-2',
      },
      {
        icon: Trophy,
        title: 'Poin & Reward Store',
        text: 'Kumpulkan poin dari aktivitas belajar dan tukarkan langsung di katalog Store.',
        tone: 'border-chart-4/30 bg-chart-4/12 text-chart-4',
      },
      {
        icon: ShieldCheck,
        title: 'Akses Aman & Terkelola',
        text: 'Sesi login terlindungi dan tersinkronisasi untuk setiap role pengguna.',
        tone: 'border-chart-3/30 bg-chart-3/12 text-chart-3',
      },
    ],
  },
  register: {
    eyebrow: 'Mulai Bersama Arkanin',
    heading: 'Bangun akun dan pilih program terbaik',
    subtitle:
      'Daftar dalam beberapa langkah untuk membuka katalog program modular, klaim kode pendaftaran, dan memantau capaian belajar.',
    highlights: [
      {
        icon: Sparkles,
        title: 'Daftar Program Gratis & Berbayar',
        text: 'Langsung ikuti program gratis atau lanjutkan checkout terpusat kapan saja.',
        tone: 'border-primary/30 bg-primary/12 text-primary',
      },
      {
        icon: KeyRound,
        title: 'Dukungan Enrollment Code',
        text: 'Punya kode kelas atau kemitraan? Klaim akses langsung ke Workspace Anda.',
        tone: 'border-chart-2/30 bg-chart-2/12 text-chart-2',
      },
      {
        icon: ShieldCheck,
        title: 'Data Akun Terlindungi',
        text: 'Pengaturan kata sandi dan keamanan profil dapat dikelola penuh kapan saja.',
        tone: 'border-chart-3/30 bg-chart-3/12 text-chart-3',
      },
    ],
  },
  forgot: {
    eyebrow: 'Pemulihan Akses Akun',
    heading: 'Kami bantu kembalikan akses Anda',
    subtitle:
      'Masukkan email yang terdaftar pada akun Arkanin untuk memulai permintaan pengaturan ulang kata sandi.',
    highlights: [
      {
        icon: KeyRound,
        title: 'Proses Sederhana',
        text: 'Gunakan alamat email aktif yang sama saat Anda mendaftar atau login.',
        tone: 'border-chart-2/30 bg-chart-2/12 text-chart-2',
      },
      {
        icon: ShieldCheck,
        title: 'Tautan Berlaku Sementara',
        text: 'Demi keamanan akun, setiap permintaan reset akan dilindungi masa berlaku token.',
        tone: 'border-chart-3/30 bg-chart-3/12 text-chart-3',
      },
      {
        icon: Sparkles,
        title: 'Kembali ke Halaman Awal',
        text: 'Setelah kata sandi diperbarui, Anda dapat langsung melanjutkan aktivitas belajar.',
        tone: 'border-chart-4/30 bg-chart-4/12 text-chart-4',
      },
    ],
  },
};

export function AuthShell({
  variant,
  backHref = '/',
  backLabel = 'Kembali',
  badgeText,
  title,
  description,
  icon,
  children,
  footer,
}: AuthShellProps) {
  const showcase = SHOWCASE_COPY[variant];

  return (
    <div className="relative min-h-screen overflow-x-clip bg-gradient-to-b from-chart-2/12 via-background to-chart-4/10">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[460px] bg-gradient-to-br from-primary/14 via-chart-2/8 to-transparent"
        aria-hidden="true"
      />

      {/* Non-overlapping Top Navigation Bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="rounded-xl border-primary/25 bg-card/90 text-foreground shadow-sm backdrop-blur-sm hover:border-primary/45 hover:bg-primary/10 hover:text-primary"
        >
          <Link href={backHref}>
            <ArrowLeft className="mr-1.5 size-4" />
            {backLabel}
          </Link>
        </Button>

        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card/85 px-3 py-1.5 shadow-sm backdrop-blur-sm transition-colors hover:border-primary/35"
        >
          <img
            src="/logo/arkanin-logo.png"
            alt="Arkanin"
            className="size-6 object-contain"
          />
          <span className="text-sm font-bold tracking-tight text-foreground">
            Arkanin
          </span>
        </Link>
      </header>

      {/* Main Split Layout (Desktop) / Single Column (Mobile) */}
      <main className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center px-4 pb-12 pt-2 sm:px-6 lg:grid lg:min-h-[calc(100vh-110px)] lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-10 lg:px-8 lg:pb-16 lg:pt-0">
        {/* Desktop Brand Showcase Panel */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="relative hidden overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/12 via-card to-chart-2/12 p-8 shadow-sm lg:flex lg:flex-col lg:justify-between xl:p-10"
        >
          <div
            className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary via-chart-2 to-chart-4"
            aria-hidden="true"
          />

          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/12 px-3 py-1 text-xs font-bold tracking-wide text-primary">
              <Sparkles className="size-3.5" />
              {showcase.eyebrow}
            </span>

            <h2 className="text-balance text-3xl font-bold leading-tight tracking-tight text-foreground xl:text-4xl">
              {showcase.heading}
            </h2>

            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground xl:text-base">
              {showcase.subtitle}
            </p>
          </div>

          <div className="mt-8 grid gap-3">
            {showcase.highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-border/70 bg-card/85 p-4 backdrop-blur-sm"
                >
                  <span
                    className={cn(
                      'flex size-10 shrink-0 items-center justify-center rounded-xl border',
                      item.tone
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {item.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* Form Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full max-w-md overflow-hidden rounded-3xl border border-primary/25 bg-card shadow-xl lg:max-w-none"
        >
          <div
            className="h-1.5 w-full bg-gradient-to-r from-primary via-chart-2 to-chart-4"
            aria-hidden="true"
          />

          {/* Tinted Card Header */}
          <div className="border-b border-border/70 bg-gradient-to-br from-primary/10 via-card to-chart-2/8 px-6 pb-5 pt-6 sm:px-8 sm:pt-7">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/12 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-primary">
                {badgeText}
              </span>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-card text-primary shadow-sm">
                {icon}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>

          <div className="px-6 py-6 sm:px-8">{children}</div>

          {footer && (
            <div className="border-t border-border/70 bg-muted/35 px-6 py-4 text-center sm:px-8">
              {footer}
            </div>
          )}
        </motion.section>
      </main>
    </div>
  );
}

export function AuthDivider({ label = 'Atau lanjutkan dengan' }: { label?: string }) {
  return (
    <div className="my-6 flex items-center gap-3" role="separator" aria-label={label}>
      <span className="h-px flex-1 bg-border" />
      <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
