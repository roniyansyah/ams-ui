'use client';

import React from 'react';
import {
  X,
  XCircle,
  Minimize2,
  CopyX,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  FileText,
  PieChart,
  Users,
  ShieldCheck,
  Settings,
  Home,
  Blocks,
  Menu as MenuIcon,
  Activity,
  Archive,
  ArrowLeftRight,
  Award,
  BarChart3,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarRange,
  CircleDollarSign,
  ClipboardCheck,
  Clock,
  Coins,
  Database,
  ExternalLink,
  FileCheck2,
  FileQuestion,
  FileSpreadsheet,
  FolderTree,
  Globe,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Image,
  Layers,
  LifeBuoy,
  MapPin,
  MessageSquare,
  Network,
  Package,
  Palette,
  PanelsTopLeft,
  Receipt,
  ShoppingBag,
  Star,
  Tags,
  Ticket,
  Truck,
  UserCheck,
} from 'lucide-react';
import { useAdminStore } from '@/store/useAdminStore';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

// Map icon names to components for rendering
const IconMap: Record<string, any> = {
  Activity,
  Archive,
  ArrowLeftRight,
  Award,
  BarChart3,
  Blocks,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarRange,
  CircleDollarSign,
  ClipboardCheck,
  Clock,
  Coins,
  Database,
  ExternalLink,
  FileCheck2,
  FileQuestion,
  FileSpreadsheet,
  FileText,
  FolderTree,
  Globe,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Home,
  Image,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Menu: MenuIcon,
  MessageSquare,
  Network,
  Package,
  Palette,
  PanelsTopLeft,
  PieChart,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tags,
  Ticket,
  Truck,
  UserCheck,
  Users,
};

