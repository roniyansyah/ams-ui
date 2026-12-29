'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Facebook,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Twitter,
  Youtube,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CustomCodeSection } from '@/components/landing/CustomCodeSection';
import { apiClient } from '@/lib/api';
import { sanitizeSafeUrl } from '@/lib/safe-html';
import { cn } from '@/lib/utils';

type PublicLink = {
  label: string;
  url: string;
  source_type?: string;
  is_external?: boolean;
};

type PublicBranding = {
  site_name: string;
  tagline: string;
  logo_url: string;
  favicon_url: string;
  show_icon_bg: boolean;
};

type PublicFooter = {
  show_cta_banner: boolean;
  show_contact?: boolean;
  show_social?: boolean;
  show_bottom_bar?: boolean;
  cta_title: string;
  cta_description: string;
  cta_primary: PublicLink | null;
  cta_secondary: PublicLink | null;
  description: string;
  phone: string;
  email: string;
  address: string;
  copyright_text: string;
  custom_code?: {
    enabled: boolean;
    html?: string;
    css?: string;
    js?: string;
    min_height?: number;
  };
  social_links: {
    facebook?: string;
    instagram?: string;
    twitter?: string;
    linkedin?: string;
    youtube?: string;
    whatsapp?: string;
  };
  columns: Array<{ id: string; title: string; links: PublicLink[] }>;
  bottom_links: PublicLink[];
};

const FALLBACK_BRANDING: PublicBranding = {
  site_name: 'Arkanin',
  tagline: 'Platform Belajar Masa Depan',
  logo_url: '/logo/arkanin-logo.png',
  favicon_url: '/favicon.ico',
  show_icon_bg: true,
};

const FALLBACK_FOOTER: PublicFooter = {
  show_cta_banner: true,
  show_contact: true,
  show_social: true,
  show_bottom_bar: true,
  cta_title: 'Mulai Perjalanan Belajar Anda',
  cta_description:
    'Daftar sebagai student atau member untuk mengakses kelas terstruktur, atau telusuri katalog program kami sesuai kebutuhan belajar Anda.',
  cta_primary: { label: 'Daftar Sekarang', url: '/auth/register' },
  cta_secondary: { label: 'Lihat Program', url: '/programs' },
  description:
    'Platform pembelajaran dan manajemen asesmen tempat pelajar, pengajar, dan pengelola program berkolaborasi secara terstruktur.',
  phone: '+62 812 3456 7890',
  email: 'support@arkanin.com',
  address: 'Jakarta & Cabang Mitra Seluruh Indonesia',
  copyright_text: 'Arkanin. Hak cipta dilindungi.',
  custom_code: {
    enabled: false,
    html: '',
    css: '',
    js: '',
    min_height: 120,
  },
  social_links: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    twitter: 'https://x.com',
    linkedin: 'https://linkedin.com',
  },
  columns: [
    {
      id: 'col-company',
      title: 'Perusahaan',
      links: [
        { label: 'Beranda', url: '/' },
        { label: 'Tentang Kami', url: '/tentang-kami' },
        { label: 'Katalog Program', url: '/programs' },
        { label: 'Workspace', url: '/workspace' },
      ],
    },
    {
      id: 'col-program',
      title: 'Layanan & Ujian',
      links: [
        { label: 'Semua Program', url: '/programs' },
        { label: 'Ujian & Tryout', url: '/exams' },
        { label: 'Daftar Jadi Mentor', url: '/become-mentor' },
        { label: 'FAQ & Panduan', url: '/bantuan-faq' },
      ],
    },
  ],
  bottom_links: [
    { label: 'Kebijakan Privasi', url: '/kebijakan-privasi' },
    { label: 'Syarat & Ketentuan', url: '/syarat-ketentuan' },
    { label: 'Tentang Kami', url: '/tentang-kami' },
  ],
};

