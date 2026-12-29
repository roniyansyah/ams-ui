'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CustomCodeSection } from '@/components/landing/CustomCodeSection';
import { sanitizeSafeUrl } from '@/lib/safe-html';
import { cn } from '@/lib/utils';

export type PublicPopupLink = {
  label: string;
  url: string;
  source_type?: string;
  is_external?: boolean;
};

export type PublicPopupConfig = {
  id: string;
  name?: string;
  enabled: boolean;
  content_mode: 'visual' | 'custom_code';
  style: 'modal' | 'slide_in' | 'floating_bar';
  image_url?: string;
  title?: string;
  description?: string;
  cta?: PublicPopupLink | null;
  html?: string;
  css?: string;
  js?: string;
  min_height?: number;
  trigger: 'delay' | 'scroll' | 'exit_intent';
  trigger_value?: number;
  frequency: 'always' | 'once_per_session' | 'once_per_day' | 'once_forever';
  target_scope: 'home' | 'all' | 'custom';
  target_paths?: string[];
  starts_at?: string;
  ends_at?: string;
};

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function isWithinSchedule(startsAt?: string, endsAt?: string): boolean {
  const now = Date.now();
  if (startsAt) {
    const startMs = new Date(startsAt).getTime();
    if (!Number.isNaN(startMs) && now < startMs) return false;
  }
  if (endsAt) {
    const endMs = new Date(endsAt).getTime();
    if (!Number.isNaN(endMs) && now > endMs) return false;
  }
  return true;
}

function matchesTargetPath(popup: PublicPopupConfig, pathname: string): boolean {
  const cleanPath = pathname || '/';
  if (popup.target_scope === 'all') return true;
  if (popup.target_scope === 'home') return cleanPath === '/';
  const paths = Array.isArray(popup.target_paths) ? popup.target_paths : [];
  return paths.some((raw) => {
    const p = String(raw || '').trim();
    if (!p) return false;
    if (p.endsWith('*')) return cleanPath.startsWith(p.slice(0, -1));
    return cleanPath === p;
  });
}

function hasExceededFrequency(popup: PublicPopupConfig): boolean {
  if (popup.frequency === 'always') return false;
  const key = `arkanin_popup_seen_${popup.id}`;
  try {
    if (popup.frequency === 'once_per_session') {
      return window.sessionStorage.getItem(key) === '1';
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) return false;
    if (popup.frequency === 'once_forever') return true;
    if (popup.frequency === 'once_per_day') {
      const ts = Number(raw);
      return Number.isFinite(ts) && Date.now() - ts < ONE_DAY_MS;
    }
  } catch {
    return false;
  }
  return false;
}

