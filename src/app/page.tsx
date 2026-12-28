'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  PenTool,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSalesStore } from '@/store/useSalesStore';
import { useAuthStore } from '@/store/useAuthStore';
import { apiClient } from '@/lib/api';
import { sanitizeSafeUrl } from '@/lib/safe-html';
import ProgramCard from '@/components/programs/ProgramCard';
import { ProgramCardSkeleton } from '@/components/programs/ProgramCardSkeleton';
import { GlassCard } from '@/components/ui/glass-card';
import { AnimatedButton } from '@/components/ui/animated-button';
import { CustomCodeSection } from '@/components/landing/CustomCodeSection';

type PublicLink = {
  label: string;
  url: string;
  source_type?: string;
  is_external?: boolean;
};

type LandingSection = {
  id: string;
  type: 'hero' | 'features' | 'featured_programs' | 'exam_cta' | 'benefits' | 'content_showcase' | 'custom_code';
  name: string;
  order: number;
  data: any;
};

const DEFAULT_SECTIONS: LandingSection[] = [
  {
    id: 'hero',
    type: 'hero',
    name: 'Hero Section',
    order: 1,
    data: {
      badge_text: 'Platform Belajar Masa Depan',
      headline: 'Bangun Karir Impianmu Bersama',
      highlight_word: 'Arkanin',
      subheadline: 'Platform edukasi terintegrasi untuk meningkatkan skill coding, desain, dan manajemenmu dengan kurikulum industri terbaik.',
      social_proof_text: '1,000+ Siswa Bergabung',
      primary_cta: { label: 'Mulai Belajar', url: '/programs' },
      secondary_cta: { label: 'Daftar Akun', url: '/auth/register' },
      secondary_cta_auth: { label: 'Ikuti Ujian', url: '/exams' },
    },
  },
  {
    id: 'features',
    type: 'features',
    name: 'Keunggulan Utama',
    order: 2,
    data: {
      items: [
        { icon: 'BookOpen', title: 'Kurikulum Terupdate', desc: 'Materi disusun sesuai standar industri terkini dan selalu diperbarui.', accent: 'chart-2' },
        { icon: 'Users', title: 'Mentor Expert', desc: 'Belajar langsung dari praktisi yang berpengalaman di bidangnya.', accent: 'chart-3' },
        { icon: 'Trophy', title: 'Sertifikat Resmi', desc: 'Dapatkan sertifikat kompetensi yang diakui setelah lulus ujian.', accent: 'chart-4' },
      ],
    },
  },
  {
    id: 'featured_programs',
    type: 'featured_programs',
    name: 'Program Unggulan',
    order: 3,
    data: {
      title: 'Program Unggulan',
      subtitle: 'Pilihan terbaik untuk memulai karir profesionalmu.',
      limit: 4,
      cta: { label: 'Lihat Semua Program', url: '/programs' },
    },
  },
  {
    id: 'exam_cta',
    type: 'exam_cta',
    name: 'Banner CTA Ujian',
    order: 4,
    data: {
      title: 'Uji Kemampuanmu Sekarang',
      description: 'Ikuti ujian sertifikasi untuk memvalidasi skill yang telah kamu pelajari. Dapatkan sertifikat resmi yang diakui industri.',
      cta: { label: 'Lihat Daftar Ujian', url: '/exams' },
    },
  },
  {
    id: 'benefits',
    type: 'benefits',
    name: 'Kenapa Memilih Arkanin',
    order: 5,
    data: {
      title: 'Kenapa Memilih Arkanin?',
      items: [
        'Akses materi selamanya tanpa batas waktu',
        'Konsultasi langsung dengan mentor',
        'Proyek portofolio dunia nyata',
        'Komunitas belajar yang aktif',
        'Sertifikat kompetensi resmi',
      ],
      stats: [
        { icon: 'PlayCircle', value: '50+', label: 'Kelas Premium' },
        { icon: 'Users', value: '10k+', label: 'Member Aktif' },
        { icon: 'Star', value: '4.9', label: 'Rating Rata-rata' },
        { icon: 'ShieldCheck', value: '100%', label: 'Jaminan Kualitas' },
      ],
    },
  },
];

