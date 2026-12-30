'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAlertStore, type AppAlertType } from '@/store/useAlertStore';

const ALERT_THEME: Record<
  AppAlertType,
  {
    badgeLabel: string;
    icon: typeof CheckCircle2;
    surface: string;
    accentBar: string;
    iconWrap: string;
    badge: string;
    progress: string;
  }
> = {
  success: {
    badgeLabel: 'Berhasil',
    icon: CheckCircle2,
    surface: 'border-chart-3/35 border-l-chart-3 bg-gradient-to-r from-chart-3/12 via-card to-card',
    accentBar: 'bg-chart-3',
    iconWrap: 'border-chart-3/30 bg-chart-3/15 text-chart-3',
    badge: 'border-chart-3/30 bg-chart-3/12 text-chart-3',
    progress: 'bg-chart-3',
  },
  info: {
    badgeLabel: 'Info',
    icon: Info,
    surface: 'border-chart-2/35 border-l-chart-2 bg-gradient-to-r from-chart-2/12 via-card to-card',
    accentBar: 'bg-chart-2',
    iconWrap: 'border-chart-2/30 bg-chart-2/15 text-chart-2',
    badge: 'border-chart-2/30 bg-chart-2/12 text-chart-2',
    progress: 'bg-chart-2',
  },
  error: {
    badgeLabel: 'Perhatian',
    icon: AlertCircle,
    surface: 'border-destructive/35 border-l-destructive bg-gradient-to-r from-destructive/12 via-card to-card',
    accentBar: 'bg-destructive',
    iconWrap: 'border-destructive/30 bg-destructive/15 text-destructive',
    badge: 'border-destructive/30 bg-destructive/12 text-destructive',
    progress: 'bg-destructive',
  },
};

export function AppAlertProvider() {
  const alert = useAlertStore((state) => state.alert);
  const dismissAlert = useAlertStore((state) => state.dismissAlert);

  useEffect(() => {
    return () => dismissAlert();
  }, [dismissAlert]);

  const theme = alert ? ALERT_THEME[alert.type] : null;
  const Icon = theme?.icon ?? Info;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex justify-center px-3 sm:top-5 sm:px-4"
      aria-live={alert?.type === 'error' ? 'assertive' : 'polite'}
    >
      <AnimatePresence mode="wait">
        {alert && theme && (
          <motion.div
            key={alert.id}
            role="alert"
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'pointer-events-auto relative w-full max-w-md overflow-hidden rounded-2xl border border-l-4 shadow-xl backdrop-blur-md sm:max-w-lg',
              theme.surface
            )}
          >
            {/* Opaque readability backing over colorful pages */}
            <div
              className="pointer-events-none absolute inset-0 -z-10 bg-card/95"
              aria-hidden="true"
            />

            <div className="flex items-start gap-3 p-3.5 pr-11 sm:gap-3.5 sm:p-4 sm:pr-12">
              <span
                className={cn(
                  'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border shadow-sm',
                  theme.iconWrap
                )}
                aria-hidden="true"
              >
                <Icon className="size-4 sm:size-[18px]" />
              </span>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h5 className="text-sm font-bold leading-snug tracking-tight text-foreground">
                    {alert.title}
                  </h5>
                  <span
                    className={cn(
                      'rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                      theme.badge
                    )}
                  >
                    {theme.badgeLabel}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                  {alert.message}
                </p>
              </div>

              <button
                type="button"
                onClick={dismissAlert}
                aria-label="Tutup notifikasi"
                className="absolute right-2.5 top-2.5 flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Animated auto-dismiss progress bar */}
            {alert.durationMs && (
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: alert.durationMs / 1000, ease: 'linear' }}
                className={cn('h-0.5 w-full origin-left opacity-80', theme.progress)}
                aria-hidden="true"
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
