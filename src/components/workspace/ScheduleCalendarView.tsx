'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Ban,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Users,
  Video,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { MentorSessionModal } from '@/components/workspace/MentorSessionModal';
import {
  ChecklistRingIcon,
  ScheduleNoteDialog,
} from '@/components/workspace/ScheduleNoteDialog';
import {
  CrossedToolsIcon,
  TeachingAvailableTimeDialog,
} from '@/components/workspace/TeachingAvailableTimeDialog';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import type {
  ScheduleCalendarSession,
  ScheduleProgramFilter,
  StudentSchedulesResponse,
} from '@/types/workspace';

export type CalendarViewMode = '1D' | '3D' | 'W' | 'M' | 'List';

const VIEW_MODES: Array<{ id: CalendarViewMode; label: string; title: string }> = [
  { id: '1D', label: '1D', title: 'Agenda 1 Hari' },
  { id: '3D', label: '3D', title: 'Agenda 3 Hari' },
  { id: 'W', label: 'W', title: 'Tampilan Pekanan' },
  { id: 'M', label: 'M', title: 'Tampilan Bulanan' },
  { id: 'List', label: 'List', title: 'Daftar dengan Lini Masa Jam' },
];

const COLOR_PRESETS = [
  { hex: '#0041c2', label: 'Biru' },
  { hex: '#059669', label: 'Zamrud' },
  { hex: '#d97706', label: 'Kuning Tua' },
  { hex: '#7c3aed', label: 'Ungu' },
  { hex: '#e11d48', label: 'Merah Mawar' },
  { hex: '#0284c7', label: 'Biru Langit' },
  { hex: '#65a30d', label: 'Hijau Zaitun' },
  { hex: '#ea580c', label: 'Jingga' },
];

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr',
  'Mei', 'Jun', 'Jul', 'Agu',
  'Sep', 'Okt', 'Nov', 'Des',
];

const DAY_HEADERS_FULL = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const DAY_HEADERS_SHORT = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

