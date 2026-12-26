'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  FileQuestion,
  Info,
  Layers,
  ListTree,
  Lock,
  LockOpen,
  Video,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AccessStatus } from '@/types/workspace';

export interface LearningPathComponentLike {
  id?: number;
  code: string;
  name: string;
  label?: string | null;
  handler_template?: string | null;
  handler_key?: string | null;
  icon?: string | null;
  is_enabled?: boolean;
  sort_order?: number;
  configuration?: Record<string, unknown> | null;
}

export interface LearningPathLockState {
  locked: boolean;
  badgeText: string;
  reason: string;
}

export interface LearningPathGroup<T extends LearningPathComponentLike = LearningPathComponentLike> {
  key: string;
  slugId: string;
  title: string;
  order: number;
  items: T[];
  unlockedCount: number;
  lockedCount: number;
  allUnlocked: boolean;
  allLocked: boolean;
}

export function getComponentIcon(icon?: string | null, code?: string | null) {
  const key = (icon ?? '').toLowerCase();
  switch (key) {
    case 'bookopen':
      return BookOpen;
    case 'filequestion':
      return FileQuestion;
    case 'video':
      return Video;
    case 'award':
      return Award;
    case 'info':
      return Info;
    case 'externallink':
      return ExternalLink;
    case 'clipboardcheck':
      return ClipboardCheck;
    case 'calendarclock':
      return CalendarClock;
    default:
      break;
  }

  switch ((code ?? '').toLowerCase()) {
    case 'material':
      return BookOpen;
    case 'assessment':
      return FileQuestion;
    case 'meeting':
      return Video;
    case 'certificate':
      return Award;
    default:
      return Layers;
  }
}

export function getTemplateLabel(component: LearningPathComponentLike): string {
  const template = component.handler_template;
  if (!template) return component.name;
  switch (template) {
    case 'INFORMATION':
      return 'Informasi & Panduan';
    case 'EXTERNAL_LINK':
      return 'Tautan Eksternal';
    case 'FILE_DOWNLOAD':
      return 'Unduhan Modul';
    case 'EMBEDDED_PAGE':
      return 'Halaman Terintegrasi';
    case 'VIDEO':
      return 'Video / Kelas Live';
    case 'FORM':
      return 'Formulir';
    case 'IFRAME':
      return 'Modul Interaktif';
    case 'NATIVE':
      return 'Fitur Terpadu';
    default:
      return component.name;
  }
}

export function isItemFreeAccess(
  component: LearningPathComponentLike,
  isFreeProgram: boolean
): boolean {
  if (isFreeProgram) return true;
  const cfg = component.configuration ?? {};
  return cfg.is_free_access === true;
}

export function resolveComponentLockState(
  component: LearningPathComponentLike,
  options: {
    mode: 'preview' | 'workspace';
    isFreeProgram?: boolean;
    accessStatus?: AccessStatus;
    hasNextSession?: boolean;
    hasCertificate?: boolean;
  }
): LearningPathLockState {
  const {
    mode,
    isFreeProgram = false,
    accessStatus = 'ACTIVE',
    hasNextSession = false,
    hasCertificate = false,
  } = options;

  const isFree = isItemFreeAccess(component, isFreeProgram);

  if (mode === 'preview') {
    if (isFree) {
      return {
        locked: false,
        badgeText: 'Akses Gratis',
        reason: 'Dapat diakses sebagai pengenalan program sebelum checkout.',
      };
    }
    return {
      locked: true,
      badgeText: 'Perlu Enroll',
      reason: 'Daftar atau selesaikan checkout untuk membuka komponen ini.',
    };
  }

  // Workspace mode (after checkout / enrollment)
  if (accessStatus === 'WAITING') {
    if (isFree) {
      return {
        locked: false,
        badgeText: 'Akses Awal',
        reason: 'Dapat diakses sambil menunggu aktivasi penuh enrollment.',
      };
    }
    return {
      locked: true,
      badgeText: 'Menunggu Aktivasi',
      reason: 'Enrollment Anda masih berstatus menunggu aktivasi atau pembayaran.',
    };
  }

  if (accessStatus === 'EXPIRED' || accessStatus === 'SUSPENDED' || accessStatus === 'REVOKED') {
    return {
      locked: true,
      badgeText: 'Akses Tidak Aktif',
      reason: 'Status enrollment Anda saat ini tidak aktif untuk membuka komponen ini.',
    };
  }

  // ACTIVE or COMPLETED enrollment
  if (component.code === 'certificate' && !hasCertificate) {
    return {
      locked: true,
      badgeText: 'Belum Memenuhi Syarat',
      reason: 'Selesaikan evaluasi CBT dan syarat kehadiran untuk menerbitkan sertifikat.',
    };
  }

  if (component.code === 'meeting' && !hasNextSession) {
    return {
      locked: true,
      badgeText: 'Belum Terjadwal',
      reason: 'Belum ada sesi kelas live terjadwal untuk enrollment ini.',
    };
  }

  return {
    locked: false,
    badgeText: 'Terbuka',
    reason: 'Siap diakses.',
  };
}