function SmartFooterLink({
  link,
  className,
  children,
}: {
  link: PublicLink;
  className?: string;
  children?: React.ReactNode;
}) {
  const safeUrl = sanitizeSafeUrl(link?.url, '/');
  const isExternal = /^https?:\/\//i.test(safeUrl) || /^mailto:/i.test(safeUrl) || /^tel:/i.test(safeUrl);
  if (isExternal) {
    return (
      <a
        href={safeUrl}
        target={/^https?:\/\//i.test(safeUrl) ? '_blank' : undefined}
        rel={/^https?:\/\//i.test(safeUrl) ? 'noopener noreferrer' : undefined}
        className={className}
      >
        {children ?? link.label}
      </a>
    );
  }
  return (
    <Link href={safeUrl} className={className}>
      {children ?? link.label}
    </Link>
  );
}

export function Footer() {
  const [branding, setBranding] = useState<PublicBranding>(FALLBACK_BRANDING);
  const [footer, setFooter] = useState<PublicFooter>(FALLBACK_FOOTER);

  useEffect(() => {
    let cancelled = false;
    apiClient.publicLandingLayout
      .get()
      .then((res) => {
        if (cancelled) return;
        const data = res?.data;
        if (data?.branding) {
          setBranding({ ...FALLBACK_BRANDING, ...data.branding });
        }
        if (data?.footer) {
          setFooter({ ...FALLBACK_FOOTER, ...data.footer });
        }
      })
      .catch(() => {
        // Fallback gracefully to default Arkanin footer
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const safeLogo = sanitizeSafeUrl(branding.logo_url, '/logo/arkanin-logo.png');
  const socialItems = [
    { key: 'facebook', url: footer.social_links?.facebook, icon: Facebook, label: 'Facebook' },
    { key: 'instagram', url: footer.social_links?.instagram, icon: Instagram, label: 'Instagram' },
    { key: 'twitter', url: footer.social_links?.twitter, icon: Twitter, label: 'Twitter / X' },
    { key: 'linkedin', url: footer.social_links?.linkedin, icon: Linkedin, label: 'LinkedIn' },
    { key: 'youtube', url: footer.social_links?.youtube, icon: Youtube, label: 'YouTube' },
    { key: 'whatsapp', url: footer.social_links?.whatsapp, icon: MessageCircle, label: 'WhatsApp' },
  ].filter((item) => {
    const cleaned = sanitizeSafeUrl(item.url, '');
    return Boolean(cleaned && cleaned !== '#');
  });

  return (
    <footer className="relative mt-auto w-full border-t border-border bg-background px-4 pb-10 pt-12 sm:px-6 lg:px-8">
      {/* CTA Banner */}
      {footer.show_cta_banner && (
        <div className="mx-auto mb-10 w-full max-w-6xl px-0 sm:px-4">
          <div className="flex flex-col items-center justify-between gap-8 rounded-xl border border-border bg-card p-8 text-card-foreground md:flex-row md:p-10">
            <div className="max-w-xl space-y-3">
              <h3 className="font-serif text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
                {footer.cta_title}
              </h3>
              {footer.cta_description && (
                <p className="text-base leading-relaxed text-muted-foreground">{footer.cta_description}</p>
              )}
            </div>

            <div className="flex w-full shrink-0 flex-col gap-3 sm:flex-row md:w-auto">
              {footer.cta_primary?.label && (
                <Button size="lg" asChild className="w-full rounded-md font-medium sm:w-auto">
                  <SmartFooterLink link={footer.cta_primary} />
                </Button>
              )}
              {footer.cta_secondary?.label && (
                <Button size="lg" variant="outline" className="w-full rounded-md sm:w-auto" asChild>
                  <SmartFooterLink link={footer.cta_secondary} />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Footer Body */}
      <div className="relative z-10 mx-auto w-full max-w-7xl rounded-xl border border-border bg-card px-6 py-12 sm:px-8 md:px-12">
        <div className="mb-14 grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5 lg:gap-8">
          {/* Brand Info */}
          <div className="space-y-5 lg:col-span-2">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'rounded-lg',
                  branding.show_icon_bg ? 'border border-border bg-muted p-2.5' : 'p-0'
                )}
              >
                <img src={safeLogo} alt={branding.site_name} className="h-7 w-7 object-contain" />
              </div>
              <span className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                {branding.site_name}
              </span>
            </div>
            {footer.description && (
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{footer.description}</p>
            )}
            {footer.show_social !== false && socialItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {socialItems.map((item) => {
                  const Icon = item.icon;
                  const href = sanitizeSafeUrl(item.url, '#');
                  return (
                    <a
                      key={item.key}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={item.label}
                      className="rounded-md border border-border bg-background p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <Icon className="h-4 w-4" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dynamic Link Columns */}
          {(footer.columns || []).slice(0, 2).map((col) => (
            <div key={col.id} className="space-y-5">
              <h4 className="text-lg font-semibold text-foreground">{col.title}</h4>
              <ul className="space-y-3.5 text-sm text-muted-foreground">
                {(col.links || []).map((lnk, idx) => (
                  <li key={`${col.id}-${idx}`}>
                    <SmartFooterLink link={lnk} className="font-medium transition-colors hover:text-primary" />
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Contact Column */}
          {footer.show_contact !== false && (
            <div className="space-y-5">
              <h4 className="text-lg font-semibold text-foreground">Hubungi Kami</h4>
              <ul className="space-y-4 text-sm text-muted-foreground">
                {footer.phone && (
                  <li className="flex items-start gap-3">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary">
                      <Phone className="h-4 w-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Telepon</span>
                      <span className="mt-0.5 font-medium">{footer.phone}</span>
                    </div>
                  </li>
                )}
                {footer.email && (
                  <li className="flex items-start gap-3">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Email</span>
                      <a
                        href={`mailto:${footer.email}`}
                        className="mt-0.5 font-medium transition-colors hover:text-primary"
                      >
                        {footer.email}
                      </a>
                    </div>
                  </li>
                )}
                {footer.address && (
                  <li className="flex items-start gap-3">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground/60">Lokasi</span>
                      <span className="mt-0.5 font-medium">{footer.address}</span>
                    </div>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        {/* Extra Columns (if admin creates 3–4 columns) */}
        {(footer.columns || []).length > 2 && (
          <div className="mb-10 grid grid-cols-1 gap-8 border-t border-border/50 pt-8 sm:grid-cols-2">
            {footer.columns.slice(2, 4).map((col) => (
              <div key={col.id} className="space-y-4">
                <h4 className="text-base font-semibold text-foreground">{col.title}</h4>
                <ul className="space-y-2.5 text-sm text-muted-foreground">
                  {(col.links || []).map((lnk, idx) => (
                    <li key={`${col.id}-${idx}`}>
                      <SmartFooterLink link={lnk} className="font-medium transition-colors hover:text-primary" />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* Optional Custom Code Slot (Isolated Sandboxed Iframe) */}
        {footer.custom_code?.enabled && (footer.custom_code.html || footer.custom_code.css || footer.custom_code.js) && (
          <div className="mb-8 border-t border-border/50 pt-6">
            <CustomCodeSection
              id="footer-custom-slot"
              html={footer.custom_code.html}
              css={footer.custom_code.css}
              js={footer.custom_code.js}
              heightMode="auto"
              minHeight={Math.min(1200, Math.max(80, Number(footer.custom_code.min_height || 120)))}
            />
          </div>
        )}

        {/* Bottom Bar */}
        {footer.show_bottom_bar !== false && (
          <div className="flex flex-col items-center justify-between gap-4 border-t border-border/50 pt-8 md:flex-row">
            <p className="text-xs font-medium text-muted-foreground">
              © {new Date().getFullYear()} {footer.copyright_text}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground">
              {(footer.bottom_links || []).map((lnk, idx) => (
                <SmartFooterLink key={idx} link={lnk} className="transition-colors hover:text-primary" />
              ))}
            </div>
          </div>
        )}
      </div>
    </footer>
  );
}