function startOfWeekMonday(date: Date): Date {
  const d = startOfDay(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function getMonthGridDays(anchor: Date): Date[] {
  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeekMonday(firstOfMonth);
  const lastOfMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const daysFromStart = Math.round(
    (lastOfMonth.getTime() - start.getTime()) / 86400000
  );
  const weeks = Math.ceil((daysFromStart + 1) / 7);
  const totalCells = Math.max(weeks, 5) * 7;
  return Array.from({ length: totalCells }, (_, idx) => addDays(start, idx));
}

function formatTime(iso?: string | null): string {
  if (!iso) return '--:--';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '--:--';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dt);
}

function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

function formatMonthYear(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatHourTick(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

function getSessionStatusMeta(session: ScheduleCalendarSession): {
  label: string;
  isCancelled: boolean;
  isPast: boolean;
  textClass: string;
} {
  const rawStatus = String(session.status || '').toUpperCase();
  const isCancelled = Boolean(session.is_cancelled) || rawStatus === 'CANCELLED';
  const isCompleted =
    Boolean(session.is_completed) ||
    rawStatus === 'COMPLETED' ||
    Boolean(session.is_logged);
  const endMs = new Date(session.ends_at || session.starts_at).getTime();
  const isPast = !isCancelled && (Boolean(session.is_past) || isCompleted || endMs < Date.now());

  if (isCancelled) {
    return {
      label: 'Dibatalkan',
      isCancelled: true,
      isPast: false,
      textClass: 'text-destructive',
    };
  }
  if (isCompleted) {
    return {
      label: 'Selesai',
      isCancelled: false,
      isPast: true,
      textClass: 'text-chart-3',
    };
  }
  if (isPast) {
    return {
      label: 'Lampau',
      isCancelled: false,
      isPast: true,
      textClass: 'text-muted-foreground',
    };
  }
  return {
    label: 'Terjadwal',
    isCancelled: false,
    isPast: false,
    textClass: 'text-primary',
  };
}

function getPeriodTitle(viewMode: CalendarViewMode, anchorDate: Date): string {
  switch (viewMode) {
    case '1D':
      return formatLongDate(anchorDate);
    case '3D': {
      const end = addDays(anchorDate, 2);
      return `${formatShortDate(anchorDate)} – ${formatShortDate(end)} ${end.getFullYear()}`;
    }
    case 'W': {
      const start = startOfWeekMonday(anchorDate);
      const end = addDays(start, 6);
      if (start.getMonth() === end.getMonth()) {
        return `${start.getDate()}–${end.getDate()} ${formatMonthYear(end)}`;
      }
      return `${formatShortDate(start)} – ${formatShortDate(end)} ${end.getFullYear()}`;
    }
    case 'List':
    case 'M':
    default:
      return formatMonthYear(anchorDate);
  }
}

function getNavLabel(viewMode: CalendarViewMode, dir: -1 | 1): string {
  const word = dir === -1 ? 'sebelumnya' : 'berikutnya';
  if (viewMode === '1D') return `Hari ${word}`;
  if (viewMode === '3D') return `3 hari ${word}`;
  if (viewMode === 'W') return `Pekan ${word}`;
  return `Bulan ${word}`;
}

interface ScheduleCalendarViewProps {
  mode: 'student' | 'mentor';
  externalSessions?: ScheduleCalendarSession[];
  externalLoading?: boolean;
  onRefreshExternal?: () => Promise<void> | void;
}

export function ScheduleCalendarView({
  mode,
  externalSessions,
  externalLoading = false,
  onRefreshExternal,
}: ScheduleCalendarViewProps) {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('M');
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfDay(new Date()));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => new Date().getFullYear());
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [programDialogOpen, setProgramDialogOpen] = useState(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [availableTimeDialogOpen, setAvailableTimeDialogOpen] = useState(false);
  const [uncheckedTodoCount, setUncheckedTodoCount] = useState(0);

  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [detailDate, setDetailDate] = useState<Date | null>(null);
  const [focusedSessionId, setFocusedSessionId] = useState<number | null>(null);

  const [loading, setLoading] = useState(mode === 'student');
  const [savingPref, setSavingPref] = useState(false);
  const [sessions, setSessions] = useState<ScheduleCalendarSession[]>([]);
  const [programs, setPrograms] = useState<ScheduleProgramFilter[]>([]);
  const [hiddenProgramIds, setHiddenProgramIds] = useState<number[]>([]);
  const [programColors, setProgramColors] = useState<Record<string, string>>({});

  const realNow = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(realNow), [realNow]);

  // Close month/year picker on outside click or Escape
  useEffect(() => {
    if (!pickerOpen) return;
    const handlePointer = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [pickerOpen]);

  const loadStudentData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.workspace.schedules();
      const data = res.data as StudentSchedulesResponse | undefined;
      if (data) {
        setSessions(Array.isArray(data.sessions) ? data.sessions : []);
        const list = Array.isArray(data.programs) ? data.programs : [];
        setPrograms(list);
        const hidden = Array.isArray(data.preferences?.hidden_program_ids)
          ? data.preferences.hidden_program_ids
          : [];
        const colors: Record<string, string> = {};
        for (const p of list) {
          colors[String(p.program_id)] = p.color;
        }
        setHiddenProgramIds(hidden);
        setProgramColors({
          ...colors,
          ...(data.preferences?.program_colors || {}),
        });
      }
    } catch (err) {
      alertActions.error('Gagal memuat jadwal', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMentorPreferences = useCallback(async () => {
    try {
      const res = await apiClient.workspace.getSchedulePreferences();
      if (res.data) {
        setHiddenProgramIds(
          Array.isArray(res.data.hidden_program_ids)
            ? res.data.hidden_program_ids
            : []
        );
        setProgramColors(res.data.program_colors || {});
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    if (mode === 'student') {
      void loadStudentData();
    } else {
      void loadMentorPreferences();
    }
  }, [mode, loadStudentData, loadMentorPreferences]);

  useEffect(() => {
    if (mode !== 'mentor') return;
    const list = Array.isArray(externalSessions) ? externalSessions : [];
    setSessions(list);
    setLoading(externalLoading);

    const map = new Map<number, ScheduleProgramFilter>();
    list.forEach((s) => {
      if (!map.has(s.program_id)) {
        const idx = map.size;
        const colorKey = String(s.program_id);
        map.set(s.program_id, {
          program_id: s.program_id,
          name: s.program_name || 'Program',
          batch_name: s.batch_name || null,
          color:
            programColors[colorKey] ||
            COLOR_PRESETS[idx % COLOR_PRESETS.length].hex,
          visible: !hiddenProgramIds.includes(s.program_id),
        });
      }
    });
    setPrograms(Array.from(map.values()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, externalSessions, externalLoading]);

  const getProgramColor = useCallback(
    (programId: number): string => {
      const key = String(programId);
      if (programColors[key]) return programColors[key];
      const idx = programs.findIndex((p) => p.program_id === programId);
      return COLOR_PRESETS[Math.max(0, idx) % COLOR_PRESETS.length].hex;
    },
    [programColors, programs]
  );

  const persistPreferences = async (
    nextHidden: number[],
    nextColors: Record<string, string>
  ) => {
    setSavingPref(true);
    try {
      await apiClient.workspace.saveSchedulePreferences({
        hidden_program_ids: nextHidden,
        program_colors: nextColors,
      });
    } catch (err) {
      alertActions.error('Gagal menyimpan preferensi kalender', getErrorMessage(err));
    } finally {
      setSavingPref(false);
    }
  };

  const toggleProgramVisibility = (programId: number) => {
    const nextHidden = hiddenProgramIds.includes(programId)
      ? hiddenProgramIds.filter((id) => id !== programId)
      : [...hiddenProgramIds, programId];
    setHiddenProgramIds(nextHidden);
    void persistPreferences(nextHidden, programColors);
  };

  const changeProgramColor = (programId: number, hex: string) => {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    const nextColors = {
      ...programColors,
      [String(programId)]: hex.toLowerCase(),
    };
    setProgramColors(nextColors);
    void persistPreferences(hiddenProgramIds, nextColors);
  };

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (hiddenProgramIds.includes(s.program_id)) return false;
      if (!q) return true;
      const mentorText = (s.mentor_assignments || [])
        .map((m) => m.mentor?.name || '')
        .join(' ');
      return [
        s.title,
        s.program_name,
        s.batch_name || '',
        s.location || '',
        s.mode || '',
        mentorText,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [sessions, hiddenProgramIds, searchQuery]);

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, ScheduleCalendarSession[]>();
    for (const s of filteredSessions) {
      const dt = new Date(s.starts_at);
      if (Number.isNaN(dt.getTime())) continue;
      const key = toDateKey(dt);
      const list = map.get(key) || [];
      list.push(s);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
      );
    }
    return map;
  }, [filteredSessions]);

  const visibleProgramsCount = useMemo(
    () => programs.filter((p) => !hiddenProgramIds.includes(p.program_id)).length,
    [programs, hiddenProgramIds]
  );

  const monthDays = useMemo(() => getMonthGridDays(anchorDate), [anchorDate]);
  const weekDays = useMemo(() => {
    const start = startOfWeekMonday(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [anchorDate]);
  const threeDays = useMemo(
    () => Array.from({ length: 3 }, (_, i) => addDays(anchorDate, i)),
    [anchorDate]
  );

  const listGroups = useMemo(() => {
    const hasSearch = Boolean(searchQuery.trim());
    const source = hasSearch
      ? filteredSessions
      : filteredSessions.filter((s) => {
          const dt = new Date(s.starts_at);
          return (
            dt.getMonth() === anchorDate.getMonth() &&
            dt.getFullYear() === anchorDate.getFullYear()
          );
        });
    const groups = new Map<string, { date: Date; sessions: ScheduleCalendarSession[] }>();
    for (const s of source) {
      const dt = new Date(s.starts_at);
      if (Number.isNaN(dt.getTime())) continue;
      const key = toDateKey(dt);
      const existing = groups.get(key);
      if (existing) {
        existing.sessions.push(s);
      } else {
        groups.set(key, { date: startOfDay(dt), sessions: [s] });
      }
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredSessions, anchorDate, searchQuery]);

  const handleNavigate = (direction: -1 | 1) => {
    if (viewMode === 'M' || viewMode === 'List') {
      setAnchorDate((prev) => addMonths(prev, direction));
    } else if (viewMode === 'W') {
      setAnchorDate((prev) => addDays(prev, direction * 7));
    } else if (viewMode === '3D') {
      setAnchorDate((prev) => addDays(prev, direction * 3));
    } else {
      setAnchorDate((prev) => addDays(prev, direction));
    }
  };

  const handleTogglePicker = () => {
    if (!pickerOpen) {
      setPickerYear(anchorDate.getFullYear());
    }
    setPickerOpen((prev) => !prev);
  };

  const handleSelectMonth = (monthIndex: number) => {
    setAnchorDate(new Date(pickerYear, monthIndex, 1));
    setPickerOpen(false);
  };

  const handleGoToday = () => {
    const now = startOfDay(new Date());
    setAnchorDate(now);
    setPickerYear(now.getFullYear());
    setPickerOpen(false);
  };

  const handleSearchToggle = () => {
    if (searchOpen) {
      setSearchOpen(false);
    } else {
      setSearchOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim().length > 0 && viewMode !== 'List') {
      setViewMode('List');
    }
  };

  const openDateDetail = (date: Date, sessionId?: number) => {
    setDetailDate(startOfDay(date));
    setFocusedSessionId(sessionId ?? null);
    setDetailDialogOpen(true);
  };

  const handleRefresh = async () => {
    if (mode === 'student') {
      await loadStudentData();
    } else if (onRefreshExternal) {
      await onRefreshExternal();
      await loadMentorPreferences();
    }
  };

  const detailSessions = useMemo(() => {
    if (!detailDate) return [];
    const list = sessionsByDate.get(toDateKey(detailDate)) || [];
    if (!focusedSessionId) return list;
    const focused = list.find((s) => s.id === focusedSessionId);
    if (!focused) return list;
    return [focused, ...list.filter((s) => s.id !== focusedSessionId)];
  }, [detailDate, sessionsByDate, focusedSessionId]);

  const yearOptions = useMemo(() => {
    const current = realNow.getFullYear();
    return Array.from({ length: 11 }, (_, i) => current - 5 + i);
  }, [realNow]);

  const renderNotchButton = (session: ScheduleCalendarSession, compact = false) => {
    const color = getProgramColor(session.program_id);
    const statusMeta = getSessionStatusMeta(session);
    const sessionDate = new Date(session.starts_at);

    return (
      <button
        key={session.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          openDateDetail(sessionDate, session.id);
        }}
        title={`${formatTime(session.starts_at)} · ${session.title} (${statusMeta.label})`}
        className={`flex w-full items-center gap-1.5 overflow-hidden rounded-md px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          statusMeta.isCancelled
            ? 'border border-dashed border-destructive/60 bg-destructive/10 text-destructive hover:bg-destructive/15'
            : statusMeta.isPast
              ? 'bg-muted/75 text-muted-foreground hover:bg-muted'
              : 'bg-muted/60 text-foreground hover:bg-accent'
        }`}
        style={
          statusMeta.isCancelled
            ? undefined
            : {
                borderLeft: `3px solid ${color}`,
                opacity: statusMeta.isPast ? 0.72 : 1,
              }
        }
      >
        <span
          className={`min-w-0 flex-1 truncate text-[11px] font-medium leading-tight ${
            statusMeta.isCancelled ? 'line-through' : ''
          }`}
        >
          {compact ? (
            <>
              <span className="hidden tabular-nums opacity-75 lg:inline">
                {formatTime(session.starts_at)}{' '}
              </span>
              {session.title}
            </>
          ) : (
            session.title
          )}
        </span>
        {statusMeta.isCancelled ? (
          <Ban className="size-3 shrink-0 text-destructive" />
        ) : statusMeta.isPast ? (
          <CheckCircle2 className="size-3 shrink-0 text-chart-3" />
        ) : null}
      </button>
    );
  };

  const renderAgendaCard = (session: ScheduleCalendarSession) => {
    const color = getProgramColor(session.program_id);
    const statusMeta = getSessionStatusMeta(session);
    const dt = new Date(session.starts_at);
    return (
      <button
        key={session.id}
        type="button"
        onClick={() => openDateDetail(dt, session.id)}
        className={`flex w-full items-stretch gap-3 rounded-xl border p-3.5 text-left transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          statusMeta.isCancelled
            ? 'border-dashed border-destructive/50 bg-destructive/10'
            : 'border-border bg-card'
        } ${statusMeta.isPast ? 'opacity-75' : ''}`}
      >
        <div
          className={`w-1 shrink-0 rounded-full ${statusMeta.isCancelled ? 'bg-destructive' : ''}`}
          style={statusMeta.isCancelled ? undefined : { backgroundColor: color }}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="truncate text-[11px] font-medium text-muted-foreground">
              {session.program_name}
              {session.batch_name ? ` · ${session.batch_name}` : ''}
            </span>
            <span className={`text-[11px] font-semibold ${statusMeta.textClass}`}>
              {statusMeta.label}
            </span>
          </div>
          <p
            className={`text-sm font-semibold leading-snug text-foreground ${
              statusMeta.isCancelled ? 'line-through text-muted-foreground' : ''
            }`}
          >
            {session.title}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="size-3.5" />
              {formatTime(session.starts_at)} – {formatTime(session.ends_at)}
            </span>
            {session.mode && <span>{session.mode}</span>}
            {session.location && (
              <span className="inline-flex items-center gap-1 truncate">
                <MapPin className="size-3.5 shrink-0" />
                <span className="truncate">{session.location}</span>
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  /** Vertical hourly timeline renderer used by List view */
  const renderHourlyTimelineList = (daySessions: ScheduleCalendarSession[]) => {
    const startHours = daySessions.map((s) => new Date(s.starts_at).getHours());
    const minHour = Math.max(0, Math.min(...startHours) - 1);
    const maxHour = Math.min(23, Math.max(...startHours) + 1);
    const hours = Array.from({ length: maxHour - minHour + 1 }, (_, i) => minHour + i);

    const byHour = new Map<number, ScheduleCalendarSession[]>();
    for (const s of daySessions) {
      const h = new Date(s.starts_at).getHours();
      const list = byHour.get(h) || [];
      list.push(s);
      byHour.set(h, list);
    }

    return (
      <div className="relative">
        {/* Continuous vertical axis spine aligned next to the hour labels */}
        <div
          aria-hidden="true"
          className="absolute bottom-2 left-[54px] top-2 w-px bg-border sm:left-[68px]"
        />

        <div className="space-y-0">
          {hours.map((hour) => {
            const items = byHour.get(hour) || [];
            const hasItems = items.length > 0;
            return (
              <div
                key={hour}
                className={`relative flex items-start gap-3 sm:gap-4 ${
                  hasItems ? 'py-2' : 'py-1.5'
                }`}
              >
                {/* Left hour tick */}
                <div className="w-11 shrink-0 pt-1 text-right sm:w-[54px]">
                  <span
                    className={`text-[11px] tabular-nums ${
                      hasItems
                        ? 'font-semibold text-foreground'
                        : 'text-muted-foreground/55'
                    }`}
                  >
                    {formatHourTick(hour)}
                  </span>
                </div>

                {/* Spine dot */}
                <div className="relative z-10 flex w-4 shrink-0 justify-center pt-2.5">
                  {hasItems ? (
                    <span
                      className={`size-2.5 rounded-full ring-4 ring-card ${
                        getSessionStatusMeta(items[0]).isCancelled ? 'bg-destructive' : ''
                      }`}
                      style={
                        getSessionStatusMeta(items[0]).isCancelled
                          ? undefined
                          : { backgroundColor: getProgramColor(items[0].program_id) }
                      }
                    />
                  ) : (
                    <span className="size-1.5 rounded-full bg-border" />
                  )}
                </div>

                {/* Hour content */}
                <div className="min-w-0 flex-1 space-y-2">
                  {hasItems ? (
                    items.map((session) => renderAgendaCard(session))
                  ) : (
                    <div className="mt-3 h-px w-full border-t border-dashed border-border/55" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderMonthYearPicker = () => (
    <div ref={pickerRef} className="relative">
      <button
        type="button"
        onClick={handleTogglePicker}
        aria-expanded={pickerOpen}
        aria-label="Pilih bulan dan tahun"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-sm font-semibold capitalize text-foreground transition-colors hover:border-border hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span>{getPeriodTitle(viewMode, anchorDate)}</span>
        <ChevronDown
          className={`size-3.5 text-muted-foreground transition-transform ${
            pickerOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {pickerOpen && (
        <div className="absolute left-0 top-full z-40 mt-2 w-[264px] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-xl md:left-1/2 md:-translate-x-1/2">
          {/* Year selector row */}
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setPickerYear((y) => y - 1)}
              aria-label="Tahun sebelumnya"
              className="size-7 rounded-md"
            >
              <ChevronLeft className="size-4" />
            </Button>

            <select
              value={pickerYear}
              onChange={(e) => setPickerYear(Number(e.target.value))}
              aria-label="Pilih tahun"
              className="h-7 rounded-md border border-input bg-background px-2 text-xs font-semibold tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {!yearOptions.includes(pickerYear) && (
                <option value={pickerYear}>{pickerYear}</option>
              )}
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setPickerYear((y) => y + 1)}
              aria-label="Tahun berikutnya"
              className="size-7 rounded-md"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          {/* 4x3 Month Grid */}
          <div className="grid grid-cols-3 gap-1.5">
            {MONTH_LABELS.map((label, idx) => {
              const isSelected =
                anchorDate.getFullYear() === pickerYear &&
                anchorDate.getMonth() === idx;
              const isCurrentRealMonth =
                realNow.getFullYear() === pickerYear &&
                realNow.getMonth() === idx;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleSelectMonth(idx)}
                  className={`relative h-8 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-muted'
                  }`}
                >
                  {label}
                  {isCurrentRealMonth && !isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-primary"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-border/70 pt-2">
            <button
              type="button"
              onClick={handleGoToday}
              className="text-[11px] font-medium text-primary hover:underline"
            >
              Bulan ini
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="text-[11px] text-muted-foreground hover:text-foreground"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <section className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-chart-2/25 bg-card">
        {/* ---- Clean Unified Calendar Header ---- */}
        <div className="border-b border-chart-2/20 bg-gradient-to-r from-chart-2/[0.08] via-card to-primary/[0.05] px-3 py-3 sm:px-4">
          {/* Desktop single-row header */}
          <div className="hidden items-center justify-between gap-3 md:flex">
            {/* Left cluster: View by Program + Note + (Mentor) Teaching Available Time */}
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setProgramDialogOpen(true)}
                className="h-9 gap-2 rounded-lg px-3 text-xs font-medium"
              >
                <Layers className="size-3.5 shrink-0 text-primary" />
                <span className="whitespace-nowrap">View by Program</span>
                {programs.length > 0 && (
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {visibleProgramsCount}/{programs.length}
                  </span>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setNoteDialogOpen(true)}
                title="Catatan Jadwal (To-Do List)"
                aria-label="Buka Catatan Jadwal"
                className="relative size-9 shrink-0 rounded-lg"
              >
                <ChecklistRingIcon className="size-[18px]" />
                {uncheckedTodoCount > 0 && (
                  <span className="absolute -right-1 -top-1 grid min-w-[16px] place-items-center rounded-full bg-primary px-1 text-[9px] font-bold leading-4 text-primary-foreground tabular-nums">
                    {uncheckedTodoCount > 9 ? '9+' : uncheckedTodoCount}
                  </span>
                )}
              </Button>

              {mode === 'mentor' && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setAvailableTimeDialogOpen(true)}
                  title="Teaching Available Time — Atur slot kosong mengajar"
                  aria-label="Atur Teaching Available Time"
                  className="size-9 shrink-0 rounded-lg text-foreground hover:border-primary/50 hover:text-primary"
                >
                  <CrossedToolsIcon className="size-[18px]" />
                </Button>
              )}
            </div>

            {/* Center: Interactive Month & Year Picker */}
            <div className="flex items-center justify-center">
              {renderMonthYearPicker()}
            </div>

            {/* Right cluster: Search + Today + 1D|3D|W|M|List */}
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant={searchOpen || searchQuery ? 'secondary' : 'outline'}
                size="icon"
                onClick={handleSearchToggle}
                title="Cari jadwal (otomatis pindah ke List)"
                aria-label="Cari jadwal"
                aria-expanded={searchOpen}
                className="size-9 shrink-0 rounded-lg"
              >
                {searchOpen ? <X className="size-4" /> : <Search className="size-4" />}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleGoToday}
                title="Lompat ke tanggal hari ini"
                aria-label="Ke hari ini"
                className="size-9 shrink-0 rounded-lg"
              >
                <CalendarIcon className="size-4" />
              </Button>

              <div
                role="group"
                aria-label="Mode tampilan kalender"
                className="ml-0.5 inline-flex h-9 items-center rounded-lg border border-border bg-muted/60 p-0.5"
              >
                {VIEW_MODES.map((item) => {
                  const isActive = viewMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.title}
                      aria-pressed={isActive}
                      onClick={() => setViewMode(item.id)}
                      className={`h-full whitespace-nowrap rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isActive
                          ? 'bg-chart-2 text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mobile clean 2-row header */}
          <div className="space-y-2.5 md:hidden">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setProgramDialogOpen(true)}
                  className="h-9 gap-1.5 rounded-lg px-2.5 text-xs font-medium"
                >
                  <Layers className="size-3.5 shrink-0 text-primary" />
                  <span>Program</span>
                  {programs.length > 0 && (
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {visibleProgramsCount}/{programs.length}
                    </span>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setNoteDialogOpen(true)}
                  title="Catatan Jadwal (To-Do List)"
                  aria-label="Buka Catatan Jadwal"
                  className="relative size-9 shrink-0 rounded-lg"
                >
                  <ChecklistRingIcon className="size-[18px]" />
                  {uncheckedTodoCount > 0 && (
                    <span className="absolute -right-1 -top-1 grid min-w-[16px] place-items-center rounded-full bg-primary px-1 text-[9px] font-bold leading-4 text-primary-foreground tabular-nums">
                      {uncheckedTodoCount > 9 ? '9+' : uncheckedTodoCount}
                    </span>
                  )}
                </Button>

                {mode === 'mentor' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setAvailableTimeDialogOpen(true)}
                    title="Teaching Available Time"
                    aria-label="Atur Teaching Available Time"
                    className="size-9 shrink-0 rounded-lg"
                  >
                    <CrossedToolsIcon className="size-[18px]" />
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant={searchOpen || searchQuery ? 'secondary' : 'outline'}
                  size="icon"
                  onClick={handleSearchToggle}
                  aria-label="Cari jadwal"
                  aria-expanded={searchOpen}
                  className="size-9 shrink-0 rounded-lg"
                >
                  {searchOpen ? <X className="size-4" /> : <Search className="size-4" />}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleGoToday}
                  aria-label="Ke hari ini"
                  className="size-9 shrink-0 rounded-lg"
                >
                  <CalendarIcon className="size-4" />
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              {renderMonthYearPicker()}

              <div
                role="group"
                aria-label="Mode tampilan kalender"
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-muted/60 p-0.5"
              >
                {VIEW_MODES.map((item) => {
                  const isActive = viewMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setViewMode(item.id)}
                      className={`h-full whitespace-nowrap rounded-md px-2 text-[11px] font-medium transition-colors ${
                        isActive
                          ? 'bg-chart-2 text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Search Bar (typing automatically switches to List view) */}
        {searchOpen && (
          <div className="flex items-center gap-2 border-b border-border bg-muted/25 px-3.5 py-2.5 sm:px-5">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Cari judul sesi, program, mentor, atau lokasi… (otomatis pindah ke List)"
              className="h-9 flex-1 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
            />
            {searchQuery && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSearchQuery('')}
                className="h-7 px-2 text-xs"
              >
                Hapus
              </Button>
            )}
          </div>
        )}

        {/* ---- Calendar Body Flanked by Integrated Left & Right Navigation Arrows ---- */}
        <div className="relative flex items-stretch border-b border-border/70">
          {/* Left integrated arrow rail */}
          <button
            type="button"
            onClick={() => handleNavigate(-1)}
            aria-label={getNavLabel(viewMode, -1)}
            title={getNavLabel(viewMode, -1)}
            className="flex w-7 shrink-0 items-center justify-center border-r border-border/70 bg-muted/25 text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-9"
          >
            <ChevronLeft className="size-4" />
          </button>

          {/* Main View Canvas */}
          <div className="min-w-0 flex-1">
            {loading && sessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
                <Loader2 className="size-7 animate-spin text-primary" />
                <p className="text-sm">Memuat kalender jadwal…</p>
              </div>
            ) : viewMode === 'M' ? (
              /* ---- Monthly Calendar Table (default on Desktop & Mobile) ---- */
              <div className="w-full overflow-x-hidden">
                <div className="grid grid-cols-7 border-b border-chart-2/20 bg-chart-2/[0.05]">
                  {DAY_HEADERS_FULL.map((day, idx) => (
                    <div
                      key={day}
                      className="py-2.5 text-center text-xs font-semibold text-chart-2"
                    >
                      <span className="hidden sm:inline">{day}</span>
                      <span className="sm:hidden">{DAY_HEADERS_SHORT[idx]}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 divide-x divide-y divide-border/70">
                  {monthDays.map((day) => {
                    const key = toDateKey(day);
                    const isCurrentMonth = day.getMonth() === anchorDate.getMonth();
                    const isToday = key === todayKey;
                    const daySessions = sessionsByDate.get(key) || [];
                    const visibleDesktop = daySessions.slice(0, 3);
                    const overflowDesktop = Math.max(0, daySessions.length - visibleDesktop.length);

                    return (
                      <div
                        key={key}
                        role="button"
                        tabIndex={0}
                        onClick={() => openDateDetail(day)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openDateDetail(day);
                          }
                        }}
                        aria-label={`${formatLongDate(day)}, ${daySessions.length} sesi`}
                        className={`flex min-h-[68px] cursor-pointer flex-col p-1 text-left transition-colors hover:bg-muted/40 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:min-h-[112px] sm:p-2 ${
                          isCurrentMonth
                            ? 'bg-card'
                            : 'bg-muted/20 text-muted-foreground/55'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between">
                          <span
                            className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums sm:size-7 ${
                              isToday
                                ? 'bg-chart-2 text-primary-foreground'
                                : isCurrentMonth
                                  ? 'text-foreground'
                                  : 'text-muted-foreground/55'
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          {daySessions.length > 0 && (
                            <span className="hidden text-[10px] tabular-nums text-muted-foreground sm:inline">
                              {daySessions.length} sesi
                            </span>
                          )}
                        </div>

                        {/* Desktop/Tablet notches */}
                        <div className="hidden flex-col gap-1 sm:flex">
                          {visibleDesktop.map((session) => renderNotchButton(session, true))}
                          {overflowDesktop > 0 && (
                            <span className="px-1 text-[10px] font-medium text-muted-foreground">
                              +{overflowDesktop} lainnya
                            </span>
                          )}
                        </div>

                        {/* Mobile compact color notches */}
                        {daySessions.length > 0 && (
                          <div className="mt-auto flex flex-col gap-1 sm:hidden">
                            {daySessions.slice(0, 3).map((session) => {
                              const color = getProgramColor(session.program_id);
                              const statusMeta = getSessionStatusMeta(session);
                              return (
                                <span
                                  key={session.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openDateDetail(day, session.id);
                                  }}
                                  title={session.title}
                                  className={`block h-1.5 w-full rounded-full ${
                                    statusMeta.isCancelled
                                      ? 'border border-dashed border-destructive bg-destructive/20'
                                      : ''
                                  }`}
                                  style={
                                    statusMeta.isCancelled
                                      ? undefined
                                      : {
                                          backgroundColor: color,
                                          opacity: statusMeta.isPast ? 0.45 : 1,
                                        }
                                  }
                                />
                              );
                            })}
                            {daySessions.length > 3 && (
                              <span className="text-[9px] font-medium leading-none text-muted-foreground tabular-nums">
                                +{daySessions.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : viewMode === 'W' ? (
              /* ---- Weekly View (7 days) ---- */
              <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-7 md:divide-x md:divide-y-0">
                {weekDays.map((day, idx) => {
                  const key = toDateKey(day);
                  const isToday = key === todayKey;
                  const daySessions = sessionsByDate.get(key) || [];
                  return (
                    <div
                      key={key}
                      onClick={() => openDateDetail(day)}
                      className={`flex min-h-[96px] cursor-pointer flex-col p-3 transition-colors hover:bg-muted/30 md:min-h-[300px] ${
                        isToday ? 'bg-primary/[0.03]' : ''
                      }`}
                    >
                      <div className="mb-2.5 flex items-center justify-between md:flex-col md:items-start md:gap-0.5">
                        <span className="text-xs font-semibold text-chart-2">
                          {DAY_HEADERS_FULL[idx]}
                        </span>
                        <span
                          className={`inline-flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
                            isToday ? 'bg-chart-2 text-primary-foreground' : 'text-foreground'
                          }`}
                        >
                          {day.getDate()}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col gap-1.5">
                        {daySessions.length === 0 ? (
                          <span className="text-[11px] text-muted-foreground/60">Kosong</span>
                        ) : (
                          daySessions.map((session) => renderNotchButton(session, false))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : viewMode === '3D' ? (
              /* ---- 3-Day Agenda View ---- */
              <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
                {threeDays.map((day) => {
                  const key = toDateKey(day);
                  const isToday = key === todayKey;
                  const daySessions = sessionsByDate.get(key) || [];
                  return (
                    <div
                      key={key}
                      className={`flex min-h-[180px] flex-col p-4 md:min-h-[320px] ${
                        isToday ? 'bg-primary/[0.03]' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openDateDetail(day)}
                        className="mb-3 flex items-baseline justify-between border-b border-border/70 pb-2 text-left"
                      >
                        <span className="text-sm font-semibold capitalize text-foreground">
                          {formatShortDate(day)}
                        </span>
                        {isToday && (
                          <span className="text-[11px] font-semibold text-primary">Hari ini</span>
                        )}
                      </button>
                      <div className="space-y-2.5">
                        {daySessions.length === 0 ? (
                          <p className="py-6 text-center text-xs text-muted-foreground">
                            Tidak ada jadwal sesi.
                          </p>
                        ) : (
                          daySessions.map((session) => renderAgendaCard(session))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : viewMode === '1D' ? (
              /* ---- 1-Day Agenda View (also with hourly timeline) ---- */
              <div className="p-4 sm:p-5">
                {(() => {
                  const daySessions = sessionsByDate.get(toDateKey(anchorDate)) || [];
                  if (daySessions.length === 0) {
                    return (
                      <div className="rounded-xl border border-dashed border-border py-14 text-center">
                        <CalendarIcon className="mx-auto mb-2.5 size-8 text-muted-foreground/50" />
                        <p className="text-sm font-medium text-foreground">
                          Tidak ada sesi pada {formatLongDate(anchorDate)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Geser panah samping untuk pindah hari atau pilih tanggal lewat pemilih bulan &amp; tahun.
                        </p>
                      </div>
                    );
                  }
                  return renderHourlyTimelineList(daySessions);
                })()}
              </div>
            ) : (
              /* ---- List View with Vertical Hourly Timeline on the Left ---- */
              <div className="divide-y divide-border/70">
                {listGroups.length === 0 ? (
                  <div className="px-4 py-14 text-center">
                    <Search className="mx-auto mb-2.5 size-8 text-muted-foreground/50" />
                    <p className="text-sm font-medium text-foreground">
                      {searchQuery.trim()
                        ? 'Tidak ada jadwal yang cocok dengan pencarian Anda'
                        : `Belum ada jadwal pada ${formatMonthYear(anchorDate)}`}
                    </p>
                    {searchQuery.trim() && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSearchQuery('')}
                        className="mt-3 h-8 text-xs"
                      >
                        Hapus pencarian
                      </Button>
                    )}
                  </div>
                ) : (
                  listGroups.map(([key, group]) => {
                    const isToday = key === todayKey;
                    return (
                      <div key={key} className="p-4 sm:px-5">
                        <div className="mb-3 flex items-center gap-2 border-b border-border/60 pb-2">
                          <h3 className="text-xs font-semibold capitalize text-foreground">
                            {formatLongDate(group.date)}
                          </h3>
                          {isToday && (
                            <span className="text-[11px] font-semibold text-chart-2">
                              · Hari ini
                            </span>
                          )}
                          <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                            {group.sessions.length} sesi
                          </span>
                        </div>
                        {renderHourlyTimelineList(group.sessions)}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Right integrated arrow rail */}
          <button
            type="button"
            onClick={() => handleNavigate(1)}
            aria-label={getNavLabel(viewMode, 1)}
            title={getNavLabel(viewMode, 1)}
            className="flex w-7 shrink-0 items-center justify-center border-l border-border/70 bg-muted/25 text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-9"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        {/* Quiet Inline Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/20 px-4 py-2.5 text-[11px] text-muted-foreground sm:px-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {programs
              .filter((p) => !hiddenProgramIds.includes(p.program_id))
              .map((p) => (
                <span key={p.program_id} className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: getProgramColor(p.program_id) }}
                  />
                  <span className="max-w-[180px] truncate">{p.name}</span>
                </span>
              ))}
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="size-3 text-chart-3" />
              Lampau / Selesai
            </span>
            <span className="inline-flex items-center gap-1">
              <Ban className="size-3 text-destructive" />
              Dibatalkan
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <RefreshCw className={`size-3 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
        </div>
      </div>

      {/* View by Program Dialog */}
      <Dialog open={programDialogOpen} onOpenChange={setProgramDialogOpen}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
          <DialogHeader className="border-b border-border px-5 pb-4 pt-5 text-left">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <Layers className="size-4 text-primary" />
              View by Program
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Centang program yang ingin ditampilkan di kalender dan atur warna penanda (notch). Perubahan tersimpan ke akun Anda.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {programs.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Belum ada program {mode === 'mentor' ? 'mengajar' : 'yang Anda enroll'}.
              </p>
            ) : (
              programs.map((program) => {
                const isVisible = !hiddenProgramIds.includes(program.program_id);
                const currentColor = getProgramColor(program.program_id);
                return (
                  <div
                    key={program.program_id}
                    className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isVisible}
                        aria-label={`Tampilkan jadwal ${program.name}`}
                        onClick={() => toggleProgramVisibility(program.program_id)}
                        className="mt-0.5 grid size-5 shrink-0 place-items-center rounded border text-primary-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        style={{
                          backgroundColor: isVisible ? currentColor : 'transparent',
                          borderColor: isVisible ? currentColor : 'var(--border)',
                        }}
                      >
                        {isVisible && <Check className="size-3.5" strokeWidth={2.8} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-snug text-foreground">
                          {program.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {program.batch_name || program.category_type || 'Program Aktif'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pl-8">
                      {COLOR_PRESETS.map((preset) => {
                        const selected =
                          currentColor.toLowerCase() === preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.hex}
                            type="button"
                            title={preset.label}
                            aria-label={`Warna ${preset.label} untuk ${program.name}`}
                            onClick={() =>
                              changeProgramColor(program.program_id, preset.hex)
                            }
                            className={`size-5 rounded-full transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              selected
                                ? 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-card'
                                : 'hover:scale-110'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          />
                        );
                      })}
                      <label
                        title="Pilih warna kustom"
                        className="ml-1 inline-flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        <input
                          type="color"
                          value={currentColor}
                          onChange={(e) =>
                            changeProgramColor(program.program_id, e.target.value)
                          }
                          className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span>Kustom</span>
                      </label>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <DialogFooter className="border-t border-border bg-muted/20 px-5 py-3">
            <div className="flex w-full items-center justify-between">
              <span className="text-[11px] text-muted-foreground">
                {savingPref ? 'Menyimpan preferensi…' : 'Tersimpan otomatis di akun Anda'}
              </span>
              <Button
                type="button"
                size="sm"
                onClick={() => setProgramDialogOpen(false)}
                className="h-8 px-4 text-xs"
              >
                Selesai
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Session / Date Detail Popup */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="flex max-h-[86vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="border-b border-border px-5 pb-4 pt-5 text-left">
            <DialogTitle className="text-base font-semibold capitalize">
              {detailDate ? formatLongDate(detailDate) : 'Detail Sesi'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {detailSessions.length > 0
                ? `${detailSessions.length} sesi terjadwal pada tanggal ini.`
                : 'Tidak ada sesi terjadwal pada tanggal ini.'}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {detailSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-10 text-center">
                <CalendarIcon className="mx-auto mb-2 size-8 text-muted-foreground/45" />
                <p className="text-sm font-medium text-foreground">
                  Tidak ada sesi pada tanggal ini
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {mode === 'student'
                    ? 'Pengaturan jadwal kelas dengan mentor dilakukan melalui menu My Programs → Detail Program.'
                    : 'Belum ada penugasan sesi mengajar pada tanggal ini.'}
                </p>
              </div>
            ) : (
              detailSessions.map((session) => {
                const color = getProgramColor(session.program_id);
                const statusMeta = getSessionStatusMeta(session);
                const isFocused = focusedSessionId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`overflow-hidden rounded-xl border bg-card ${
                      statusMeta.isCancelled
                        ? 'border-dashed border-destructive/50'
                        : isFocused
                          ? 'border-primary/60 ring-1 ring-primary/25'
                          : 'border-border'
                    }`}
                  >
                    <div
                      className={`h-1 ${statusMeta.isCancelled ? 'bg-destructive' : ''}`}
                      style={statusMeta.isCancelled ? undefined : { backgroundColor: color }}
                    />
                    <div className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            {session.program_name}
                            {session.batch_name ? ` · ${session.batch_name}` : ''}
                          </p>
                          <h3
                            className={`mt-0.5 text-sm font-semibold leading-snug text-foreground ${
                              statusMeta.isCancelled ? 'line-through text-muted-foreground' : ''
                            }`}
                          >
                            {session.title}
                          </h3>
                        </div>
                        <span className={`shrink-0 text-xs font-semibold ${statusMeta.textClass}`}>
                          {statusMeta.label}
                        </span>
                      </div>

                      {session.description && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {session.description}
                        </p>
                      )}

                      <div className="space-y-1.5 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Clock className="size-3.5 shrink-0" />
                          <span className="tabular-nums">
                            {formatTime(session.starts_at)} – {formatTime(session.ends_at)}{' '}
                            {session.timezone === 'Asia/Jakarta' ? 'WIB' : session.timezone || ''}
                          </span>
                          {session.mode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-foreground">{session.mode}</span>
                            </>
                          )}
                        </div>
                        {session.location && (
                          <div className="flex items-center gap-2">
                            <MapPin className="size-3.5 shrink-0" />
                            <span>{session.location}</span>
                          </div>
                        )}
                        {session.mentor_assignments &&
                          session.mentor_assignments.length > 0 && (
                            <div className="flex items-start gap-2">
                              <Users className="mt-0.5 size-3.5 shrink-0" />
                              <span>
                                {session.mentor_assignments
                                  .map((m) => m.mentor?.name)
                                  .filter(Boolean)
                                  .join(', ')}
                              </span>
                            </div>
                          )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                        {session.meeting_url && !statusMeta.isCancelled && (
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1.5 rounded-lg text-xs"
                          >
                            <a
                              href={session.meeting_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Video className="size-3.5" />
                              Link Kelas Online
                            </a>
                          </Button>
                        )}

                        {mode === 'student' && session.access_id && (
                          <Button
                            asChild
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg text-xs"
                          >
                            <Link href={`/workspace/accesses/${session.access_id}`}>
                              Detail Program
                              <ArrowUpRight className="size-3.5" />
                            </Link>
                          </Button>
                        )}

                        {mode === 'mentor' && !statusMeta.isCancelled && (
                          <MentorSessionModal
                            sessionId={session.id}
                            sessionTitle={session.title}
                            isLogged={Boolean(session.is_logged)}
                            meetingUrl={session.meeting_url || undefined}
                            onSuccess={() => void handleRefresh()}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <DialogFooter className="border-t border-border bg-muted/20 px-5 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDetailDialogOpen(false)}
              className="h-8 px-4 text-xs"
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DB-backed To-Do Note Dialog */}
      <ScheduleNoteDialog
        open={noteDialogOpen}
        onOpenChange={setNoteDialogOpen}
        onUncheckedCountChange={setUncheckedTodoCount}
      />

      {/* Mentor-Only Teaching Available Time Dialog (Crossed Tools Icon) */}
      {mode === 'mentor' && (
        <TeachingAvailableTimeDialog
          open={availableTimeDialogOpen}
          onOpenChange={setAvailableTimeDialogOpen}
        />
      )}
    </section>
  );
}
