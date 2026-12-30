'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  ArrowUpDown,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FolderOpen,
  Info,
  Layers,
  LayoutGrid,
  RefreshCw,
  RotateCcw,
  Search,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import ProtectedRoute from '@/components/ProtectedRoute';
import { getProgramPalette } from '@/components/programs/ProgramCard';
import {
  CategoryFilterContent,
  TagFilterContent,
  getGroupTone,
} from '@/components/programs/ProgramFilterGroups';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ViewToggle, type ViewMode } from '@/components/ui/view-toggle';
import { MentorWorkspaceView } from '@/components/workspace/MentorWorkspaceView';
import { ScheduleCalendarView } from '@/components/workspace/ScheduleCalendarView';
import { ScheduleWorkspaceShell } from '@/components/workspace/ScheduleWorkspaceShell';
import { apiClient } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';
import { useAuthStore } from '@/store/useAuthStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { CertificateModal } from '@/components/workspace/CertificateModal';
import type { AccessStatus, WorkspaceAccess } from '@/types/workspace';
import { WorkspaceMaterialsView } from '@/components/workspace/WorkspaceMaterialsView';
import type { ProgramTag } from '@/types/sales';

type WorkspaceTab = 'programs' | 'schedule' | 'materials';
type FloatingPanelKey = 'A' | 'B' | 'C' | null;
type StatusFilterKey = 'ALL' | 'ACTIVE' | 'WAITING' | 'COMPLETED' | 'ARCHIVED';
type SortOption =
  | 'recent_desc'
  | 'name_asc'
  | 'name_desc'
  | 'progress_desc'
  | 'progress_asc';

const PAGE_SIZE_OPTIONS = [6, 10, 12, 20, 50] as const;

const FLOATING_TABS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: typeof BookOpen;
  pillClass: string;
  inactiveClass: string;
  headerTextClass: string;
  headerBadgeClass: string;
  headerBorderClass: string;
  headerWashClass: string;
  topStripClass: string;
}> = [
  {
    id: 'programs',
    label: 'My Programs',
    icon: BookOpen,
    pillClass: 'bg-primary',
    inactiveClass: 'text-primary hover:bg-primary/10',
    headerTextClass: 'text-primary',
    headerBadgeClass: 'border-primary/30 bg-primary/12 text-primary',
    headerBorderClass: 'border-primary/25',
    headerWashClass: 'from-primary/10 via-card to-chart-2/10',
    topStripClass: 'from-primary via-chart-2 to-chart-4',
  },
  {
    id: 'schedule',
    label: 'Schedule',
    icon: CalendarDays,
    pillClass: 'bg-chart-2',
    inactiveClass: 'text-chart-2 hover:bg-chart-2/10',
    headerTextClass: 'text-chart-2',
    headerBadgeClass: 'border-chart-2/30 bg-chart-2/12 text-chart-2',
    headerBorderClass: 'border-chart-2/30',
    headerWashClass: 'from-chart-2/12 via-card to-primary/10',
    topStripClass: 'from-chart-2 via-primary to-chart-3',
  },
  {
    id: 'materials',
    label: 'Materials',
    icon: FolderOpen,
    pillClass: 'bg-chart-3',
    inactiveClass: 'text-chart-3 hover:bg-chart-3/10',
    headerTextClass: 'text-chart-3',
    headerBadgeClass: 'border-chart-3/30 bg-chart-3/12 text-chart-3',
    headerBorderClass: 'border-chart-3/30',
    headerWashClass: 'from-chart-3/12 via-card to-chart-2/10',
    topStripClass: 'from-chart-3 via-chart-2 to-primary',
  },
];

const SORT_OPTIONS: Array<{ id: SortOption; label: string }> = [
  { id: 'recent_desc', label: 'Terakhir Diakses' },
  { id: 'name_asc', label: 'Nama Program A–Z' },
  { id: 'name_desc', label: 'Nama Program Z–A' },
  { id: 'progress_desc', label: 'Progress Tertinggi' },
  { id: 'progress_asc', label: 'Progress Terendah' },
];

const STATUS_LABELS: Record<StatusFilterKey, string> = {
  ALL: 'Semua',
  ACTIVE: 'Aktif',
  WAITING: 'Menunggu',
  COMPLETED: 'Selesai',
  ARCHIVED: 'Arsip',
};

function formatDate(value?: string | null): string {
  return value
    ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(value)
      )
    : 'Belum dijadwalkan';
}

function getStatusBadgeClass(status: AccessStatus, isArchived: boolean): string {
  if (isArchived) {
    return 'border-border bg-muted text-muted-foreground';
  }
  switch (status) {
    case 'ACTIVE':
      return 'border-chart-3/35 bg-chart-3/12 text-chart-3';
    case 'WAITING':
      return 'border-chart-4/35 bg-chart-4/12 text-chart-4';
    case 'COMPLETED':
      return 'border-chart-2/35 bg-chart-2/12 text-chart-2';
    default:
      return 'border-border bg-muted text-muted-foreground';
  }
}

function getStatusText(status: AccessStatus, isArchived: boolean): string {
  if (isArchived) return 'Arsip';
  switch (status) {
    case 'ACTIVE':
      return 'Aktif';
    case 'WAITING':
      return 'Menunggu';
    case 'COMPLETED':
      return 'Selesai';
    default:
      return status;
  }
}

function matchesMode(access: WorkspaceAccess, selectedMode: string): boolean {
  const target = selectedMode.toLowerCase();
  const batchMode = String(access.batch?.mode || '').toLowerCase();
  const sessionMode = String(access.next_session?.mode || '').toLowerCase();
  const tagText = (access.program.tags || [])
    .map((t) => `${t.code} ${t.name}`.toLowerCase())
    .join(' ');

  if (target === 'daring') {
    return (
      batchMode === 'online' ||
      batchMode === 'hybrid' ||
      sessionMode === 'online' ||
      sessionMode === 'hybrid' ||
      tagText.includes('daring') ||
      tagText.includes('online')
    );
  }
  if (target === 'luring') {
    return (
      batchMode === 'offline' ||
      batchMode === 'hybrid' ||
      sessionMode === 'offline' ||
      sessionMode === 'hybrid' ||
      tagText.includes('luring') ||
      tagText.includes('offline')
    );
  }
  return true;
}

