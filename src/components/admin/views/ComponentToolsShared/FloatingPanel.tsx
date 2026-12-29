'use client';

import React, { useState } from 'react';
import {
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type PaletteAccent = 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5';

const ACCENT_STYLES: Record<
  PaletteAccent,
  {
    border: string;
    activeTrigger: string;
    badge: string;
    primaryBtn: string;
  }
> = {
  'chart-2': {
    border: 'border-chart-2/40',
    activeTrigger: 'bg-chart-2/15 text-chart-2',
    badge: 'bg-chart-2 text-white',
    primaryBtn: 'bg-chart-2 text-white hover:bg-chart-2/90',
  },
  'chart-3': {
    border: 'border-chart-3/40',
    activeTrigger: 'bg-chart-3/15 text-chart-3',
    badge: 'bg-chart-3 text-white',
    primaryBtn: 'bg-chart-3 text-white hover:bg-chart-3/90',
  },
  'chart-4': {
    border: 'border-chart-4/40',
    activeTrigger: 'bg-chart-4/15 text-chart-4',
    badge: 'bg-chart-4 text-white',
    primaryBtn: 'bg-chart-4 text-white hover:bg-chart-4/90',
  },
  'chart-5': {
    border: 'border-chart-5/40',
    activeTrigger: 'bg-chart-5/15 text-chart-5',
    badge: 'bg-chart-5 text-white',
    primaryBtn: 'bg-chart-5 text-white hover:bg-chart-5/90',
  },
};

interface ComponentFloatingPanelProps {
  accent: PaletteAccent;
  title?: string;
  activeFilterCount?: number;
  viewMode?: 'grid' | 'list';
  onViewModeChange?: (mode: 'grid' | 'list') => void;
  onRefresh?: () => void;
  onReset?: () => void;
  onPrimaryAction?: () => void;
  primaryLabel?: string;
  children?: React.ReactNode;
}

export function ComponentFloatingPanel({
  accent,
  title = 'Cari & Filter',
  activeFilterCount = 0,
  viewMode,
  onViewModeChange,
  onRefresh,
  onReset,
  onPrimaryAction,
  primaryLabel = 'Tambah Baru',
  children,
}: ComponentFloatingPanelProps) {
  const [open, setOpen] = useState(false);
  const styles = ACCENT_STYLES[accent];
  const hasViewToggle = Boolean(viewMode && onViewModeChange);

  return (
    <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-2">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className={cn(
              'w-[290px] space-y-3 rounded-xl border bg-card p-3.5 shadow-xl sm:w-[320px]',
              styles.border
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">{title}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6"
                onClick={() => setOpen(false)}
              >
                <X className="size-3.5" />
              </Button>
            </div>

            {children && <div className="space-y-2.5">{children}</div>}

            {(hasViewToggle || onRefresh || onReset) && (
              <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                {hasViewToggle && onViewModeChange ? (
                  <div className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-0.5">
                    <button
                      type="button"
                      onClick={() => onViewModeChange('list')}
                      className={cn(
                        'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium',
                        viewMode === 'list'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground'
                      )}
                    >
                      <List className="size-3.5" /> List
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewModeChange('grid')}
                      className={cn(
                        'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium',
                        viewMode === 'grid'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground'
                      )}
                    >
                      <LayoutGrid className="size-3.5" /> Grid
                    </button>
                  </div>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1">
                  {onRefresh && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={onRefresh}
                      title="Muat ulang"
                    >
                      <RefreshCw className="size-3.5" />
                    </Button>
                  )}
                  {onReset && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={onReset}
                      title="Reset filter"
                    >
                      <RotateCcw className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={cn(
          'flex items-center gap-2 rounded-full border bg-card p-1.5 shadow-lg',
          styles.border
        )}
      >
        {hasViewToggle && onViewModeChange && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onViewModeChange(viewMode === 'list' ? 'grid' : 'list')}
            className="size-9 rounded-full text-muted-foreground hover:text-foreground"
            title="Ubah tampilan Grid / List"
          >
            {viewMode === 'list' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setOpen((o) => !o)}
          className={cn(
            'relative size-9 rounded-full',
            open ? styles.activeTrigger : 'text-muted-foreground hover:text-foreground'
          )}
          title={title}
        >
          <SlidersHorizontal className="size-4" />
          {activeFilterCount > 0 && (
            <span
              className={cn(
                'absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full text-[9px] font-bold tabular-nums',
                styles.badge
              )}
            >
              {activeFilterCount}
            </span>
          )}
        </Button>
        {onPrimaryAction && (
          <Button
            type="button"
            size="icon"
            onClick={onPrimaryAction}
            className={cn('size-9 rounded-full', styles.primaryBtn)}
            title={primaryLabel}
          >
            <Plus className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