export function AdminTabs() {
  const {
    tabs,
    activeTabId,
    setActiveTab,
    closeTab,
    closeAllTabs,
    closeOtherTabs,
  } = useAdminStore();

  const canCloseTabs =
    tabs.length > 1 || (tabs.length === 1 && tabs[0]?.view !== 'dashboard');
  const isOverSoftLimit = tabs.length > 5;
  const isOverHighLimit = tabs.length >= 10;

  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const [hasOverflow, setHasOverflow] = React.useState(false);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

  const updateScrollState = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const overflow = el.scrollWidth > el.clientWidth + 2;
    setHasOverflow(overflow);
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  React.useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;

    el.addEventListener('scroll', updateScrollState, { passive: true });
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollState) : null;
    observer?.observe(el);
    window.addEventListener('resize', updateScrollState);

    return () => {
      el.removeEventListener('scroll', updateScrollState);
      observer?.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [tabs.length, activeTabId, updateScrollState]);

  // Smoothly center the active tab inside the horizontal strip without shifting the page viewport
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el || !activeTabId) return;

    const centerActiveTab = () => {
      const activeEl = el.querySelector<HTMLElement>(`[data-tab-id="${CSS.escape(activeTabId)}"]`);
      if (activeEl) {
        const containerRect = el.getBoundingClientRect();
        const tabRect = activeEl.getBoundingClientRect();
        const currentOffset = tabRect.left - containerRect.left;
        const desiredLeft = el.scrollLeft + currentOffset - (containerRect.width - tabRect.width) / 2;
        el.scrollTo({
          left: Math.max(0, desiredLeft),
          behavior: 'smooth',
        });
      }
      updateScrollState();
    };

    const raf = window.requestAnimationFrame(centerActiveTab);
    const timer = window.setTimeout(centerActiveTab, 220);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [activeTabId, tabs.length, updateScrollState]);

  const scrollTabs = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(150, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction === 'left' ? -step : step, behavior: 'smooth' });
  };

  return (
    <div className="w-full select-none px-2 py-2 md:bg-muted/50 md:border-b md:border-border md:px-2 md:py-0 md:pt-1.5">
      {/* Mobile: Floating Pill Navigation Bar | Desktop: Full Horizontal Tab Bar */}
      <div className="flex w-full items-center justify-between gap-1 rounded-full border border-border bg-card px-1.5 py-1 shadow-md md:rounded-none md:border-0 md:bg-transparent md:px-0 md:py-0 md:shadow-none">
        {/* Scrollable Tab Area with transparent circular arrow overlays */}
        <div className="relative flex min-w-0 flex-1 items-center">
          {/* Left Circular Transparent Scroll Arrow */}
          {hasOverflow && (
            <button
              type="button"
              onClick={() => scrollTabs('left')}
              disabled={!canScrollLeft}
              aria-label="Geser tab ke kiri"
              title="Geser tab ke kiri"
              className={cn(
                'inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-transparent text-foreground/75 transition-all duration-200 md:mb-1',
                canScrollLeft
                  ? 'opacity-90 hover:bg-muted/60 hover:text-primary cursor-pointer'
                  : 'opacity-20 cursor-default pointer-events-none'
              )}
            >
              <ChevronLeft className="size-4" />
            </button>
          )}

          {/* Soft Fade Edges + Hidden Scrollbar Tab Strip */}
          <div className="relative flex min-w-0 flex-1 items-center overflow-hidden">
            {hasOverflow && canScrollLeft && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 z-20 w-4 bg-gradient-to-r from-card to-transparent md:from-muted/90"
              />
            )}

            <div
              ref={scrollRef}
              className="flex flex-1 min-w-0 items-center overflow-x-auto scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              <AnimatePresence initial={false}>
                {tabs.map((tab) => {
                  const Icon = (tab.icon && IconMap[tab.icon]) || LayoutDashboard;
                  const isActive = tab.id === activeTabId;

                  return (
                    <motion.div
                      key={tab.id}
                      layout="position"
                      data-tab-id={tab.id}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      title={tab.title}
                      aria-label={tab.title}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center mr-1 text-xs sm:text-sm font-medium cursor-pointer transition-all duration-200 select-none shrink-0',
                        // Mobile: pill chips inside Floating Pill Bar | Desktop: attached browser-style top tabs
                        'rounded-full border md:rounded-b-none md:rounded-t-md md:border-b-0',
                        isActive
                          ? 'gap-1.5 px-3 py-1.5 max-w-[180px] sm:max-w-[210px] md:gap-2 md:px-3.5 md:min-w-[130px] bg-primary text-primary-foreground border-primary font-semibold shadow-xs z-10 hover:bg-primary/95'
                          : 'gap-0 px-2.5 py-1.5 md:gap-2 md:px-3.5 md:min-w-[130px] md:max-w-[210px] bg-transparent text-muted-foreground border-transparent hover:bg-primary/10 hover:text-primary'
                      )}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span
                        className={cn(
                          'truncate flex-1',
                          isActive ? 'inline-block' : 'hidden md:inline-block'
                        )}
                      >
                        {tab.title}
                      </span>

                      {/* Close Individual Tab Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTab(tab.id);
                        }}
                        className={cn(
                          'p-0.5 rounded-full md:rounded-md transition-opacity focus:outline-none focus:opacity-100',
                          isActive
                            ? 'inline-flex opacity-90 hover:opacity-100 hover:bg-primary-foreground/20 text-primary-foreground'
                            : 'hidden md:inline-flex md:opacity-0 md:group-hover:opacity-100 hover:bg-destructive/15 hover:text-destructive'
                        )}
                        title={`Tutup ${tab.title}`}
                        aria-label={`Tutup tab ${tab.title}`}
                      >
                        <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            {hasOverflow && canScrollRight && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 z-20 w-4 bg-gradient-to-l from-card to-transparent md:from-muted/90"
              />
            )}
          </div>

          {/* Right Circular Transparent Scroll Arrow */}
          {hasOverflow && (
            <button
              type="button"
              onClick={() => scrollTabs('right')}
              disabled={!canScrollRight}
              aria-label="Geser tab ke kanan"
              title="Geser tab ke kanan"
              className={cn(
                'inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-transparent text-foreground/75 transition-all duration-200 md:mb-1',
                canScrollRight
                  ? 'opacity-90 hover:bg-muted/60 hover:text-primary cursor-pointer'
                  : 'opacity-20 cursor-default pointer-events-none'
              )}
            >
              <ChevronRight className="size-4" />
            </button>
          )}
        </div>

        {/* Pinned Global Tab Actions (never hidden behind arrows, separated by | ) */}
        {canCloseTabs && (
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1 border-l border-border pl-1.5 ml-0.5 md:mb-1">
            {isOverSoftLimit && (
              <span
                className={cn(
                  'inline-flex items-center rounded-full md:rounded-md border px-1.5 py-0.5 text-[10px] sm:text-[11px] font-semibold tabular-nums whitespace-nowrap',
                  isOverHighLimit
                    ? 'border-destructive/40 bg-destructive/10 text-destructive'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                )}
                title={`${tabs.length} tab terbuka. Tutup tab yang tidak digunakan agar tetap rapi.`}
              >
                {tabs.length}
                <span className="hidden sm:inline">&nbsp;tab</span>
              </span>
            )}

            {tabs.length > 1 && (
              <button
                type="button"
                onClick={() => activeTabId && closeOtherTabs(activeTabId)}
                className="group relative flex h-7 items-center rounded-full px-1.5 sm:px-2 text-muted-foreground transition-all duration-300 ease-out hover:bg-primary/10 hover:text-primary select-none overflow-hidden cursor-pointer md:rounded-md"
                title="Tutup tab lainnya"
                aria-label="Tutup tab lainnya"
              >
                <CopyX className="size-3.5 shrink-0 transition-transform duration-300 group-hover:scale-110" />
                <span className="hidden md:inline-block overflow-hidden whitespace-nowrap text-xs font-medium transition-all duration-300 ease-out transform max-w-0 opacity-0 -translate-x-1 group-hover:max-w-[130px] group-hover:opacity-100 group-hover:ml-1.5 group-hover:translate-x-0">
                  Tutup Tab Lainnya
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={closeAllTabs}
              className="group relative flex h-7 items-center rounded-full px-1.5 sm:px-2 text-muted-foreground transition-all duration-300 ease-out hover:bg-destructive/10 hover:text-destructive select-none overflow-hidden cursor-pointer md:rounded-md"
              title="Tutup semua tab yang sedang terbuka"
              aria-label="Tutup semua tab"
            >
              <XCircle className="size-3.5 shrink-0 transition-transform duration-300 group-hover:scale-110" />
              <span className="hidden md:inline-block overflow-hidden whitespace-nowrap text-xs font-medium transition-all duration-300 ease-out transform max-w-0 opacity-0 -translate-x-1 group-hover:max-w-[100px] group-hover:opacity-100 group-hover:ml-1.5 group-hover:translate-x-0">
                Tutup Semua
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