function AccessCard({
  access,
  onArchive,
  onRestore,
}: {
  access: WorkspaceAccess;
  onArchive: (id: number) => void;
  onRestore: (id: number) => void;
}) {
  const isArchived = Boolean(access.archived_at);
  const coverSrc = access.program.cover_url || access.program.thumbnail_url;
  const visibleTags = access.program.tags?.slice(0, 2) ?? [];
  const extraTagCount = Math.max(0, (access.program.tags?.length ?? 0) - visibleTags.length);
  const showCornerBadge = isArchived || access.status !== 'ACTIVE';
  const progressPct = Math.max(0, Math.min(100, Math.round(access.progress?.percent ?? 0)));
  const palette = getProgramPalette(access.program.category_type);
  const metaParts = [
    access.program.category_type,
    ...visibleTags.map((tag) => tag.name),
  ].filter((v): v is string => Boolean(v));

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="h-full"
    >
      <Card
        className={`group flex h-full flex-col overflow-hidden rounded-2xl border shadow-none transition-colors ${palette.cardSurface}`}
      >
        {/* Top category bar matching /programs */}
        <div className={`h-1 w-full shrink-0 ${palette.bar}`} aria-hidden="true" />

        {/* Program Cover matching /programs palette tone */}
        <div
          className={`relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b bg-gradient-to-br ${palette.divider} ${palette.tone}`}
        >
          <Link
            href={`/workspace/accesses/${access.id}`}
            className="block size-full"
            aria-label={`Detail program ${access.program.name}`}
          >
            {coverSrc ? (
              <img
                src={coverSrc}
                alt={access.program.name}
                referrerPolicy="no-referrer"
                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className={`grid size-full place-items-center opacity-45 transition-transform duration-300 group-hover:scale-105 ${palette.icon}`}>
                <BookOpen className="size-10" strokeWidth={1.5} />
              </div>
            )}
          </Link>

          {/* Top-left solid action icons matching /programs card tone */}
          <div className="absolute left-2.5 top-2.5 z-10 flex items-center gap-1.5">
            <Button
              asChild
              variant="secondary"
              size="icon"
              className="size-8 rounded-lg border border-border bg-card text-foreground shadow-none transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
            >
              <Link
                href={`/workspace/accesses/${access.id}`}
                title="Detail Program"
                aria-label={`Detail Program ${access.program.name}`}
              >
                <TrendingUp className="size-4" />
              </Link>
            </Button>

            {isArchived ? (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="size-8 rounded-lg border border-border bg-card text-foreground shadow-none transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                title="Pulihkan ke daftar utama"
                aria-label={`Pulihkan ${access.program.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRestore(access.id);
                }}
              >
                <RotateCcw className="size-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="size-8 rounded-lg border border-border bg-card text-muted-foreground shadow-none transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                title="Arsipkan program"
                aria-label={`Arsipkan ${access.program.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onArchive(access.id);
                }}
              >
                <Archive className="size-3.5" />
              </Button>
            )}
          </div>

          {showCornerBadge && (
            <Badge
              variant="outline"
              className={`absolute right-2.5 top-2.5 border bg-card text-[10px] font-medium ${getStatusBadgeClass(access.status, isArchived)}`}
            >
              {getStatusText(access.status, isArchived)}
            </Badge>
          )}
        </div>

        {/* Clean Card Body matching /programs colors & compact progress bar */}
        <CardContent className="flex flex-1 flex-col gap-2.5 p-4">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/workspace/accesses/${access.id}`}
              className="line-clamp-2 flex-1 text-base font-semibold leading-snug tracking-tight text-foreground transition-colors hover:text-primary"
            >
              {access.program.name}
            </Link>
          </div>

          {metaParts.length > 0 && (
            <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
              <span className={`size-1.5 shrink-0 rounded-[1px] ${palette.dot}`} aria-hidden="true" />
              <span className="truncate">
                {metaParts.join(' · ')}
                {extraTagCount > 0 ? ` · +${extraTagCount}` : ''}
              </span>
            </p>
          )}

          {/* Compact Progress Bar matching /programs category palette */}
          <div className={`mt-auto space-y-1.5 border-t pt-3 ${palette.divider}`}>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-muted-foreground">Progres belajar</span>
              <span className={`font-semibold tabular-nums ${palette.accentText}`}>
                {progressPct}%
              </span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Progres ${access.program.name}: ${progressPct}%`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${palette.bar}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {access.batch?.code && (
              <p className="truncate text-[10px] text-muted-foreground tabular-nums">
                Batch: {access.batch.code}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.article>
  );
}

export default function WorkspacePage() {
  const { isAuthenticated, user } = useAuthStore();
  const restore = useWorkspaceStore((state) => state.restore);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('programs');

  // All enrollments (active + archived) & indexed tags from API
  const [activeAccesses, setActiveAccesses] = useState<WorkspaceAccess[]>([]);
  const [archivedAccesses, setArchivedAccesses] = useState<WorkspaceAccess[]>([]);
  const [apiTags, setApiTags] = useState<ProgramTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters, sorting, pagination & view state (matching /programs, /orders, /wallet)
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('ACTIVE');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('recent_desc');
  const [view, setView] = useState<ViewMode>('grid');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(12);
  const [openPanel, setOpenPanel] = useState<FloatingPanelKey>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const floatingDockRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Sync floating sub-header hide/show behavior with TopBar scroll animation
  const [navHidden, setNavHidden] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const previous = scrollY.getPrevious() || 0;
    if (latest > previous && latest > 150) {
      setNavHidden(true);
    } else {
      setNavHidden(false);
    }
  });

  // Read optional initial tab from URL query (?tab=programs|schedule|materials)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (tabParam === 'programs' || tabParam === 'schedule' || tabParam === 'materials') {
      setActiveTab(tabParam);
    }
  }, []);

  const fetchAllData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [activeRes, archivedRes, tagRes] = await Promise.allSettled([
        apiClient.workspace.list({
          archived: 0,
          page: 1,
          per_page: 200,
          sort_by: 'last_accessed_at',
          sort_dir: 'desc',
        }),
        apiClient.workspace.list({
          archived: 1,
          page: 1,
          per_page: 200,
          sort_by: 'last_accessed_at',
          sort_dir: 'desc',
        }),
        apiClient.sales.getProgramTags(),
      ]);

      if (activeRes.status === 'fulfilled' && activeRes.value?.data?.data) {
        setActiveAccesses(activeRes.value.data.data);
      } else if (activeRes.status === 'rejected') {
        setError('Gagal memuat daftar program Workspace.');
      }

      if (archivedRes.status === 'fulfilled' && archivedRes.value?.data?.data) {
        setArchivedAccesses(archivedRes.value.data.data);
      }

      if (tagRes.status === 'fulfilled' && Array.isArray(tagRes.value?.data)) {
        setApiTags(tagRes.value.data);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void fetchAllData();
  }, [fetchAllData]);

  // Auto-focus search when Panel A opens
  useEffect(() => {
    if (openPanel === 'A') {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 80);
      return () => window.clearTimeout(id);
    }
  }, [openPanel]);

  // Close floating panel on outside pointer or Escape
  useEffect(() => {
    if (!openPanel) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (floatingDockRef.current && !floatingDockRef.current.contains(event.target as Node)) {
        setOpenPanel(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenPanel(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPanel]);

  // Combine database tags with any tags attached to enrollments
  const combinedTags = useMemo<ProgramTag[]>(() => {
    const map = new Map<string, ProgramTag>();
    apiTags.forEach((t) => {
      map.set(t.code, t);
    });
    let syntheticId = 10000;
    [...activeAccesses, ...archivedAccesses].forEach((acc) => {
      (acc.program.tags || []).forEach((t) => {
        if (!map.has(t.code)) {
          syntheticId += 1;
          map.set(t.code, {
            id: t.id ?? syntheticId,
            code: t.code,
            name: t.name,
            group: t.group ?? null,
          });
        }
      });
    });
    return Array.from(map.values());
  }, [apiTags, activeAccesses, archivedAccesses]);

  const activeTagObj = useMemo(
    () => (selectedTag ? combinedTags.find((t) => t.code === selectedTag) ?? null : null),
    [combinedTags, selectedTag]
  );

  // Live counts for Status & Archive inside the floating panel
  const statusCounts = useMemo(() => {
    return {
      ALL: activeAccesses.length,
      ACTIVE: activeAccesses.filter((a) => a.status === 'ACTIVE').length,
      WAITING: activeAccesses.filter((a) => a.status === 'WAITING').length,
      COMPLETED: activeAccesses.filter((a) => a.status === 'COMPLETED').length,
      ARCHIVED: archivedAccesses.length,
    };
  }, [activeAccesses, archivedAccesses]);

  const normalizedSearch = search.trim().toLocaleLowerCase('id-ID');

  const filteredAndSorted = useMemo(() => {
    const pool = statusFilter === 'ARCHIVED' ? archivedAccesses : activeAccesses;

    const filtered = pool.filter((access) => {
      if (statusFilter !== 'ALL' && statusFilter !== 'ARCHIVED' && access.status !== statusFilter) {
        return false;
      }
      if (
        selectedCategory &&
        String(access.program.category_type || '').toLowerCase() !== selectedCategory.toLowerCase()
      ) {
        return false;
      }
      if (selectedMode && !matchesMode(access, selectedMode)) {
        return false;
      }
      if (selectedTag && !access.program.tags?.some((t) => t.code === selectedTag)) {
        return false;
      }
      if (!normalizedSearch) return true;
      const haystacks = [
        access.program.name,
        access.program.short_description || '',
        access.program.category_type || '',
        access.batch?.name || '',
        access.batch?.code || '',
        access.next_session?.title || '',
        ...(access.program.tags?.map((t) => `${t.name} ${t.code}`) || []),
      ];
      return haystacks.some((h) => h.toLocaleLowerCase('id-ID').includes(normalizedSearch));
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.program.name.localeCompare(b.program.name, 'id-ID');
        case 'name_desc':
          return b.program.name.localeCompare(a.program.name, 'id-ID');
        case 'progress_desc':
          return b.progress.percent - a.progress.percent;
        case 'progress_asc':
          return a.progress.percent - b.progress.percent;
        case 'recent_desc':
        default: {
          const ta = new Date(a.last_accessed_at || a.activated_at || 0).getTime();
          const tb = new Date(b.last_accessed_at || b.activated_at || 0).getTime();
          return tb - ta;
        }
      }
    });
  }, [
    activeAccesses,
    archivedAccesses,
    statusFilter,
    selectedCategory,
    selectedMode,
    selectedTag,
    normalizedSearch,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, filteredAndSorted.length);
  const paginatedAccesses = filteredAndSorted.slice(startIndex, endIndex);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, selectedCategory, selectedMode, selectedTag, sortBy, perPage]);

  const visiblePageNumbers = useMemo(() => {
    const pages: number[] = [];
    const windowStart = Math.max(1, safePage - 2);
    const windowEnd = Math.min(totalPages, windowStart + 4);
    for (let p = windowStart; p <= windowEnd; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [safePage, totalPages]);

  const searchActive = Boolean(search.trim());
  const categoryPanelActiveCount =
    (statusFilter !== 'ACTIVE' ? 1 : 0) +
    (selectedCategory ? 1 : 0) +
    (selectedMode ? 1 : 0);
  const tagActiveCount = selectedTag ? 1 : 0;
  const hasAnyFilter =
    searchActive ||
    statusFilter !== 'ACTIVE' ||
    Boolean(selectedCategory) ||
    Boolean(selectedMode) ||
    Boolean(selectedTag) ||
    sortBy !== 'recent_desc';

  const resetAllFilters = () => {
    setSearch('');
    setStatusFilter('ACTIVE');
    setSelectedCategory(null);
    setSelectedMode(null);
    setSelectedTag(null);
    setSortBy('recent_desc');
    setOpenPanel(null);
  };

  const toggleColumnSort = (column: 'name' | 'progress') => {
    setSortBy((prev) => {
      if (column === 'name') return prev === 'name_asc' ? 'name_desc' : 'name_asc';
      return prev === 'progress_desc' ? 'progress_asc' : 'progress_desc';
    });
  };

  const renderSortIcon = (column: 'name' | 'progress') => {
    const isAsc =
      (column === 'name' && sortBy === 'name_asc') ||
      (column === 'progress' && sortBy === 'progress_asc');
    const isDesc =
      (column === 'name' && sortBy === 'name_desc') ||
      (column === 'progress' && sortBy === 'progress_desc');
    if (isAsc) return <ChevronUp className="size-3.5 text-primary" />;
    if (isDesc) return <ChevronDown className="size-3.5 text-primary" />;
    return <ArrowUpDown className="size-3 opacity-50" />;
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    setPage(clamped);
    if (resultsRef.current) {
      const top = resultsRef.current.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const handleTabChange = (nextTab: WorkspaceTab) => {
    setActiveTab(nextTab);
    setOpenPanel(null);
    setNavHidden(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleArchive = async (id: number) => {
    try {
      await apiClient.workspace.archive(id);
      alertActions.success(
        'Kartu diarsipkan',
        'Entitlement tetap aktif dan dapat dipulihkan kapan saja.'
      );
      void fetchAllData();
    } catch {
      alertActions.error('Gagal mengarsipkan', 'Kartu Workspace tidak dapat diarsipkan.');
    }
  };

  const handleRestore = async (id: number) => {
    try {
      await restore(id);
      alertActions.success('Kartu dipulihkan', 'Enrollment kembali tampil di Workspace utama.');
      void fetchAllData();
    } catch {
      alertActions.error('Gagal memulihkan', 'Kartu Workspace tidak dapat dipulihkan.');
    }
  };

  const isMentorRole = Boolean(
    user?.roles?.some((r) => ['mentor', 'mentor_utama', 'mentor_harian'].includes(r))
  );

  const headerEyebrow =
    activeTab === 'programs'
      ? 'My Programs'
      : activeTab === 'schedule'
        ? isMentorRole
          ? 'Schedule · Mentor'
          : 'Schedule · Student'
        : 'Materials';

  const headerDescription =
    activeTab === 'programs'
      ? 'Semua program belajar, jadwal tatap muka, dan asesmen CBT Anda dalam satu antarmuka terstruktur.'
      : activeTab === 'schedule'
        ? isMentorRole
          ? 'Kalender jadwal mengajar, presensi kelas real-time, catatan mandiri, serta rekap honor mengajar digital.'
          : 'Kalender jadwal belajar lintas program yang Anda ikuti lengkap dengan filter warna per program dan catatan to-do pribadi. Pengaturan jadwal bersama mentor dilakukan di dalam My Programs → Detail Program.'
        : 'Kumpulan seluruh modul dan materi belajar terbit dari program yang Anda ikuti.';

  const activeTagTone = activeTagObj
    ? getGroupTone(activeTagObj.group?.trim() || 'Tag Lainnya')
    : null;

  const activeTabTheme =
    FLOATING_TABS.find((t) => t.id === activeTab) ?? FLOATING_TABS[0];
  const typeTone = getGroupTone('Tipe Program');
  const modeTone = getGroupTone('Mode Belajar');

  return (
    <ProtectedRoute>
      {/* Floating Sub-Header Tab Bar detached beneath TopBar — 3-col balanced fit on mobile, hides on scroll down */}
      <motion.nav
        aria-label="Navigasi Workspace"
        variants={{
          visible: { y: 0, opacity: 1 },
          hidden: { y: -160, opacity: 0 },
        }}
        animate={navHidden ? 'hidden' : 'visible'}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className="fixed left-1/2 top-[88px] z-30 w-[calc(100%-24px)] max-w-[460px] -translate-x-1/2 sm:w-auto sm:max-w-none md:top-[78px]"
      >
        <div className="grid grid-cols-3 items-center gap-1 rounded-2xl border border-primary/20 bg-card/98 p-1 shadow-md backdrop-blur-md sm:flex sm:gap-1.5 sm:p-1.5">
          {FLOATING_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleTabChange(tab.id)}
                className={`relative flex min-h-10 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 py-2 text-[11px] font-semibold tracking-[-0.01em] transition-colors sm:shrink-0 sm:gap-2 sm:px-4 sm:text-sm sm:tracking-normal ${
                  isActive
                    ? 'text-primary-foreground'
                    : tab.inactiveClass
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="workspaceFloatingTabPill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className={`absolute inset-0 rounded-xl ${tab.pillClass}`}
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 size-3.5 shrink-0 sm:size-4" />
                <span className="relative z-10 truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </motion.nav>

      <main className="mx-auto min-h-[70vh] w-full max-w-7xl px-4 pb-44 pt-[152px] sm:px-6 md:pb-24 md:pt-[144px] lg:px-8">
        {/* Clean Header Card matching /programs aesthetic & active tab palette */}
        <header
          className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br p-5 shadow-sm transition-colors duration-200 sm:p-7 ${activeTabTheme.headerBorderClass} ${activeTabTheme.headerWashClass}`}
        >
          <div
            className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${activeTabTheme.topStripClass}`}
            aria-hidden="true"
          />
          <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${activeTabTheme.headerBadgeClass}`}
              >
                {headerEyebrow}
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl md:text-4xl">
                Workspace
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                {headerDescription}
              </p>
            </div>

            {activeTab === 'programs' && (
              <div className="flex shrink-0 flex-wrap gap-2.5 tabular-nums">
                <div className="rounded-2xl border border-chart-2/30 bg-chart-2/12 px-4 py-2">
                  <p className="text-[11px] font-semibold text-chart-2">Aktif</p>
                  <p className="text-lg font-bold text-foreground sm:text-xl">
                    {statusCounts.ACTIVE}
                  </p>
                </div>
                <div className="rounded-2xl border border-chart-3/30 bg-chart-3/12 px-4 py-2">
                  <p className="text-[11px] font-semibold text-chart-3">Selesai</p>
                  <p className="text-lg font-bold text-foreground sm:text-xl">
                    {statusCounts.COMPLETED}
                  </p>
                </div>
                {statusCounts.ARCHIVED > 0 && (
                  <div className="rounded-2xl border border-chart-4/30 bg-chart-4/12 px-4 py-2">
                    <p className="text-[11px] font-semibold text-chart-4">Arsip</p>
                    <p className="text-lg font-bold text-foreground sm:text-xl">
                      {statusCounts.ARCHIVED}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {activeTab === 'schedule' ? (
          <div className="mt-7">
            {isMentorRole ? (
              <MentorWorkspaceView />
            ) : (
              <ScheduleWorkspaceShell
                role="student"
                calendarNode={<ScheduleCalendarView mode="student" />}
              />
            )}
          </div>
        ) : activeTab === 'materials' ? (
          <div className="mt-7">
            <WorkspaceMaterialsView accesses={activeAccesses} accessesLoading={loading} />
          </div>
        ) : (
          <>
            {/* Collapsible Usage Guide — matching /programs primary palette */}
            <section className="mt-6 overflow-hidden rounded-2xl border border-primary/20 bg-card">
              <button
                type="button"
                onClick={() => setGuideOpen((prev) => !prev)}
                aria-expanded={guideOpen}
                className="flex w-full items-center justify-between gap-3 bg-primary/[0.04] px-4 py-3 text-left transition-colors hover:bg-primary/[0.08] sm:px-5"
              >
                <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground sm:text-sm">
                  <Info className="size-4 shrink-0 text-primary" />
                  <span className="truncate">Petunjuk Penggunaan My Programs</span>
                </span>
                <ChevronDown
                  className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                    guideOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence initial={false}>
                {guideOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden border-t border-border"
                  >
                    <ul className="grid divide-y divide-border/70 text-xs leading-relaxed text-muted-foreground sm:grid-cols-2 sm:divide-y-0 sm:text-sm">
                      <li className="flex items-start gap-2.5 p-4 sm:border-b sm:border-r sm:border-border/70">
                        <ChevronRight className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span>
                          <strong className="text-foreground">Detail Program:</strong>{' '}
                          Membuka ruang kelas program berisi{' '}
                          <strong className="text-foreground">Materi</strong>,{' '}
                          <strong className="text-foreground">Jadwal Sesi</strong>,{' '}
                          <strong className="text-foreground">CBT / Ujian</strong>, dan{' '}
                          <strong className="text-foreground">Sertifikat Kelulusan</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5 p-4 sm:border-b sm:border-border/70">
                        <Archive className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        <span>
                          <strong className="text-foreground">Arsipkan / Pulihkan:</strong>{' '}
                          Menyembunyikan kartu dari daftar utama tanpa menghapus hak akses belajar.
                          Buka filter <strong className="text-foreground">Arsip</strong> di dock kiri bawah untuk memulihkan kapan saja.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5 p-4 sm:border-r sm:border-border/70">
                        <CalendarDays className="mt-0.5 size-4 shrink-0 text-chart-2" />
                        <span>
                          <strong className="text-foreground">Tab Schedule:</strong>{' '}
                          Student dapat memantau agenda belajar lintas program, kuota, dan mengajukan jadwal mentor. Mentor mengelola jadwal mengajar, presensi, dan booking masuk.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5 p-4">
                        <LayoutGrid className="mt-0.5 size-4 shrink-0 text-chart-3" />
                        <span>
                          <strong className="text-foreground">Tampilan &amp; Filter:</strong>{' '}
                          Ubah antara tampilan <strong className="text-foreground">Grid</strong> dan{' '}
                          <strong className="text-foreground">List</strong> di toolbar atas. Gunakan dock kiri bawah untuk mencari serta memfilter status, kategori, dan tag.
                        </span>
                      </li>
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* Restored Complete Toolbar: Count + Active Filter Chips | Sort, Refresh & ViewToggle */}
            <div
              ref={resultsRef}
              className="mb-5 mt-5 flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground tabular-nums sm:text-sm">
                  <strong className="font-semibold text-foreground">{filteredAndSorted.length}</strong>{' '}
                  program
                </span>

                {searchActive && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    <span className="max-w-[140px] truncate">&ldquo;{search.trim()}&rdquo;</span>
                    <X className="size-3 shrink-0" />
                  </button>
                )}

                {statusFilter !== 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('ACTIVE')}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    <span>{STATUS_LABELS[statusFilter]}</span>
                    <X className="size-3 shrink-0" />
                  </button>
                )}

                {selectedCategory && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${typeTone.idle}`}
                  >
                    <span className={`size-1.5 rounded-[1px] ${typeTone.marker}`} aria-hidden="true" />
                    <span>{selectedCategory}</span>
                    <X className="size-3 shrink-0 opacity-70" />
                  </button>
                )}

                {selectedMode && (
                  <button
                    type="button"
                    onClick={() => setSelectedMode(null)}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${modeTone.idle}`}
                  >
                    <span className={`size-1.5 rounded-[1px] ${modeTone.marker}`} aria-hidden="true" />
                    <span>{selectedMode}</span>
                    <X className="size-3 shrink-0 opacity-70" />
                  </button>
                )}

                {activeTagObj && (
                  <button
                    type="button"
                    onClick={() => setSelectedTag(null)}
                    className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground ${
                      activeTagTone ? activeTagTone.idle : 'border-border bg-card text-foreground'
                    }`}
                  >
                    <span>{activeTagObj.name}</span>
                    <X className="size-3 shrink-0" />
                  </button>
                )}

                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
                  >
                    Reset semua
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={sortBy}
                  onValueChange={(value) => setSortBy(value as SortOption)}
                >
                  <SelectTrigger
                    aria-label="Urutkan program"
                    className="h-9 w-[172px] rounded-lg border-border bg-card text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-popover text-popover-foreground">
                    {SORT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.id} value={opt.id} className="text-xs">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={loading}
                  onClick={() => void fetchAllData()}
                  aria-label="Muat ulang daftar program"
                  title="Muat ulang"
                  className="size-9 rounded-lg border-border bg-card text-foreground hover:border-primary hover:bg-primary hover:text-primary-foreground"
                >
                  <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
                </Button>

                <ViewToggle view={view} onViewChange={setView} className="bg-card" />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
              >
                {error}
              </div>
            )}

            {loading && activeAccesses.length === 0 && archivedAccesses.length === 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
                {[1, 2, 3, 4, 5, 6].map((item) => (
                  <div
                    key={item}
                    className="h-72 animate-pulse rounded-2xl border border-border bg-muted"
                  />
                ))}
              </div>
            ) : paginatedAccesses.length > 0 ? (
              view === 'grid' ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
                  {paginatedAccesses.map((access) => (
                    <AccessCard
                      key={access.id}
                      access={access}
                      onArchive={handleArchive}
                      onRestore={handleRestore}
                    />
                  ))}
                </div>
              ) : (
                <>
                  {/* Desktop & Tablet Table View — clean & aligned with Detail Program + Archive */}
                  <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-border bg-primary/[0.04] text-xs font-semibold text-muted-foreground">
                            <th className="min-w-[280px] px-5 py-3">
                              <button
                                type="button"
                                onClick={() => toggleColumnSort('name')}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-foreground"
                              >
                                Program {renderSortIcon('name')}
                              </button>
                            </th>
                            <th className="whitespace-nowrap px-4 py-3">Status</th>
                            <th className="w-[155px] whitespace-nowrap px-4 py-3">
                              <button
                                type="button"
                                onClick={() => toggleColumnSort('progress')}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-foreground"
                              >
                                Progres {renderSortIcon('progress')}
                              </button>
                            </th>
                            <th className="whitespace-nowrap px-5 py-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                          {paginatedAccesses.map((access) => {
                            const isArchived = Boolean(access.archived_at);
                            const coverSrc = access.program.cover_url || access.program.thumbnail_url;
                            const palette = getProgramPalette(access.program.category_type);
                            const tagLabels = Array.from(
                              new Set(
                                [
                                  access.program.category_type,
                                  ...(access.program.tags?.slice(0, 2).map((t) => t.name) ?? []),
                                ].filter((v): v is string => Boolean(v))
                              )
                            );
                            return (
                              <tr
                                key={access.id}
                                className={`border-l-4 align-middle transition-colors hover:bg-muted/30 ${palette.borderLeft}`}
                              >
                                <td className="max-w-[440px] px-5 py-3.5">
                                  <div className="flex items-center gap-3.5">
                                    <Link
                                      href={`/workspace/accesses/${access.id}`}
                                      className={`block size-12 shrink-0 overflow-hidden rounded-xl border bg-gradient-to-br ${palette.divider} ${palette.tone}`}
                                    >
                                      {coverSrc ? (
                                        <img
                                          src={coverSrc}
                                          alt={access.program.name}
                                          referrerPolicy="no-referrer"
                                          className="size-full object-cover"
                                        />
                                      ) : (
                                        <div className={`grid size-full place-items-center opacity-55 ${palette.icon}`}>
                                          <BookOpen className="size-5" strokeWidth={1.5} />
                                        </div>
                                      )}
                                    </Link>
                                    <div className="min-w-0 flex-1">
                                      <Link
                                        href={`/workspace/accesses/${access.id}`}
                                        className="block truncate font-semibold text-foreground transition-colors hover:text-primary"
                                      >
                                        {access.program.name}
                                      </Link>
                                      {tagLabels.length > 0 && (
                                        <p className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">
                                          {tagLabels.join(' · ')}
                                        </p>
                                      )}
                                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                        {access.program.short_description ||
                                          'Akses materi, jadwal, dan evaluasi program Anda.'}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3.5">
                                  <Badge
                                    variant="outline"
                                    className={`text-[11px] font-medium ${getStatusBadgeClass(access.status, isArchived)}`}
                                  >
                                    {getStatusText(access.status, isArchived)}
                                  </Badge>
                                </td>
                                <td className="px-4 py-3.5">
                                  <div className="flex items-center gap-2.5">
                                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                                      <div
                                        className={`h-full rounded-full transition-all duration-300 ${palette.bar}`}
                                        style={{ width: `${access.progress.percent}%` }}
                                      />
                                    </div>
                                    <span className={`w-9 text-right text-xs font-semibold tabular-nums ${palette.accentText}`}>
                                      {access.progress.percent}%
                                    </span>
                                  </div>
                                </td>
                                <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <Button
                                      asChild
                                      size="sm"
                                      className="h-8 rounded-lg px-3 text-xs font-medium"
                                    >
                                      <Link href={`/workspace/accesses/${access.id}`}>
                                        Detail Program
                                      </Link>
                                    </Button>
                                    {isArchived ? (
                                      <Button
                                        variant="outline"
                                        size="icon"
                                        className="size-8 rounded-lg"
                                        title="Pulihkan ke daftar utama"
                                        aria-label={`Pulihkan ${access.program.name}`}
                                        onClick={() => void handleRestore(access.id)}
                                      >
                                        <RotateCcw className="size-3.5" />
                                      </Button>
                                    ) : (
                                      <Button
                                        variant="outline"
                                        size="icon"
                                        className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                                        title="Arsipkan program"
                                        aria-label={`Arsipkan ${access.program.name}`}
                                        onClick={() => void handleArchive(access.id)}
                                      >
                                        <Archive className="size-3.5" />
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile Compact Horizontal List View */}
                  <div className="grid gap-2.5 md:hidden">
                    {paginatedAccesses.map((access) => {
                      const isArchived = Boolean(access.archived_at);
                      const coverSrc = access.program.cover_url || access.program.thumbnail_url;
                      const tagLabels = Array.from(
                        new Set(
                          [
                            access.program.category_type,
                            ...(access.program.tags?.slice(0, 2).map((t) => t.name) ?? []),
                          ].filter((v): v is string => Boolean(v))
                        )
                      );
                      const progressPct = Math.max(0, Math.min(100, Math.round(access.progress?.percent ?? 0)));
                      const palette = getProgramPalette(access.program.category_type);
                      return (
                        <Card
                          key={access.id}
                          className={`overflow-hidden rounded-2xl border border-l-4 shadow-none ${palette.cardSurface} ${palette.borderLeft}`}
                        >
                          <CardContent className="flex items-start gap-3 p-3">
                            <Link
                              href={`/workspace/accesses/${access.id}`}
                              className={`block size-16 shrink-0 overflow-hidden rounded-xl border bg-gradient-to-br ${palette.divider} ${palette.tone}`}
                            >
                              {coverSrc ? (
                                <img
                                  src={coverSrc}
                                  alt={access.program.name}
                                  referrerPolicy="no-referrer"
                                  className="size-full object-cover"
                                />
                              ) : (
                                <div className={`grid size-full place-items-center opacity-55 ${palette.icon}`}>
                                  <BookOpen className="size-6" strokeWidth={1.5} />
                                </div>
                              )}
                            </Link>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <Link
                                href={`/workspace/accesses/${access.id}`}
                                className="line-clamp-2 text-sm font-semibold leading-snug text-foreground hover:text-primary"
                              >
                                {access.program.name}
                              </Link>
                              {tagLabels.length > 0 && (
                                <p className="truncate text-[10px] font-medium text-muted-foreground">
                                  {tagLabels.join(' · ')}
                                </p>
                              )}
                              <div className="flex items-center gap-2 pt-0.5">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${palette.bar}`}
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                                <span className={`text-[11px] font-semibold tabular-nums ${palette.accentText}`}>
                                  {progressPct}%
                                </span>
                              </div>
                              <div className="grid grid-cols-[1fr_auto] items-center gap-1.5 pt-1">
                                <Button
                                  asChild
                                  size="sm"
                                  className="h-8 w-full rounded-lg text-[11px] font-medium"
                                >
                                  <Link href={`/workspace/accesses/${access.id}`}>
                                    Detail Program
                                  </Link>
                                </Button>
                                {isArchived ? (
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="size-8 shrink-0 rounded-lg"
                                    title="Pulihkan ke daftar utama"
                                    aria-label={`Pulihkan ${access.program.name}`}
                                    onClick={() => void handleRestore(access.id)}
                                  >
                                    <RotateCcw className="size-3.5" />
                                  </Button>
                                ) : (
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="size-8 shrink-0 rounded-lg text-muted-foreground hover:text-foreground"
                                    title="Arsipkan program"
                                    aria-label={`Arsipkan ${access.program.name}`}
                                    onClick={() => void handleArchive(access.id)}
                                  >
                                    <Archive className="size-3.5" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </>
              )
            ) : (
              <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
                <div>
                  <BookOpen className="mx-auto mb-4 size-10 text-muted-foreground" />
                  <h2 className="text-lg font-semibold text-foreground">
                    {statusFilter === 'ARCHIVED'
                      ? 'Arsip masih kosong'
                      : hasAnyFilter
                        ? 'Program tidak ditemukan'
                        : 'Belum ada enrollment'}
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                    {statusFilter === 'ARCHIVED'
                      ? 'Kartu program yang Anda arsipkan akan tampil di sini.'
                      : hasAnyFilter
                        ? 'Buka panel kiri bawah untuk mengubah pencarian, status, kategori, atau tag.'
                        : 'Temukan Program di katalog untuk mulai belajar.'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {hasAnyFilter && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={resetAllFilters}
                      >
                        <RotateCcw className="mr-2 size-4" />
                        Reset filter
                      </Button>
                    )}
                    {!hasAnyFilter && (
                      <Button asChild size="sm">
                        <Link href="/programs">Jelajahi Program</Link>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Pagination (matching /programs, /store, /orders & /wallet) */}
            {filteredAndSorted.length > 0 && (
              <nav
                aria-label="Navigasi halaman My Programs"
                className="mt-8 flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between md:pl-16"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
                  <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
                    Menampilkan <span className="font-medium text-foreground">{startIndex + 1}</span>–
                    <span className="font-medium text-foreground">{endIndex}</span> dari{' '}
                    <span className="font-medium text-foreground">{filteredAndSorted.length}</span>{' '}
                    program
                  </p>

                  <div className="flex items-center gap-2">
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      Per halaman:
                    </span>
                    <Select
                      value={String(perPage)}
                      onValueChange={(value) => setPerPage(Number(value))}
                    >
                      <SelectTrigger
                        aria-label="Jumlah program per halaman"
                        className="h-9 w-[76px] bg-card text-xs tabular-nums"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="border-border bg-popover text-popover-foreground">
                        {PAGE_SIZE_OPTIONS.map((size) => (
                          <SelectItem key={size} value={String(size)} className="text-xs tabular-nums">
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1 || loading}
                    onClick={() => handlePageChange(safePage - 1)}
                    className="min-h-11 gap-1 px-3.5 text-xs sm:min-h-9"
                  >
                    <ChevronLeft className="size-4" />
                    Prev
                  </Button>

                  <span className="px-2 text-xs font-medium text-muted-foreground tabular-nums sm:hidden">
                    Hal {safePage} / {totalPages}
                  </span>

                  <div className="hidden items-center gap-1 sm:flex">
                    {visiblePageNumbers.map((pageNum) => {
                      const isActive = pageNum === safePage;
                      return (
                        <Button
                          key={pageNum}
                          type="button"
                          variant={isActive ? 'default' : 'outline'}
                          size="icon"
                          disabled={loading}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => handlePageChange(pageNum)}
                          className="size-9 text-xs tabular-nums"
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages || loading}
                    onClick={() => handlePageChange(safePage + 1)}
                    className="min-h-11 gap-1 px-3.5 text-xs sm:min-h-9"
                  >
                    Next
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </nav>
            )}

            {/* Mobile Backdrop matching /programs & /store */}
            <AnimatePresence>
              {openPanel && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="fixed inset-0 z-30 bg-foreground/25 backdrop-blur-[1px] md:hidden"
                  aria-hidden="true"
                  onClick={() => setOpenPanel(null)}
                />
              )}
            </AnimatePresence>

            {/* UNIFIED Bottom-Left Floating Side Panels A (Search), B (Status & Kategori), C (Tag) — exact match with /programs & /store */}
            <div
              ref={floatingDockRef}
              aria-label="Panel pencarian dan filter mengambang"
              className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 z-40 md:bottom-6 md:left-6"
            >
              {/* Expanded Panel: opens ABOVE rail on mobile, BESIDE rail on desktop */}
              <AnimatePresence>
                {openPanel && (
                  <motion.div
                    key={openPanel}
                    initial={{ opacity: 0, y: 10, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className={`absolute bottom-full left-0 mb-2.5 max-h-[56vh] overflow-y-auto rounded-2xl border border-border bg-card/98 p-4 shadow-xl backdrop-blur-md md:bottom-0 md:left-full md:mb-0 md:ml-3 md:max-h-[72vh] ${
                      openPanel === 'A'
                        ? 'w-[calc(100vw-24px)] md:w-[340px]'
                        : openPanel === 'B'
                          ? 'w-[calc(100vw-24px)] md:w-[368px]'
                          : 'w-[calc(100vw-24px)] md:w-[440px]'
                    }`}
                  >
                    {/* Panel Header matching /programs & /store */}
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2.5">
                      <div className="flex items-center gap-2">
                        {openPanel === 'A' && <Search className="size-4 text-primary" />}
                        {openPanel === 'B' && <Layers className="size-4 text-chart-2" />}
                        {openPanel === 'C' && <Tag className="size-4 text-chart-4" />}
                        <span className="text-sm font-semibold text-foreground">
                          {openPanel === 'A'
                            ? 'Panel A · Cari Program'
                            : openPanel === 'B'
                              ? 'Panel B · Status & Kategori'
                              : 'Panel C · Tag per Kelompok'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {((openPanel === 'A' && searchActive) ||
                          (openPanel === 'B' && categoryPanelActiveCount > 0) ||
                          (openPanel === 'C' && tagActiveCount > 0)) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (openPanel === 'A') setSearch('');
                              else if (openPanel === 'B') {
                                setStatusFilter('ACTIVE');
                                setSelectedCategory(null);
                                setSelectedMode(null);
                              } else {
                                setSelectedTag(null);
                              }
                            }}
                            className="rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            Reset
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOpenPanel(null)}
                          aria-label="Tutup panel"
                          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    </div>

                    {/* Panel Body */}
                    {openPanel === 'A' && (
                      <div className="space-y-3">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            ref={searchInputRef}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') setOpenPanel(null);
                            }}
                            placeholder="Ketik nama program, batch, atau tag..."
                            className="min-h-11 bg-background pl-9 pr-9 text-sm"
                          />
                          {search && (
                            <button
                              type="button"
                              onClick={() => setSearch('')}
                              aria-label="Hapus kata kunci"
                              className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                            >
                              <X className="size-4" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="tabular-nums">{filteredAndSorted.length} program cocok</span>
                          <button
                            type="button"
                            onClick={() => setOpenPanel(null)}
                            className="font-medium text-foreground underline underline-offset-2"
                          >
                            Lihat hasil
                          </button>
                        </div>
                      </div>
                    )}

                    {openPanel === 'B' && (
                      <div className="space-y-4">
                        {/* Status & Arsip */}
                        <div>
                          <div className="mb-2 flex items-center gap-2">
                            <span className="size-2 rounded-[2px] bg-chart-3" aria-hidden="true" />
                            <span className="text-xs font-semibold text-chart-3">
                              Status &amp; Arsip
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {(
                              ['ACTIVE', 'WAITING', 'COMPLETED', 'ALL', 'ARCHIVED'] as const
                            ).map((key) => {
                              const isActive = statusFilter === key;
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setStatusFilter(key)}
                                  className={`flex h-9 items-center justify-between gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                                    isActive
                                      ? 'border-chart-2 bg-chart-2 text-primary-foreground'
                                      : 'border-border bg-background text-foreground hover:bg-muted'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 truncate">
                                    {key === 'ARCHIVED' && <Archive className="size-3 shrink-0" />}
                                    {STATUS_LABELS[key]}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                      isActive
                                        ? 'bg-primary-foreground/20 text-primary-foreground'
                                        : 'bg-muted text-muted-foreground'
                                    }`}
                                  >
                                    {statusCounts[key]}
                                    {isActive && <Check className="size-2.5" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="h-px bg-border" />

                        <CategoryFilterContent
                          selectedCategory={selectedCategory}
                          selectedMode={selectedMode}
                          onToggleCategory={(cat) =>
                            setSelectedCategory((prev) => (prev === cat ? null : cat))
                          }
                          onToggleMode={(mode) =>
                            setSelectedMode((prev) => (prev === mode ? null : mode))
                          }
                        />
                      </div>
                    )}

                    {openPanel === 'C' && (
                      <TagFilterContent
                        tags={combinedTags}
                        selectedTag={selectedTag}
                        onSelectTag={(code) => {
                          setSelectedTag(code);
                          setOpenPanel(null);
                        }}
                      />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Separate vertical icon trigger stack matching /programs & /store */}
              <div className="flex flex-col items-start gap-2">
                {/* Panel A: Search */}
                <button
                  type="button"
                  onClick={() => setOpenPanel((prev) => (prev === 'A' ? null : 'A'))}
                  aria-expanded={openPanel === 'A'}
                  aria-label="Cari program"
                  title="Cari program"
                  className={`group relative flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-xs font-medium shadow-md backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    openPanel === 'A' || searchActive
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card/95 text-foreground hover:bg-card'
                  }`}
                >
                  {openPanel === 'A' ? (
                    <X className="size-4 shrink-0" />
                  ) : (
                    <Search className="size-4 shrink-0" />
                  )}
                  <span
                    className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                      openPanel === 'A'
                        ? 'ml-2 max-w-[90px] opacity-100'
                        : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[90px] md:group-hover:opacity-100'
                    }`}
                  >
                    Cari
                  </span>
                  {searchActive && (
                    <span
                      className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-card bg-chart-3"
                      aria-label="Pencarian aktif"
                    />
                  )}
                </button>

                {/* Panel B: Status, Arsip & Kategori */}
                <button
                  type="button"
                  onClick={() => setOpenPanel((prev) => (prev === 'B' ? null : 'B'))}
                  aria-expanded={openPanel === 'B'}
                  aria-label="Filter status, arsip, dan kategori"
                  title="Status, Arsip & Kategori"
                  className={`group relative flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-xs font-medium shadow-md backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    openPanel === 'B' || categoryPanelActiveCount > 0
                      ? 'border-chart-2 bg-chart-2 text-primary-foreground'
                      : 'border-border bg-card/95 text-foreground hover:bg-card'
                  }`}
                >
                  {openPanel === 'B' ? (
                    <X className="size-4 shrink-0" />
                  ) : (
                    <Layers className="size-4 shrink-0" />
                  )}
                  <span
                    className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                      openPanel === 'B'
                        ? 'ml-2 max-w-[90px] opacity-100'
                        : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[90px] md:group-hover:opacity-100'
                    }`}
                  >
                    Kategori
                  </span>
                  {categoryPanelActiveCount > 0 && (
                    <span
                      className="absolute -right-1 -top-1 inline-flex size-[18px] items-center justify-center rounded-full border-2 border-card bg-foreground text-[10px] font-bold text-background tabular-nums"
                      aria-label={`${categoryPanelActiveCount} filter aktif`}
                    >
                      {categoryPanelActiveCount}
                    </span>
                  )}
                </button>

                {/* Panel C: Tag Database */}
                <button
                  type="button"
                  onClick={() => setOpenPanel((prev) => (prev === 'C' ? null : 'C'))}
                  aria-expanded={openPanel === 'C'}
                  aria-label="Filter tag"
                  title="Filter tag per kelompok"
                  className={`group relative flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-xs font-medium shadow-md backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    openPanel === 'C' || tagActiveCount > 0
                      ? 'border-chart-4 bg-chart-4 text-primary-foreground'
                      : 'border-border bg-card/95 text-foreground hover:bg-card'
                  }`}
                >
                  {openPanel === 'C' ? (
                    <X className="size-4 shrink-0" />
                  ) : (
                    <Tag className="size-4 shrink-0" />
                  )}
                  <span
                    className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
                      openPanel === 'C'
                        ? 'ml-2 max-w-[90px] opacity-100'
                        : 'ml-0 max-w-0 opacity-0 md:group-hover:ml-2 md:group-hover:max-w-[90px] md:group-hover:opacity-100'
                    }`}
                  >
                    Tag
                  </span>
                  {tagActiveCount > 0 && (
                    <span
                      className="absolute -right-1 -top-1 inline-flex size-[18px] items-center justify-center rounded-full border-2 border-card bg-foreground text-[10px] font-bold text-background tabular-nums"
                      aria-label={`${tagActiveCount} tag aktif`}
                    >
                      {tagActiveCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </ProtectedRoute>
  );
}