function toSlugId(value: string, index: number): string {
  const clean = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `learning-path-${index + 1}-${clean || 'group'}`;
}

export function groupComponentsIntoLearningPaths<T extends LearningPathComponentLike>(
  components: T[],
  options: {
    mode?: 'preview' | 'workspace';
    isFreeProgram?: boolean;
    accessStatus?: AccessStatus;
    hasNextSession?: boolean;
    hasCertificate?: boolean;
  } = {}
): LearningPathGroup<T>[] {
  const mode = options.mode ?? 'preview';
  const sorted = [...components]
    .filter((c) => c.is_enabled !== false)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const map = new Map<
    string,
    { key: string; title: string; order: number; items: T[]; unlockedCount: number; lockedCount: number }
  >();

  sorted.forEach((component, idx) => {
    const cfg = component.configuration ?? {};
    const rawPath =
      typeof cfg.learning_path === 'string' && cfg.learning_path.trim().length > 0
        ? cfg.learning_path.trim()
        : idx < 2
          ? 'Learning Path 1 · Pengenalan & Fondasi'
          : 'Learning Path 2 · Modul & Evaluasi';
    const rawOrder =
      typeof cfg.learning_path_order === 'number'
        ? cfg.learning_path_order
        : idx < 2
          ? 1
          : 2;

    const lockState = resolveComponentLockState(component, {
      mode,
      isFreeProgram: options.isFreeProgram,
      accessStatus: options.accessStatus,
      hasNextSession: options.hasNextSession,
      hasCertificate: options.hasCertificate,
    });

    const existing = map.get(rawPath);
    if (existing) {
      existing.items.push(component);
      if (lockState.locked) existing.lockedCount += 1;
      else existing.unlockedCount += 1;
    } else {
      map.set(rawPath, {
        key: rawPath,
        title: rawPath,
        order: rawOrder,
        items: [component],
        unlockedCount: lockState.locked ? 0 : 1,
        lockedCount: lockState.locked ? 1 : 0,
      });
    }
  });

  return Array.from(map.values())
    .sort((a, b) => a.order - b.order)
    .map((group, idx) => ({
      ...group,
      slugId: toSlugId(group.key, idx),
      allUnlocked: group.lockedCount === 0,
      allLocked: group.unlockedCount === 0,
    }));
}

export interface LearningPathNavSection {
  id: string;
  label: string;
  description?: string;
}

interface ProgramLearningPathViewProps<T extends LearningPathComponentLike> {
  components: T[];
  mode: 'preview' | 'workspace';
  isFreeProgram?: boolean;
  accessStatus?: AccessStatus;
  hasNextSession?: boolean;
  hasCertificate?: boolean;
  heading?: string;
  subheading?: string;
  emptyMessage?: string;
  extraSections?: LearningPathNavSection[];
  sideHeaderContent?: ReactNode;
  renderComponentActions?: (item: T, lockState: LearningPathLockState) => ReactNode;
  renderComponentExpandedBody?: (item: T, lockState: LearningPathLockState) => ReactNode;
  onLockedComponentClick?: (item: T, lockState: LearningPathLockState) => void;
  defaultExpandAll?: boolean;
}