function renderFeatureIcon(name?: string) {
  if (name === 'Users') return Users;
  if (name === 'Trophy') return Trophy;
  if (name === 'Sparkles') return Sparkles;
  return BookOpen;
}

function renderStatIcon(name?: string) {
  if (name === 'Users') return Users;
  if (name === 'Star') return Star;
  if (name === 'ShieldCheck') return ShieldCheck;
  return PlayCircle;
}

function SmartActionLink({
  link,
  children,
  className,
}: {
  link?: PublicLink | null;
  children: React.ReactNode;
  className?: string;
}) {
  const safeUrl = sanitizeSafeUrl(link?.url, '/');
  const isExternal = /^https?:\/\//i.test(safeUrl);
  if (isExternal) {
    return (
      <a href={safeUrl} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={safeUrl} className={className}>
      {children}
    </Link>
  );
}

export default function HomePage() {
  const { programs, fetchPrograms, isLoading } = useSalesStore();
  const { isAuthenticated } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [sections, setSections] = useState<LandingSection[]>(DEFAULT_SECTIONS);
  const fetchedRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!fetchedRef.current) {
      fetchedRef.current = true;
      fetchPrograms();
      apiClient.publicLandingLayout
        .get()
        .then((res) => {
          const remoteSections = res?.data?.sections;
          if (Array.isArray(remoteSections) && remoteSections.length > 0) {
            setSections(remoteSections);
          }
          const branding = res?.data?.branding;
          if (branding && typeof document !== 'undefined') {
            if (branding.site_name) {
              document.title = branding.tagline
                ? `${branding.site_name} — ${branding.tagline}`
                : branding.site_name;
            }
            const safeFav = sanitizeSafeUrl(branding.favicon_url, '');
            if (safeFav && safeFav !== '#') {
              let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
              if (!iconLink) {
                iconLink = document.createElement('link');
                iconLink.rel = 'icon';
                document.head.appendChild(iconLink);
              }
              iconLink.href = safeFav;
            }
          }
        })
        .catch(() => {
          // Fallback gracefully to DEFAULT_SECTIONS
        });
    }
  }, [fetchPrograms]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* Background */}
      <div className="fixed inset-0 -z-10 h-full w-full bg-background" />

      <div className="flex flex-col gap-16 pb-12 pt-24 md:gap-24 md:pb-20 md:pt-32">
        {sections.map((section) => {
          const d = section.data || {};

          if (section.type === 'hero') {
            return (
              <section key={section.id} className="relative flex flex-col items-center px-4 text-center gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="max-w-4xl"
                >
                  {d.badge_text && (
                    <div className="mb-6 inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-primary shadow-lg backdrop-blur-md">
                      <Sparkles className="mr-2 h-3 w-3" />
                      {d.badge_text}
                    </div>
                  )}
                  <h1 className="pb-4 text-4xl font-bold tracking-tighter text-foreground drop-shadow-sm md:text-6xl lg:text-7xl">
                    {d.headline || 'Bangun Karir Impianmu Bersama'}{' '}
                    {d.highlight_word && <span className="relative text-primary">{d.highlight_word}</span>}
                  </h1>
                  <p className="mx-auto mt-4 max-w-[700px] text-lg leading-relaxed text-muted-foreground md:text-xl">
                    {d.subheadline}
                  </p>
                  <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
                    {d.primary_cta?.label && (
                      <AnimatedButton size="lg" className="h-12 rounded-full px-8 text-base shadow-xl shadow-primary/20" asChild>
                        <SmartActionLink link={d.primary_cta}>
                          {d.primary_cta.label} <ArrowRight className="ml-2 h-4 w-4" />
                        </SmartActionLink>
                      </AnimatedButton>
                    )}

                    {(!mounted || !isAuthenticated) && d.secondary_cta?.label && (
                      <Button size="lg" variant="outline" asChild className="glass h-12 rounded-full border-white/20 px-8 text-base hover:bg-white/10">
                        <SmartActionLink link={d.secondary_cta}>
                          {d.secondary_cta.label}
                        </SmartActionLink>
                      </Button>
                    )}
                    {mounted && isAuthenticated && d.secondary_cta_auth?.label && (
                      <Button size="lg" variant="outline" asChild className="glass h-12 rounded-full border-white/20 px-8 text-base hover:bg-white/10">
                        <SmartActionLink link={d.secondary_cta_auth}>
                          {d.secondary_cta_auth.label} <PenTool className="ml-2 h-4 w-4" />
                        </SmartActionLink>
                      </Button>
                    )}
                  </div>

                  {d.social_proof_text && (
                    <div className="mt-12 flex items-center justify-center gap-8 text-muted-foreground opacity-70">
                      <div className="flex items-center gap-2 font-semibold">
                        <div className="flex -space-x-2">
                          {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="h-8 w-8 rounded-full border-2 border-background bg-zinc-300 dark:bg-zinc-800" />
                          ))}
                        </div>
                        <span className="ml-2">{d.social_proof_text}</span>
                      </div>
                    </div>
                  )}
                </motion.div>
              </section>
            );
          }

          if (section.type === 'features') {
            const items = Array.isArray(d.items) ? d.items : [];
            return (
              <section key={section.id} className="container mx-auto w-full px-4 md:px-6">
                <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
                  {items.map((item: any, i: number) => {
                    const Icon = renderFeatureIcon(item.icon);
                    const accentClass =
                      item.accent === 'chart-3'
                        ? 'bg-chart-3/10 text-chart-3'
                        : item.accent === 'chart-4'
                          ? 'bg-chart-4/10 text-chart-4'
                          : 'bg-chart-2/10 text-chart-2';
                    return (
                      <GlassCard
                        key={item.id || i}
                        className="flex flex-col items-center border border-zinc-200 p-6 text-center shadow-sm transition-transform duration-300 hover:-translate-y-1 dark:border-zinc-800"
                      >
                        <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl backdrop-blur-md ${accentClass}`}>
                          <Icon className="h-6 w-6" />
                        </div>
                        <h3 className="mb-2 text-xl font-bold">{item.title}</h3>
                        <p className="text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                        {item.link?.label && (
                          <SmartActionLink
                            link={item.link}
                            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            {item.link.label} <ArrowRight className="size-3.5" />
                          </SmartActionLink>
                        )}
                      </GlassCard>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (section.type === 'featured_programs') {
            const limit = Math.min(8, Math.max(2, Number(d.limit || 4)));
            const featuredPrograms = programs.slice(0, limit);
            return (
              <section key={section.id} className="container mx-auto max-w-full px-4 md:px-12">
                <div className="mb-8 flex flex-col items-center justify-between gap-4 md:flex-row">
                  <div className="text-center md:text-left">
                    <h2 className="mb-2 text-3xl font-bold tracking-tight">{d.title || 'Program Unggulan'}</h2>
                    <p className="text-muted-foreground">{d.subtitle}</p>
                  </div>
                  {d.cta?.label && (
                    <Button variant="ghost" className="group hover:bg-white/5" asChild>
                      <SmartActionLink link={d.cta}>
                        {d.cta.label}
                        <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </SmartActionLink>
                    </Button>
                  )}
                </div>

                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {isLoading ? (
                    [1, 2, 3, 4].map((n) => <ProgramCardSkeleton key={n} />)
                  ) : featuredPrograms.length > 0 ? (
                    featuredPrograms.map((program, index) => (
                      <ProgramCard key={program.id} program={program} index={index} />
                    ))
                  ) : (
                    <GlassCard className="col-span-full border-dashed py-12 text-center">
                      <p className="text-muted-foreground">Belum ada program yang tersedia saat ini.</p>
                    </GlassCard>
                  )}
                </div>
              </section>
            );
          }

          if (section.type === 'exam_cta') {
            return (
              <section key={section.id} className="container mx-auto max-w-full px-4 md:px-12">
                <GlassCard className="group relative overflow-hidden border border-zinc-200 bg-zinc-50 p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/50 md:p-12">
                  <div className="absolute inset-0 bg-primary/5 opacity-50 transition-opacity group-hover:opacity-70" />
                  <div className="relative z-10 flex flex-col items-center justify-between gap-8 md:flex-row">
                    <div className="max-w-2xl">
                      <h2 className="mb-4 text-3xl font-bold">{d.title}</h2>
                      <p className="mb-6 text-lg text-muted-foreground">{d.description}</p>
                      {d.cta?.label && (
                        <div className="flex flex-wrap gap-4">
                          <AnimatedButton size="lg" className="border-none bg-primary text-primary-foreground shadow-sm hover:bg-primary/90" asChild>
                            <SmartActionLink link={d.cta}>
                              {d.cta.label} <PenTool className="ml-2 h-4 w-4" />
                            </SmartActionLink>
                          </AnimatedButton>
                        </div>
                      )}
                    </div>
                    <div className="hidden md:block">
                      <Trophy className="h-32 w-32 text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.5)]" />
                    </div>
                  </div>
                </GlassCard>
              </section>
            );
          }

          if (section.type === 'benefits') {
            const items = Array.isArray(d.items) ? d.items : [];
            const stats = Array.isArray(d.stats) ? d.stats : [];
            return (
              <section key={section.id} className="glass my-4 w-full border-y border-white/10 bg-black/40 py-20 backdrop-blur-xl">
                <div className="container mx-auto max-w-5xl px-4 md:px-6">
                  <div className="grid items-center gap-12 md:grid-cols-2">
                    <div>
                      <h2 className="mb-6 text-3xl font-bold md:text-4xl">{d.title}</h2>
                      <div className="space-y-6">
                        {items.map((benefit: string, i: number) => (
                          <div key={i} className="flex items-center gap-3">
                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-green-500/20 text-green-500">
                              <CheckCircle2 className="h-4 w-4" />
                            </div>
                            <span className="text-lg">{benefit}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      {stats.map((st: any, i: number) => {
                        const StatIcon = renderStatIcon(st.icon);
                        return (
                          <GlassCard
                            key={st.id || i}
                            className={`flex aspect-square flex-col items-center justify-center p-6 text-center transition-colors hover:bg-white/10 ${
                              i % 2 === 1 ? 'translate-y-8' : ''
                            }`}
                          >
                            <StatIcon className="mb-2 h-8 w-8 text-primary" />
                            <span className="text-2xl font-bold">{st.value}</span>
                            <span className="text-sm text-muted-foreground">{st.label}</span>
                          </GlassCard>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          if (section.type === 'content_showcase') {
            const pages = Array.isArray(d.pages) ? d.pages : [];
            if (pages.length === 0) return null;
            return (
              <section key={section.id} className="container mx-auto max-w-full px-4 md:px-12">
                <div className="mb-8 text-center md:text-left">
                  <h2 className="mb-2 text-2xl font-bold tracking-tight md:text-3xl">{d.title || 'Informasi Penting'}</h2>
                  {d.subtitle && <p className="text-sm text-muted-foreground md:text-base">{d.subtitle}</p>}
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {pages.map((pg: any) => (
                    <Link key={pg.id} href={`/${pg.slug}`} className="group block">
                      <GlassCard className="flex h-full flex-col border border-border p-5 transition-colors group-hover:border-chart-3/50">
                        <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-chart-3/30 bg-chart-3/10 text-chart-3">
                          <FileText className="size-5" />
                        </div>
                        <h3 className="text-base font-bold text-foreground group-hover:text-chart-3">{pg.title}</h3>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {pg.excerpt || `Buka halaman informasi /${pg.slug}`}
                        </p>
                        <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-chart-3">
                          Baca selengkapnya <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                        </span>
                      </GlassCard>
                    </Link>
                  ))}
                </div>
              </section>
            );
          }

          if (section.type === 'custom_code') {
            return (
              <CustomCodeSection
                key={section.id}
                id={section.id}
                html={d.html}
                css={d.css}
                js={d.js}
                heightMode={d.height_mode === 'fixed' ? 'fixed' : 'auto'}
                minHeight={Number(d.min_height || 220)}
                className="container mx-auto max-w-full px-4 md:px-12"
              />
            );
          }

          return null;
        })}
      </div>
    </div>
  );
}