function markPopupSeen(popup: PublicPopupConfig) {
  if (popup.frequency === 'always') return;
  const key = `arkanin_popup_seen_${popup.id}`;
  try {
    if (popup.frequency === 'once_per_session') {
      window.sessionStorage.setItem(key, '1');
    } else {
      window.localStorage.setItem(key, String(Date.now()));
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
}

export function PopupOrchestrator({ popups }: { popups?: PublicPopupConfig[] }) {
  const pathname = usePathname() || '/';
  const [activePopup, setActivePopup] = useState<PublicPopupConfig | null>(null);

  const candidates = useMemo(() => {
    if (!Array.isArray(popups) || popups.length === 0) return [];
    return popups.filter(
      (p) =>
        p &&
        p.enabled &&
        isWithinSchedule(p.starts_at, p.ends_at) &&
        matchesTargetPath(p, pathname)
    );
  }, [popups, pathname]);

  useEffect(() => {
    setActivePopup(null);
    if (candidates.length === 0) return;

    const eligible = candidates.filter((p) => !hasExceededFrequency(p));
    if (eligible.length === 0) return;

    // Orchestrator shows only ONE highest-priority qualifying pop-up per page view
    const target = eligible[0];
    let fired = false;

    const show = () => {
      if (fired) return;
      fired = true;
      markPopupSeen(target);
      setActivePopup(target);
    };

    if (target.trigger === 'delay') {
      const delayMs = Math.max(0, Math.min(120, Number(target.trigger_value ?? 3))) * 1000;
      const timer = window.setTimeout(show, delayMs);
      return () => window.clearTimeout(timer);
    }

    if (target.trigger === 'scroll') {
      const threshold = Math.max(1, Math.min(100, Number(target.trigger_value ?? 40)));
      const onScroll = () => {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        if (docHeight <= 0) {
          show();
          return;
        }
        const pct = (window.scrollY / docHeight) * 100;
        if (pct >= threshold) show();
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      return () => window.removeEventListener('scroll', onScroll);
    }

    if (target.trigger === 'exit_intent') {
      const onMouseLeave = (e: MouseEvent) => {
        if (e.clientY <= 12) show();
      };
      document.addEventListener('mouseleave', onMouseLeave);
      return () => document.removeEventListener('mouseleave', onMouseLeave);
    }
  }, [candidates]);

  const closePopup = () => setActivePopup(null);

  const safeImg = activePopup?.image_url ? sanitizeSafeUrl(activePopup.image_url, '') : '';
  const hasSafeImg = Boolean(safeImg && safeImg !== '#' && (/^\/(?!\/)/.test(safeImg) || /^https?:\/\//i.test(safeImg)));
  const cta = activePopup?.cta?.label ? activePopup.cta : null;
  const safeCtaUrl = cta ? sanitizeSafeUrl(cta.url, '/') : '';
  const isExternalCta = /^https?:\/\//i.test(safeCtaUrl);

  const renderInnerContent = (popup: PublicPopupConfig) => {
    if (popup.content_mode === 'custom_code') {
      return (
        <div className="p-2">
          <CustomCodeSection
            id={`popup-${popup.id}`}
            html={popup.html}
            css={popup.css}
            js={popup.js}
            heightMode="auto"
            minHeight={Math.min(720, Math.max(80, Number(popup.min_height || 220)))}
          />
        </div>
      );
    }

    return (
      <div className={cn(popup.style === 'floating_bar' ? 'flex flex-wrap items-center justify-between gap-3 px-4 py-3 pr-10' : 'overflow-hidden')}>
        {popup.style !== 'floating_bar' && hasSafeImg && (
          <div className="aspect-[16/9] w-full overflow-hidden bg-muted">
            <img src={safeImg} alt={popup.title || popup.name || 'Promo'} className="h-full w-full object-cover" />
          </div>
        )}
        <div className={cn(popup.style === 'floating_bar' ? 'min-w-0 flex-1' : 'space-y-2.5 p-5')}>
          {popup.title && (
            <h3 className={cn('font-bold tracking-tight text-foreground', popup.style === 'floating_bar' ? 'text-sm' : 'text-lg sm:text-xl')}>
              {popup.title}
            </h3>
          )}
          {popup.description && (
            <p className={cn('leading-relaxed text-muted-foreground', popup.style === 'floating_bar' ? 'text-xs' : 'text-sm')}>
              {popup.description}
            </p>
          )}
          {popup.style !== 'floating_bar' && cta && safeCtaUrl && (
            <div className="pt-2">
              <Button asChild size="sm" className="bg-chart-4 text-white hover:bg-chart-4/90 dark:text-slate-950" onClick={closePopup}>
                {isExternalCta ? (
                  <a href={safeCtaUrl} target="_blank" rel="noopener noreferrer">
                    {cta.label} <ArrowRight className="ml-1.5 size-3.5" />
                  </a>
                ) : (
                  <Link href={safeCtaUrl}>
                    {cta.label} <ArrowRight className="ml-1.5 size-3.5" />
                  </Link>
                )}
              </Button>
            </div>
          )}
        </div>
        {popup.style === 'floating_bar' && cta && safeCtaUrl && (
          <Button asChild size="sm" className="shrink-0 bg-chart-4 text-xs text-white hover:bg-chart-4/90 dark:text-slate-950" onClick={closePopup}>
            {isExternalCta ? (
              <a href={safeCtaUrl} target="_blank" rel="noopener noreferrer">
                {cta.label} <ArrowRight className="ml-1 size-3.5" />
              </a>
            ) : (
              <Link href={safeCtaUrl}>
                {cta.label} <ArrowRight className="ml-1 size-3.5" />
              </Link>
            )}
          </Button>
        )}
      </div>
    );
  };

  return (
    <AnimatePresence>
      {activePopup && activePopup.style === 'modal' && (
        <motion.div
          key={`modal-backdrop-${activePopup.id}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onClick={closePopup}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl"
          >
            <button
              type="button"
              onClick={closePopup}
              aria-label="Tutup pop-up"
              className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full border border-border bg-background/90 text-muted-foreground shadow-sm transition-colors hover:text-foreground"
            >
              <X className="size-4" />
            </button>
            {renderInnerContent(activePopup)}
          </motion.div>
        </motion.div>
      )}

      {activePopup && activePopup.style === 'slide_in' && (
        <motion.div
          key={`slide-${activePopup.id}`}
          initial={{ opacity: 0, y: 28, x: 16 }}
          animate={{ opacity: 1, y: 0, x: 0 }}
          exit={{ opacity: 0, y: 24, x: 16 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-20 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border border-border bg-card shadow-2xl sm:bottom-6 sm:right-6"
        >
          <button
            type="button"
            onClick={closePopup}
            aria-label="Tutup pop-up"
            className="absolute right-2.5 top-2.5 z-10 flex size-7 items-center justify-center rounded-full border border-border bg-background/90 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
          {renderInnerContent(activePopup)}
        </motion.div>
      )}

      {activePopup && activePopup.style === 'floating_bar' && (
        <motion.div
          key={`bar-${activePopup.id}`}
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 36 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-16 left-0 right-0 z-50 mx-auto max-w-4xl px-3 sm:bottom-4"
        >
          <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
            <button
              type="button"
              onClick={closePopup}
              aria-label="Tutup bar promo"
              className="absolute right-2.5 top-2.5 z-10 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
            {renderInnerContent(activePopup)}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