export function ProgramLearningPathView<T extends LearningPathComponentLike>({
  components,
  mode,
  isFreeProgram = false,
  accessStatus = 'ACTIVE',
  hasNextSession = false,
  hasCertificate = false,
  heading = 'Learning Path & Komponen',
  subheading,
  emptyMessage = 'Komponen program belum tersedia.',
  extraSections = [],
  sideHeaderContent,
  renderComponentActions,
  renderComponentExpandedBody,
  onLockedComponentClick,
  defaultExpandAll = false,
}: ProgramLearningPathViewProps<T>) {
  const learningPaths = useMemo(
    () =>
      groupComponentsIntoLearningPaths(components, {
        mode,
        isFreeProgram,
        accessStatus,
        hasNextSession,
        hasCertificate,
      }),
    [components, mode, isFreeProgram, accessStatus, hasNextSession, hasCertificate]
  );

  const totalComponents = useMemo(
    () => learningPaths.reduce((acc, g) => acc + g.items.length, 0),
    [learningPaths]
  );

  const totalUnlocked = useMemo(
    () => learningPaths.reduce((acc, g) => acc + g.unlockedCount, 0),
    [learningPaths]
  );

  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
  const [dockExpandedKeys, setDockExpandedKeys] = useState<string[]>([]);
  const [activePathKey, setActivePathKey] = useState<string>('');
  const [highlightedComponentKey, setHighlightedComponentKey] = useState<string | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const pathRefs = useRef<Record<string, HTMLElement | null>>({});
  const componentRefs = useRef<Record<string, HTMLElement | null>>({});
  const highlightTimerRef = useRef<number | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  // Close mobile/tablet floating dock on outside click or Escape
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

  // Initialize expanded paths (expand all if requested, else expand first path)
  useEffect(() => {
    if (learningPaths.length === 0) return;
    setExpandedKeys((prev) => {
      if (prev.length > 0 && prev.some((k) => learningPaths.some((p) => p.key === k))) {
        return prev;
      }
      return defaultExpandAll ? learningPaths.map((p) => p.key) : [learningPaths[0].key];
    });
    setActivePathKey((prev) =>
      prev && learningPaths.some((p) => p.key === prev) ? prev : learningPaths[0].key
    );
  }, [learningPaths, defaultExpandAll]);

  // Scroll-spy for sticky side TOC & mobile pill navigation
  useEffect(() => {
    if (learningPaths.length === 0 || typeof window === 'undefined') return;

    const handleScroll = () => {
      const threshold = 160;
      let currentKey = learningPaths[0].key;
      for (const path of learningPaths) {
        const el = pathRefs.current[path.key];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= threshold) {
          currentKey = path.key;
        }
      }
      setActivePathKey(currentKey);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [learningPaths]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  // Auto-expand active path inside mobile dock when opened
  useEffect(() => {
    if (dockOpen && activePathKey) {
      setDockExpandedKeys((prev) =>
        prev.includes(activePathKey) ? prev : [...prev, activePathKey]
      );
    }
  }, [dockOpen, activePathKey]);

  const togglePath = (key: string) => {
    setExpandedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const toggleDockPath = (key: string) => {
    setDockExpandedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const getComponentDomKey = (pathKey: string, component: T, idx: number) =>
    `${pathKey}::${component.id ?? `${component.code}-${idx}`}`;

  const jumpToComponent = (path: LearningPathGroup<T>, component: T, idx: number) => {
    const domKey = getComponentDomKey(path.key, component, idx);
    setActivePathKey(path.key);
    setDockOpen(false);
    setExpandedKeys((prev) => (prev.includes(path.key) ? prev : [...prev, path.key]));
    setHighlightedComponentKey(domKey);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedComponentKey(null);
    }, 1800);
    window.setTimeout(() => {
      const el = componentRefs.current[domKey];
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 140);
  };

  const allExpanded =
    learningPaths.length > 0 && expandedKeys.length === learningPaths.length;

  const toggleAllPaths = () => {
    if (allExpanded) {
      setExpandedKeys([]);
    } else {
      setExpandedKeys(learningPaths.map((p) => p.key));
    }
  };

  const jumpToPath = (path: LearningPathGroup<T>) => {
    setActivePathKey(path.key);
    setDockOpen(false);
    setExpandedKeys((prev) => (prev.includes(path.key) ? prev : [...prev, path.key]));
    window.setTimeout(() => {
      const el = pathRefs.current[path.key];
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 40);
  };

  const jumpToSection = (sectionId: string) => {
    setDockOpen(false);
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 40);
  };

  if (learningPaths.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
        <BookOpen className="mx-auto mb-3 size-8 text-muted-foreground/60" />
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  const activePathIndex = Math.max(
    0,
    learningPaths.findIndex((p) => p.key === activePathKey)
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:items-start lg:gap-8">
      {/* Desktop Sticky Side Table of Contents */}
      <aside
        aria-label="Navigasi Learning Path"
        className="hidden lg:sticky lg:top-24 lg:block lg:self-start"
      >
        <div className="overflow-hidden rounded-2xl border border-border bg-card/90 backdrop-blur-sm">
          <div className="border-b border-border/80 px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Daftar Learning Path
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {totalUnlocked}/{totalComponents} komponen terbuka
            </p>
          </div>

          <nav className="space-y-1 p-2">
            {extraSections.length > 0 && (
              <div className="mb-1.5 border-b border-border/70 pb-1.5">
                {extraSections.map((sec) => (
                  <button
                    key={`desktop-sec-${sec.id}`}
                    type="button"
                    onClick={() => jumpToSection(sec.id)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                  >
                    <span className="size-1.5 shrink-0 rounded-full bg-border" />
                    <span className="truncate">{sec.label}</span>
                  </button>
                ))}
              </div>
            )}

            {learningPaths.map((path, idx) => {
              const isActive = activePathKey === path.key;
              const StatusIcon = path.allLocked ? Lock : path.allUnlocked ? LockOpen : Lock;
              return (
                <button
                  key={path.key}
                  type="button"
                  onClick={() => jumpToPath(path)}
                  className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    isActive
                      ? 'bg-primary/10 text-foreground'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold tabular-nums ${
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`line-clamp-2 text-xs leading-snug ${
                        isActive ? 'font-semibold text-foreground' : 'font-medium'
                      }`}
                    >
                      {path.title.replace(/^Learning Path\s*\d+\s*·\s*/i, '')}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground tabular-nums">
                      <StatusIcon
                        className={`size-3 shrink-0 ${
                          path.allUnlocked
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600/80 dark:text-amber-400/80'
                        }`}
                      />
                      <span>
                        {path.unlockedCount}/{path.items.length} terbuka
                      </span>
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>

          {sideHeaderContent && (
            <div className="border-t border-border/80 p-3">{sideHeaderContent}</div>
          )}
        </div>
      </aside>

      {/* Main Column: Collapsible Learning Paths */}
      <div className="min-w-0 space-y-4">
        {/* Section Heading + Expand/Collapse All */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            {subheading && (
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                {subheading}
              </p>
            )}
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {heading}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums sm:text-sm">
              {learningPaths.length} learning path · {totalUnlocked} dari {totalComponents} komponen
              terbuka
            </p>
          </div>
          <button
            type="button"
            onClick={toggleAllPaths}
            className="text-xs font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
          >
            {allExpanded ? 'Tutup semua' : 'Buka semua'}
          </button>
        </div>

        {/* Collapsible Learning Path Accordions */}
        <div className="space-y-3">
          {learningPaths.map((path) => {
            const isExpanded = expandedKeys.includes(path.key);
            const HeaderLockIcon = path.allUnlocked ? LockOpen : Lock;
            const headerStatusLabel = path.allUnlocked
              ? mode === 'preview'
                ? 'Akses Gratis'
                : 'Semua Terbuka'
              : path.allLocked
                ? mode === 'preview'
                  ? 'Perlu Enroll'
                  : 'Terkunci'
                : `${path.unlockedCount}/${path.items.length} Terbuka`;

            return (
              <section
                key={path.key}
                id={path.slugId}
                ref={(el) => {
                  pathRefs.current[path.key] = el;
                }}
                className="scroll-mt-28 overflow-hidden rounded-2xl border border-border bg-card"
              >
                <button
                  type="button"
                  onClick={() => togglePath(path.key)}
                  aria-expanded={isExpanded}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 sm:py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                        path.allUnlocked
                          ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-secondary text-muted-foreground'
                      }`}
                      title={headerStatusLabel}
                    >
                      <HeaderLockIcon className="size-4" />
                    </span>

                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-foreground sm:text-base">
                        {path.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {path.items.length} komponen
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            path.allUnlocked
                              ? 'font-medium text-emerald-700 dark:text-emerald-400'
                              : ''
                          }
                        >
                          {headerStatusLabel}
                        </span>
                      </p>
                    </div>
                  </div>

                  <ChevronDown
                    className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      key={`${path.key}-body`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <ul className="divide-y divide-border/80 border-t border-border/80 bg-background/40">
                        {path.items.map((component, idx) => {
                          const Icon = getComponentIcon(component.icon, component.code);
                          const lockState = resolveComponentLockState(component, {
                            mode,
                            isFreeProgram,
                            accessStatus,
                            hasNextSession,
                            hasCertificate,
                          });
                          const ItemLockIcon = lockState.locked ? Lock : LockOpen;
                          const title = component.label?.trim() || component.name;
                          const actionsNode = renderComponentActions?.(component, lockState);
                          const expandedBodyNode = renderComponentExpandedBody?.(
                            component,
                            lockState
                          );

                          const domKey = getComponentDomKey(path.key, component, idx);
                          const isHighlighted = highlightedComponentKey === domKey;

                          return (
                            <li
                              key={component.id ?? `${component.code}-${idx}`}
                              id={`lp-comp-${component.id ?? `${path.order}-${component.code}-${idx}`}`}
                              ref={(el) => {
                                componentRefs.current[domKey] = el;
                              }}
                              className={`scroll-mt-28 px-4 py-3.5 transition-colors duration-300 sm:px-5 ${
                                isHighlighted ? 'bg-primary/8 ring-2 ring-inset ring-primary/35' : ''
                              }`}
                            >
                              <div
                                className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                                  mode === 'preview' && lockState.locked && onLockedComponentClick
                                    ? 'cursor-pointer'
                                    : ''
                                }`}
                                onClick={
                                  mode === 'preview' && lockState.locked && onLockedComponentClick
                                    ? () => onLockedComponentClick(component, lockState)
                                    : undefined
                                }
                              >
                                <div className="flex min-w-0 items-start gap-3 sm:items-center">
                                  <span
                                    className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                                      lockState.locked
                                        ? 'bg-muted text-muted-foreground'
                                        : 'bg-primary/10 text-primary'
                                    }`}
                                  >
                                    <Icon className="size-4" />
                                  </span>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p
                                        className={`text-sm font-medium ${
                                          lockState.locked
                                            ? 'text-muted-foreground'
                                            : 'text-foreground'
                                        }`}
                                      >
                                        {title}
                                      </p>
                                      <Badge
                                        variant="outline"
                                        className={`inline-flex items-center gap-1 px-1.5 py-0 text-[10px] font-medium ${
                                          lockState.locked
                                            ? 'border-border bg-muted/60 text-muted-foreground'
                                            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                        }`}
                                      >
                                        <ItemLockIcon className="size-2.5" />
                                        <span>{lockState.badgeText}</span>
                                      </Badge>
                                    </div>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                      {lockState.locked
                                        ? `${getTemplateLabel(component)} · ${lockState.reason}`
                                        : getTemplateLabel(component)}
                                    </p>
                                  </div>
                                </div>

                                {actionsNode && (
                                  <div className="flex shrink-0 items-center gap-2 pl-12 sm:pl-0">
                                    {actionsNode}
                                  </div>
                                )}
                              </div>

                              {expandedBodyNode && (
                                <div className="mt-3.5 pl-0 sm:pl-12">{expandedBodyNode}</div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            );
          })}
        </div>
      </div>

      {/* Mobile & Tablet Bottom-Left Floating Dock Panel (consistent with /programs, /orders, /wallet, /workspace) */}
      <AnimatePresence>
        {dockOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] lg:hidden"
            aria-hidden="true"
            onClick={() => setDockOpen(false)}
          />
        )}
      </AnimatePresence>

      <div
        ref={dockRef}
        aria-label="Panel navigasi bagian & Learning Path"
        className="fixed bottom-[76px] left-3 z-40 lg:hidden"
      >
        <AnimatePresence>
          {dockOpen && (
            <motion.div
              key="lp-mobile-dock-panel"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-full left-0 mb-3 flex max-h-[68vh] w-[calc(100vw-24px)] max-w-[340px] flex-col overflow-hidden rounded-2xl border border-border bg-card/98 shadow-2xl backdrop-blur-md"
            >
              {/* Panel Header */}
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ListTree className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold leading-tight text-foreground">
                      Navigasi Program
                    </h3>
                    <p className="truncate text-[11px] leading-tight text-muted-foreground tabular-nums">
                      {totalUnlocked}/{totalComponents} komponen terbuka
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

              {/* Panel Body */}
              <div className="space-y-3 overflow-y-auto p-3">
                {extraSections.length > 0 && (
                  <div>
                    <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Bagian Halaman
                    </p>
                    <div className="space-y-1">
                      {extraSections.map((sec) => (
                        <button
                          key={`mobile-sec-${sec.id}`}
                          type="button"
                          onClick={() => jumpToSection(sec.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-left transition-colors hover:bg-muted/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-foreground">
                              {sec.label}
                            </p>
                            {sec.description && (
                              <p className="truncate text-[10px] text-muted-foreground">
                                {sec.description}
                              </p>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Learning Path
                  </p>
                  <div className="space-y-1.5">
                    {learningPaths.map((path, idx) => {
                      const isActive = activePathKey === path.key;
                      const isDockExpanded = dockExpandedKeys.includes(path.key);
                      const StatusIcon = path.allLocked
                        ? Lock
                        : path.allUnlocked
                          ? LockOpen
                          : Lock;
                      const shortTitle = path.title.replace(/^Learning Path\s*\d+\s*·\s*/i, '');
                      return (
                        <div
                          key={`mobile-lp-${path.key}`}
                          className={`overflow-hidden rounded-xl border transition-colors ${
                            isActive
                              ? 'border-primary/30 bg-primary/5'
                              : 'border-border/60 bg-background/50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleDockPath(path.key)}
                            aria-expanded={isDockExpanded}
                            className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                          >
                            <span
                              className={`flex size-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold tabular-nums ${
                                isActive
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`truncate text-xs ${
                                  isActive ? 'font-semibold text-foreground' : 'font-medium'
                                }`}
                              >
                                {shortTitle}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground tabular-nums">
                                <StatusIcon
                                  className={`size-3 shrink-0 ${
                                    path.allUnlocked
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-amber-600/80 dark:text-amber-400/80'
                                  }`}
                                />
                                <span>
                                  {path.unlockedCount}/{path.items.length} terbuka
                                </span>
                              </p>
                            </div>
                            <ChevronDown
                              className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                                isDockExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          <AnimatePresence initial={false}>
                            {isDockExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                className="overflow-hidden border-t border-border/60 bg-card/80"
                              >
                                <ul className="divide-y divide-border/50 p-1.5">
                                  {path.items.map((component, compIdx) => {
                                    const CompIcon = getComponentIcon(component.icon, component.code);
                                    const lockState = resolveComponentLockState(component, {
                                      mode,
                                      isFreeProgram,
                                      accessStatus,
                                      hasNextSession,
                                      hasCertificate,
                                    });
                                    const CompLockIcon = lockState.locked ? Lock : LockOpen;
                                    const compTitle = component.label?.trim() || component.name;
                                    return (
                                      <li
                                        key={`dock-comp-${path.key}-${component.id ?? compIdx}`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => jumpToComponent(path, component, compIdx)}
                                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/70"
                                        >
                                          <CompIcon
                                            className={`size-3.5 shrink-0 ${
                                              lockState.locked
                                                ? 'text-muted-foreground/70'
                                                : 'text-primary'
                                            }`}
                                          />
                                          <span
                                            className={`min-w-0 flex-1 truncate text-[11px] ${
                                              lockState.locked
                                                ? 'text-muted-foreground'
                                                : 'font-medium text-foreground'
                                            }`}
                                          >
                                            {compTitle}
                                          </span>
                                          <CompLockIcon
                                            className={`size-3 shrink-0 ${
                                              lockState.locked
                                                ? 'text-muted-foreground/60'
                                                : 'text-emerald-600 dark:text-emerald-400'
                                            }`}
                                          />
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {sideHeaderContent && (
                <div
                  className="border-t border-border p-3"
                  onClick={() => setDockOpen(false)}
                >
                  {sideHeaderContent}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom-Left Floating Dock Trigger */}
        <div className="flex flex-col items-stretch gap-1 rounded-2xl border border-border/90 bg-card/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-expanded={dockOpen}
            aria-label="Buka navigasi Learning Path"
            title="Navigasi Learning Path"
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
              {dockOpen ? 'Tutup' : `LP ${activePathIndex + 1}/${learningPaths.length}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
