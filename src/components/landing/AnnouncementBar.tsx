'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Megaphone, X } from 'lucide-react';
import { sanitizeSafeUrl } from '@/lib/safe-html';
import { cn } from '@/lib/utils';

export type PublicAnnouncementLink = {
  label: string;
  url: string;
  source_type?: string;
  is_external?: boolean;
};

export type PublicAnnouncementConfig = {
  enabled: boolean;
  text: string;
  accent: 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5' | 'primary';
  cta?: PublicAnnouncementLink | null;
  dismissible: boolean;
  starts_at?: string;
  ends_at?: string;
  revision_key?: string;
};

const ACCENT_STYLES: Record<PublicAnnouncementConfig['accent'], string> = {
  'chart-2': 'bg-chart-2 text-white dark:text-slate-950 border-chart-2/30',
  'chart-3': 'bg-chart-3 text-white dark:text-slate-950 border-chart-3/30',
  'chart-4': 'bg-chart-4 text-white dark:text-slate-950 border-chart-4/30',
  'chart-5': 'bg-chart-5 text-white dark:text-slate-950 border-chart-5/30',
  primary: 'bg-primary text-primary-foreground border-primary/30',
};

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

export function AnnouncementBar({ config }: { config?: PublicAnnouncementConfig | null }) {
  const [dismissed, setDismissed] = useState(true);

  const revKey = config?.revision_key || 'rev-default-1';
  const storageKey = `arkanin_announcement_dismissed_${revKey}`;

  useEffect(() => {
    if (!config || !config.enabled || !config.text?.trim()) {
      setDismissed(true);
      return;
    }
    if (!isWithinSchedule(config.starts_at, config.ends_at)) {
      setDismissed(true);
      return;
    }
    if (!config.dismissible) {
      setDismissed(false);
      return;
    }
    try {
      const saved = window.localStorage.getItem(storageKey);
      setDismissed(saved === '1');
    } catch {
      setDismissed(false);
    }
  }, [config, storageKey]);

  if (!config || !config.enabled || !config.text?.trim() || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {
      // Ignore storage access errors in restricted iframes
    }
  };

  const accentClass = ACCENT_STYLES[config.accent] || ACCENT_STYLES['chart-4'];
  const cta = config.cta?.label ? config.cta : null;
  const safeCtaUrl = cta ? sanitizeSafeUrl(cta.url, '/') : '';
  const isExternal = /^https?:\/\//i.test(safeCtaUrl);

  return (
    <div
      role="region"
      aria-label="Pengumuman"
      className={cn(
        'fixed left-0 right-0 top-16 z-30 border-b shadow-sm transition-all',
        accentClass
      )}
    >
      <div className="mx-auto flex min-h-9 w-full max-w-7xl items-center justify-between gap-3 px-3 py-1.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs font-medium sm:text-[13px]">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Megaphone className="size-3.5 shrink-0 opacity-90" />
            <span className="leading-snug">{config.text}</span>
          </span>

          {cta && safeCtaUrl && (
            isExternal ? (
              <a
                href={safeCtaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/20 px-2.5 py-0.5 text-[11px] font-bold underline-offset-2 transition-colors hover:bg-white/30 dark:bg-slate-950/20 dark:hover:bg-slate-950/30"
              >
                {cta.label}
                <ArrowRight className="size-3" />
              </a>
            ) : (
              <Link
                href={safeCtaUrl}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/20 px-2.5 py-0.5 text-[11px] font-bold underline-offset-2 transition-colors hover:bg-white/30 dark:bg-slate-950/20 dark:hover:bg-slate-950/30"
              >
                {cta.label}
                <ArrowRight className="size-3" />
              </Link>
            )
          )}
        </div>

        {config.dismissible && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup pengumuman"
            className="flex size-6 shrink-0 items-center justify-center rounded-md opacity-85 transition-colors hover:bg-white/20 hover:opacity-100 dark:hover:bg-slate-950/20"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
