'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { apiService } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';

type SlotStatus =
  | 'available'
  | 'selected'
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'canceled'
  | 'reschedule'
  | 'expired';

type TeachingMode = 'ONLINE' | 'OFFLINE' | 'HYBRID';
type RepeatType = 'daily' | 'weekly' | 'monthly';

interface TopicOption {
  id: number;
  name: string;
  code?: string;
}

interface BranchOption {
  id: number;
  name: string;
  code?: string;
  type?: string;
}

interface MentorOption {
  id: number;
  name: string;
  branch_id?: number | null;
  branch?: BranchOption | null;
  learning_topics?: TopicOption[];
  learning_topic?: string;
}

interface RoomOption {
  id: number;
  room_name: string;
  type?: string;
  branch_id?: number | null;
  capacity?: number;
}

interface SlotRecord {
  id: number;
  mentor_id: number;
  date: string;
  day_name: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  learning_topic: string;
  teaching_mode: TeachingMode;
  slot_status: SlotStatus;
  location?: string;
  notes?: string;
  mentor?: MentorOption | null;
  mentor_branch?: BranchOption | null;
  branch_id?: number | null;
  branch?: BranchOption | null;
  physical_room_id?: number | null;
  physical_room?: { id: number; room_name: string; code?: string } | null;
  student?: { id: number; name: string; email?: string } | null;
}

interface SlotStats {
  all: number;
  active: number;
  by_status: Record<SlotStatus, number>;
}

const STATUS_ORDER: SlotStatus[] = [
  'available',
  'selected',
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'canceled',
  'reschedule',
  'expired',
];

const STATUS_META: Record<
  SlotStatus,
  { label: string; badgeClass: string; textClass: string; cardActiveClass: string; selectClass: string }
> = {
  available: {
    label: 'Available',
    badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    cardActiveClass: 'border-emerald-500/50 bg-emerald-500/10',
    selectClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  selected: {
    label: 'Selected',
    badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
    textClass: 'text-sky-700 dark:text-sky-300',
    cardActiveClass: 'border-sky-500/50 bg-sky-500/10',
    selectClass: 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  pending: {
    label: 'Pending',
    badgeClass: 'bg-chart-4/15 text-chart-4',
    textClass: 'text-chart-4',
    cardActiveClass: 'border-chart-4/60 bg-chart-4/12',
    selectClass: 'border-chart-4/45 bg-chart-4/12 text-chart-4',
  },
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'bg-chart-2/15 text-chart-2',
    textClass: 'text-chart-2',
    cardActiveClass: 'border-chart-2/50 bg-chart-2/10',
    selectClass: 'border-chart-2/35 bg-chart-2/10 text-chart-2',
  },
  in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    cardActiveClass: 'border-indigo-500/50 bg-indigo-500/10',
    selectClass: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-chart-3/15 text-chart-3',
    textClass: 'text-chart-3',
    cardActiveClass: 'border-chart-3/50 bg-chart-3/10',
    selectClass: 'border-chart-3/35 bg-chart-3/10 text-chart-3',
  },
  canceled: {
    label: 'Canceled',
    badgeClass: 'bg-chart-5/15 text-chart-5',
    textClass: 'text-chart-5',
    cardActiveClass: 'border-chart-5/50 bg-chart-5/10',
    selectClass: 'border-chart-5/35 bg-chart-5/10 text-chart-5',
  },
  reschedule: {
    label: 'Reschedule',
    badgeClass: 'bg-orange-500/12 text-orange-700 dark:text-orange-300',
    textClass: 'text-orange-700 dark:text-orange-300',
    cardActiveClass: 'border-orange-500/50 bg-orange-500/10',
    selectClass: 'border-orange-500/35 bg-orange-500/10 text-orange-700 dark:text-orange-300',
  },
  expired: {
    label: 'Expired',
    badgeClass: 'bg-muted text-muted-foreground',
    textClass: 'text-muted-foreground',
    cardActiveClass: 'border-foreground/30 bg-muted/80',
    selectClass: 'border-border bg-muted text-muted-foreground',
  },
};

const REPEAT_OPTIONS: Array<{ value: RepeatType; label: string; unit: string }> = [
  { value: 'daily', label: 'Berulang Harian', unit: 'hari' },
  { value: 'weekly', label: 'Berulang Pekanan', unit: 'pekan' },
  { value: 'monthly', label: 'Berulang Bulanan', unit: 'bulan' },
];

const DAY_CHIPS = [
  { value: 1, label: 'Sen' },
  { value: 2, label: 'Sel' },
  { value: 3, label: 'Rab' },
  { value: 4, label: 'Kam' },
  { value: 5, label: 'Jum' },
  { value: 6, label: 'Sab' },
  { value: 0, label: 'Min' },
];

const PAGE_SIZES = [6, 12, 15, 24];

const EMPTY_STATS: SlotStats = {
  all: 0,
  active: 0,
  by_status: {
    available: 0,
    selected: 0,
    pending: 0,
    confirmed: 0,
    in_progress: 0,
    completed: 0,
    canceled: 0,
    reschedule: 0,
    expired: 0,
  },
};

function computeDuration(start: string, end: string): number {
  const [sh, sm] = String(start || '').split(':').map(Number);
  const [eh, em] = String(end || '').split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  return Math.max(0, eh * 60 + em - (sh * 60 + sm));
}

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function getPlusDaysStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function estimateRecurringDatesCount(params: {
  startDate: string;
  endDate: string;
  repeatType: RepeatType;
  repeatInterval: number;
  daysOfWeek: number[];
}): number {
  const sm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.startDate);
  const em = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.endDate);
  if (!sm || !em) return 0;
  const start = new Date(Date.UTC(Number(sm[1]), Number(sm[2]) - 1, Number(sm[3])));
  const end = new Date(Date.UTC(Number(em[1]), Number(em[2]) - 1, Number(em[3])));
  if (end < start) return 0;
  const interval = Math.max(1, Math.min(36, Math.floor(params.repeatInterval || 1)));
  const cap = 120;
  let count = 0;

  if (params.repeatType === 'daily') {
    const c = new Date(start.getTime());
    let safety = 0;
    while (c <= end && count < cap && safety < 400) {
      safety += 1;
      count += 1;
      c.setUTCDate(c.getUTCDate() + interval);
    }
    return count;
  }

  if (params.repeatType === 'monthly') {
    const y0 = start.getUTCFullYear();
    const m0 = start.getUTCMonth();
    const anchorDay = start.getUTCDate();
    for (let k = 0; k < 48 && count < cap; k += 1) {
      const totalM = y0 * 12 + m0 + k * interval;
      const y = Math.floor(totalM / 12);
      const m = totalM % 12;
      const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const cand = new Date(Date.UTC(y, m, Math.min(anchorDay, lastDay)));
      if (cand > end) break;
      if (cand >= start) count += 1;
    }
    return count;
  }

  const allowed = new Set(params.daysOfWeek);
  if (allowed.size === 0) return 0;
  const anchor = new Date(start.getTime());
  anchor.setUTCDate(anchor.getUTCDate() - anchor.getUTCDay());
  const msWeek = 7 * 24 * 60 * 60 * 1000;
  const c = new Date(start.getTime());
  let safety = 0;
  while (c <= end && count < cap && safety < 400) {
    safety += 1;
    const weekDiff = Math.floor((c.getTime() - anchor.getTime()) / msWeek);
    if (weekDiff % interval === 0 && allowed.has(c.getUTCDay())) count += 1;
    c.setUTCDate(c.getUTCDate() + 1);
  }
  return count;
}

export default function ScheduleAvailableTimeView() {
  const [slots, setSlots] = useState<SlotRecord[]>([]);
  const [stats, setStats] = useState<SlotStats>(EMPTY_STATS);
  const [mentors, setMentors] = useState<MentorOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Collapsible stats dropdown state
  const [statsExpanded, setStatsExpanded] = useState(false);

  // View / Filters / Pagination
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [mentorFilter, setMentorFilter] = useState('all');
  const [mentorBranchFilter, setMentorBranchFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Floating bottom-right panel
  const [panelOpen, setPanelOpen] = useState(false);

  // Single slot create / edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<SlotRecord | null>(null);
  const [formMentorId, setFormMentorId] = useState('');
  const [formTopic, setFormTopic] = useState('');
  const [formDate, setFormDate] = useState(getTodayStr());
  const [formStartTime, setFormStartTime] = useState('09:00');
  const [formEndTime, setFormEndTime] = useState('10:30');
  const [formBranchId, setFormBranchId] = useState('');
  const [formRoomId, setFormRoomId] = useState('none');
  const [formMode, setFormMode] = useState<TeachingMode>('ONLINE');
  const [formStatus, setFormStatus] = useState<SlotStatus>('available');
  const [formLocation, setFormLocation] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Bulk generate modal (daily / weekly / monthly recurrence until end date)
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMentorId, setBulkMentorId] = useState('');
  const [bulkTopic, setBulkTopic] = useState('');
  const [bulkStartDate, setBulkStartDate] = useState(getTodayStr());
  const [bulkEndDate, setBulkEndDate] = useState(getPlusDaysStr(14));
  const [bulkRepeatType, setBulkRepeatType] = useState<RepeatType>('weekly');
  const [bulkRepeatInterval, setBulkRepeatInterval] = useState(1);
  const [bulkDays, setBulkDays] = useState<number[]>([1, 3, 5]);
  const [bulkStartTime, setBulkStartTime] = useState('09:00');
  const [bulkEndTime, setBulkEndTime] = useState('12:00');
  const [bulkDuration, setBulkDuration] = useState(90);
  const [bulkBreak, setBulkBreak] = useState(15);
  const [bulkBranchId, setBulkBranchId] = useState('');
  const [bulkRoomId, setBulkRoomId] = useState('none');
  const [bulkMode, setBulkMode] = useState<TeachingMode>('ONLINE');
  const [bulkStatus, setBulkStatus] = useState<SlotStatus>('available');
  const [bulkLocation, setBulkLocation] = useState('');
  const [bulkNotes, setBulkNotes] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // Inline status update / Forward / Delete state
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);
  const [forwardingId, setForwardingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SlotRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadReferences = useCallback(async () => {
    try {
      const [mentorRes, branchRes, roomRes] = await Promise.all([
        apiService.learning.mentors.list({ per_page: 100 }),
        apiService.auth.getBranches(),
        apiService.physicalRooms.list({ all: 1 }),
      ]);
      const mentorData = Array.isArray(mentorRes?.data)
        ? mentorRes.data
        : Array.isArray(mentorRes?.data?.data)
          ? mentorRes.data.data
          : [];
      setMentors(mentorData);
      setBranches(Array.isArray(branchRes?.data) ? branchRes.data : []);
      setRooms(Array.isArray(roomRes?.data) ? roomRes.data : []);
    } catch {
      // Non-blocking reference fetch failure
    }
  }, []);

  const loadSlots = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.learning.availableTimes.list({
        mentor_id: mentorFilter !== 'all' ? mentorFilter : undefined,
        mentor_branch_id: mentorBranchFilter !== 'all' ? mentorBranchFilter : undefined,
        branch_id: branchFilter !== 'all' ? branchFilter : undefined,
        teaching_mode: modeFilter !== 'all' ? modeFilter : undefined,
        slot_status: statusFilter !== 'all' ? statusFilter : undefined,
        start_date: startDateFilter || undefined,
        end_date: endDateFilter || undefined,
        learning_topic: search.trim() || undefined,
        page,
        per_page: perPage,
      });
      setSlots(Array.isArray(res?.data) ? res.data : []);
      if (res?.stats) {
        setStats({
          all: Number(res.stats.all || 0),
          active: Number(res.stats.active || 0),
          by_status: {
            ...EMPTY_STATS.by_status,
            ...(res.stats.by_status || {}),
          },
        });
      }
      if (res?.meta) {
        setTotalPages(Number(res.meta.last_page || 1));
        setTotalItems(Number(res.meta.total || 0));
      }
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Gagal memuat daftar Available Time.'));
      setSlots([]);
    } finally {
      setIsLoading(false);
    }
  }, [
    mentorFilter,
    mentorBranchFilter,
    branchFilter,
    modeFilter,
    statusFilter,
    startDateFilter,
    endDateFilter,
    search,
    page,
    perPage,
  ]);

  useEffect(() => {
    void loadReferences();
  }, [loadReferences]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  // Derived helpers for Single Slot Form
  const selectedFormMentor = useMemo(
    () => mentors.find((m) => String(m.id) === String(formMentorId)) || null,
    [mentors, formMentorId]
  );
  const selectedFormMentorTopics = useMemo<TopicOption[]>(() => {
    if (!selectedFormMentor) return [];
    if (Array.isArray(selectedFormMentor.learning_topics) && selectedFormMentor.learning_topics.length > 0) {
      return selectedFormMentor.learning_topics;
    }
    if (selectedFormMentor.learning_topic) {
      return selectedFormMentor.learning_topic
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name, i) => ({ id: i + 1, name }));
    }
    return [];
  }, [selectedFormMentor]);
  const selectedFormMentorBranch = useMemo(
    () =>
      branches.find((b) => Number(b.id) === Number(selectedFormMentor?.branch_id)) ||
      selectedFormMentor?.branch ||
      null,
    [branches, selectedFormMentor]
  );
  const filteredFormRooms = useMemo(
    () =>
      formBranchId
        ? rooms.filter((r) => Number(r.branch_id) === Number(formBranchId))
        : rooms,
    [rooms, formBranchId]
  );
  const formDuration = useMemo(() => computeDuration(formStartTime, formEndTime), [formStartTime, formEndTime]);

  // Derived helpers for Bulk Generate Form
  const selectedBulkMentor = useMemo(
    () => mentors.find((m) => String(m.id) === String(bulkMentorId)) || null,
    [mentors, bulkMentorId]
  );
  const selectedBulkMentorTopics = useMemo<TopicOption[]>(() => {
    if (!selectedBulkMentor) return [];
    if (Array.isArray(selectedBulkMentor.learning_topics) && selectedBulkMentor.learning_topics.length > 0) {
      return selectedBulkMentor.learning_topics;
    }
    if (selectedBulkMentor.learning_topic) {
      return selectedBulkMentor.learning_topic
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name, i) => ({ id: i + 1, name }));
    }
    return [];
  }, [selectedBulkMentor]);
  const filteredBulkRooms = useMemo(
    () =>
      bulkBranchId
        ? rooms.filter((r) => Number(r.branch_id) === Number(bulkBranchId))
        : rooms,
    [rooms, bulkBranchId]
  );

  const bulkPreview = useMemo(() => {
    const dateCount = estimateRecurringDatesCount({
      startDate: bulkStartDate,
      endDate: bulkEndDate,
      repeatType: bulkRepeatType,
      repeatInterval: bulkRepeatInterval,
      daysOfWeek: bulkDays,
    });
    const windowMin = computeDuration(bulkStartTime, bulkEndTime);
    const dur = Math.max(15, Number(bulkDuration) || 90);
    const brk = Math.max(0, Number(bulkBreak) || 0);
    let perDay = 0;
    if (windowMin >= dur) {
      perDay = Math.floor((windowMin - dur) / (dur + brk)) + 1;
    }
    return { dateCount, perDay, total: Math.min(120, dateCount * perDay) };
  }, [
    bulkStartDate,
    bulkEndDate,
    bulkRepeatType,
    bulkRepeatInterval,
    bulkDays,
    bulkStartTime,
    bulkEndTime,
    bulkDuration,
    bulkBreak,
  ]);

  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (mentorFilter !== 'all' ? 1 : 0) +
    (mentorBranchFilter !== 'all' ? 1 : 0) +
    (branchFilter !== 'all' ? 1 : 0) +
    (modeFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (startDateFilter ? 1 : 0) +
    (endDateFilter ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setSearchDraft('');
    setMentorFilter('all');
    setMentorBranchFilter('all');
    setBranchFilter('all');
    setModeFilter('all');
    setStatusFilter('all');
    setStartDateFilter('');
    setEndDateFilter('');
    setPage(1);
  };

  const applyStatusFilter = (nextStatus: string) => {
    setStatusFilter((prev) => (prev === nextStatus ? 'all' : nextStatus));
    setPage(1);
  };

  const openCreateModal = () => {
    const firstMentor = mentors[0] || null;
    const firstTopic =
      firstMentor?.learning_topics?.[0]?.name ||
      (firstMentor?.learning_topic ? firstMentor.learning_topic.split(',')[0].trim() : '');
    setEditingSlot(null);
    setFormMentorId(firstMentor ? String(firstMentor.id) : '');
    setFormTopic(firstTopic);
    setFormDate(getTodayStr());
    setFormStartTime('09:00');
    setFormEndTime('10:30');
    setFormBranchId(firstMentor?.branch_id ? String(firstMentor.branch_id) : branches[0] ? String(branches[0].id) : '');
    setFormRoomId('none');
    setFormMode('ONLINE');
    setFormStatus('available');
    setFormLocation('Google Meet / Zoom');
    setFormNotes('');
    setFormOpen(true);
  };

  const openEditModal = (slot: SlotRecord) => {
    setEditingSlot(slot);
    setFormMentorId(String(slot.mentor_id));
    setFormTopic(slot.learning_topic || '');
    setFormDate(slot.date || getTodayStr());
    setFormStartTime(slot.start_time || '09:00');
    setFormEndTime(slot.end_time || '10:30');
    setFormBranchId(slot.branch_id ? String(slot.branch_id) : slot.mentor_branch?.id ? String(slot.mentor_branch.id) : '');
    setFormRoomId(slot.physical_room_id || slot.physical_room?.id ? String(slot.physical_room_id || slot.physical_room?.id) : 'none');
    setFormMode(slot.teaching_mode || 'ONLINE');
    setFormStatus(slot.slot_status || 'available');
    setFormLocation(slot.location || '');
    setFormNotes(slot.notes || '');
    setFormOpen(true);
  };

  const openBulkModal = () => {
    const firstMentor = mentors[0] || null;
    const firstTopic =
      firstMentor?.learning_topics?.[0]?.name ||
      (firstMentor?.learning_topic ? firstMentor.learning_topic.split(',')[0].trim() : '');
    setBulkMentorId(firstMentor ? String(firstMentor.id) : '');
    setBulkTopic(firstTopic);
    setBulkStartDate(getTodayStr());
    setBulkEndDate(getPlusDaysStr(14));
    setBulkRepeatType('weekly');
    setBulkRepeatInterval(1);
    setBulkDays([1, 3, 5]);
    setBulkStartTime('09:00');
    setBulkEndTime('12:00');
    setBulkDuration(90);
    setBulkBreak(15);
    setBulkBranchId(firstMentor?.branch_id ? String(firstMentor.branch_id) : branches[0] ? String(branches[0].id) : '');
    setBulkRoomId('none');
    setBulkMode('ONLINE');
    setBulkStatus('available');
    setBulkLocation('Google Meet / Ruang Cabang');
    setBulkNotes('');
    setBulkOpen(true);
  };

  const handleFormMentorChange = (mentorIdStr: string) => {
    setFormMentorId(mentorIdStr);
    const m = mentors.find((x) => String(x.id) === mentorIdStr);
    if (m) {
      const firstTopic =
        m.learning_topics?.[0]?.name || (m.learning_topic ? m.learning_topic.split(',')[0].trim() : '');
      setFormTopic(firstTopic);
      if (m.branch_id && !formBranchId) {
        setFormBranchId(String(m.branch_id));
      }
    }
  };

  const handleBulkMentorChange = (mentorIdStr: string) => {
    setBulkMentorId(mentorIdStr);
    const m = mentors.find((x) => String(x.id) === mentorIdStr);
    if (m) {
      const firstTopic =
        m.learning_topics?.[0]?.name || (m.learning_topic ? m.learning_topic.split(',')[0].trim() : '');
      setBulkTopic(firstTopic);
      if (m.branch_id) {
        setBulkBranchId(String(m.branch_id));
        setBulkRoomId('none');
      }
    }
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMentorId) {
      alertActions.error('Pilih mentor terlebih dahulu.');
      return;
    }
    if (formDuration <= 0) {
      alertActions.error('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        mentor_id: Number(formMentorId),
        branch_id: formBranchId ? Number(formBranchId) : null,
        physical_room_id: formRoomId !== 'none' && formMode !== 'ONLINE' ? Number(formRoomId) : null,
        learning_topic: formTopic.trim() || 'Umum',
        date: formDate,
        start_time: formStartTime,
        end_time: formEndTime,
        teaching_mode: formMode,
        slot_status: formStatus,
        location: formLocation.trim(),
        notes: formNotes.trim(),
      };
      if (editingSlot) {
        await apiService.learning.availableTimes.update(editingSlot.id, payload);
        alertActions.success('Slot jadwal berhasil diperbarui.');
      } else {
        await apiService.learning.availableTimes.create(payload);
        alertActions.success('Slot jadwal baru berhasil ditambahkan.');
      }
      setFormOpen(false);
      await loadSlots();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menyimpan slot jadwal.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleInlineStatusChange = async (slot: SlotRecord, nextStatus: SlotStatus) => {
    if (nextStatus === slot.slot_status) return;
    setUpdatingStatusId(slot.id);
    try {
      await apiService.learning.availableTimes.update(slot.id, { slot_status: nextStatus });
      alertActions.success(`Status diubah ke ${STATUS_META[nextStatus].label}.`);
      await loadSlots();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal memperbarui status slot.'));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleBulkGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkMentorId) {
      alertActions.error('Pilih mentor terlebih dahulu.');
      return;
    }
    if (bulkRepeatType === 'weekly' && bulkDays.length === 0) {
      alertActions.error('Pilih minimal satu hari dalam seminggu.');
      return;
    }
    if (bulkEndDate < bulkStartDate) {
      alertActions.error('Tanggal selesai pengulangan harus sama atau setelah tanggal mulai.');
      return;
    }
    setIsGenerating(true);
    try {
      const res = await apiService.learning.availableTimes.bulkGenerate({
        mentor_id: Number(bulkMentorId),
        branch_id: bulkBranchId ? Number(bulkBranchId) : null,
        physical_room_id: bulkRoomId !== 'none' && bulkMode !== 'ONLINE' ? Number(bulkRoomId) : null,
        learning_topic: bulkTopic.trim() || 'Umum',
        start_date: bulkStartDate,
        end_date: bulkEndDate,
        repeat_type: bulkRepeatType,
        repeat_interval: Math.max(1, Number(bulkRepeatInterval) || 1),
        days_of_week: bulkRepeatType === 'weekly' ? bulkDays : undefined,
        start_time: bulkStartTime,
        end_time: bulkEndTime,
        duration_minutes: Math.max(15, Number(bulkDuration) || 90),
        break_minutes: Math.max(0, Number(bulkBreak) || 0),
        teaching_mode: bulkMode,
        slot_status: bulkStatus,
        location: bulkLocation.trim(),
        notes: bulkNotes.trim(),
      });
      alertActions.success(res?.message || 'Slot massal berhasil dibuat.');
      setBulkOpen(false);
      await loadSlots();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal melakukan generate massal.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleForwardToStudent = async (slot: SlotRecord) => {
    setForwardingId(slot.id);
    try {
      await apiService.learning.availableTimes.forwardToStudent(slot.id);
      alertActions.success(`Slot ${slot.mentor?.name || ''} diteruskan ke student (Available).`);
      await loadSlots();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal meneruskan slot ke student.'));
    } finally {
      setForwardingId(null);
    }
  };

  const handleDeleteSlot = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await apiService.learning.availableTimes.remove(deleteTarget.id);
      alertActions.success('Slot jadwal berhasil dihapus.');
      setDeleteTarget(null);
      await loadSlots();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menghapus slot jadwal.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleBulkDay = (dayVal: number) => {
    setBulkDays((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal]
    );
  };

  const renderInlineStatusSelect = (slot: SlotRecord) => {
    const statusMeta = STATUS_META[slot.slot_status] || STATUS_META.available;
    const isBusy = updatingStatusId === slot.id;
    return (
      <div className="flex items-center gap-1">
        <Select
          value={slot.slot_status}
          disabled={isBusy}
          onValueChange={(v) => void handleInlineStatusChange(slot, v as SlotStatus)}
        >
          <SelectTrigger
            className={cn(
              'h-7 w-[124px] px-2 text-[11px] font-semibold transition-colors',
              statusMeta.selectClass
            )}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_ORDER.map((st) => (
              <SelectItem key={st} value={st} className="text-xs">
                <span className={cn('font-medium', STATUS_META[st].textClass)}>
                  {STATUS_META[st].label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isBusy && <Loader2 className="size-3.5 animate-spin text-chart-4" />}
      </div>
    );
  };

  const activeRepeatUnit =
    REPEAT_OPTIONS.find((o) => o.value === bulkRepeatType)?.unit || 'pekan';

  return (
    <div className="space-y-4 pb-24">
      {/* Header Card */}
      <Card className="border-border bg-card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
              <CalendarClock className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">Available Time</h1>
              <p className="text-xs text-muted-foreground">
                Kelola slot jadwal mentor secara satuan atau berulang (harian, pekanan, bulanan). Status dapat diubah langsung dari tabel maupun kartu.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openBulkModal}
              className="gap-1.5 border-chart-4/40 text-chart-4 hover:bg-chart-4/10 hover:text-chart-4"
            >
              <Layers className="size-4" />
              Generate Massal
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={openCreateModal}
              className="gap-1.5 bg-chart-4 text-white hover:bg-chart-4/90"
            >
              <Plus className="size-4" />
              Tambah Slot
            </Button>
          </div>
        </div>
      </Card>

      {/* Collapsible Dropdown Statistics Panel */}
      <Card className="overflow-hidden border-border bg-card">
        <button
          type="button"
          onClick={() => setStatsExpanded((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Ringkasan Statistik
            </span>
            <span className="text-xs text-foreground">
              All Schedule:{' '}
              <strong className="font-bold tabular-nums text-foreground">{stats.all}</strong>
            </span>
            <span className="text-xs text-foreground">
              Schedule Active:{' '}
              <strong className="font-bold tabular-nums text-chart-4">{stats.active}</strong>
            </span>
            {stats.by_status.pending > 0 && (
              <span className="text-xs text-chart-4">
                · <strong className="font-semibold tabular-nums">{stats.by_status.pending}</strong> menunggu persetujuan
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className="text-xs text-muted-foreground">
                · Filter:{' '}
                <strong className="font-semibold text-foreground">
                  {statusFilter === 'active'
                    ? 'Schedule Active'
                    : STATUS_META[statusFilter as SlotStatus]?.label || statusFilter}
                </strong>
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-chart-4">
            <span>{statsExpanded ? 'Tutup' : 'Lihat Semua Status'}</span>
            <ChevronDown
              className={cn(
                'size-4 transition-transform duration-200',
                statsExpanded && 'rotate-180'
              )}
            />
          </div>
        </button>

        <AnimatePresence initial={false}>
          {statsExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-border"
            >
              <div className="space-y-3 bg-muted/20 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => { setStatusFilter('all'); setPage(1); }}
                    className={cn(
                      'flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors',
                      statusFilter === 'all'
                        ? 'border-chart-4 bg-chart-4/10'
                        : 'border-border bg-card hover:bg-muted/50'
                    )}
                  >
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">All Schedule</p>
                      <p className="text-[11px] text-muted-foreground/80">Seluruh slot terjadwal & riwayat</p>
                    </div>
                    <span className="text-2xl font-bold tabular-nums text-foreground">{stats.all}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyStatusFilter('active')}
                    className={cn(
                      'flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors',
                      statusFilter === 'active'
                        ? 'border-chart-4 bg-chart-4/10'
                        : 'border-border bg-card hover:bg-muted/50'
                    )}
                  >
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Schedule Active</p>
                      <p className="text-[11px] text-muted-foreground/80">
                        Available, Selected, Pending, Confirmed, In Progress, Reschedule
                      </p>
                    </div>
                    <span className="text-2xl font-bold tabular-nums text-chart-4">{stats.active}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {STATUS_ORDER.map((st) => {
                    const meta = STATUS_META[st];
                    const isActive = statusFilter === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => applyStatusFilter(st)}
                        className={cn(
                          'flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors',
                          isActive ? meta.cardActiveClass : 'border-border bg-card hover:bg-muted/50'
                        )}
                      >
                        <span className={cn('text-xs font-medium', meta.textClass)}>{meta.label}</span>
                        <span className="text-sm font-bold tabular-nums text-foreground">
                          {stats.by_status[st] ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* Active Filter Strip */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-chart-4/30 bg-chart-4/5 px-3 py-2 text-xs">
          <span className="text-muted-foreground">
            Menampilkan <strong className="tabular-nums text-foreground">{totalItems}</strong> slot dengan{' '}
            <strong className="tabular-nums text-chart-4">{activeFilterCount}</strong> filter aktif.
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="h-7 gap-1 px-2 text-xs text-chart-4 hover:bg-chart-4/10 hover:text-chart-4"
          >
            <RotateCcw className="size-3.5" />
            Reset Filter
          </Button>
        </div>
      )}

      {/* Main Content Card */}
      <Card className="overflow-hidden border-border bg-card">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-chart-4" />
            <span>Memuat slot jadwal mentor...</span>
          </div>
        ) : errorMsg ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <p className="text-sm text-destructive">{errorMsg}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadSlots()}>
              Coba Lagi
            </Button>
          </div>
        ) : slots.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <CalendarClock className="size-8 text-muted-foreground/50" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Belum ada slot jadwal yang sesuai</p>
              <p className="text-xs text-muted-foreground">
                Tambahkan slot baru secara satuan, generate berulang, atau ubah filter pencarian.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={openCreateModal}
              className="gap-1.5 bg-chart-4 text-white hover:bg-chart-4/90"
            >
              <Plus className="size-4" />
              Tambah Slot Pertama
            </Button>
          </div>
        ) : viewMode === 'list' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-3.5 py-3">Tanggal</th>
                  <th className="px-3 py-3">Hari</th>
                  <th className="px-3 py-3">Jam Mulai</th>
                  <th className="px-3 py-3">Jam Selesai</th>
                  <th className="px-3 py-3">Nama Mentor</th>
                  <th className="px-3 py-3">Durasi</th>
                  <th className="px-3 py-3">Learning Topic</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Cabang Asal Mentor</th>
                  <th className="px-3 py-3">Cabang Program</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3.5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {slots.map((slot) => (
                  <tr key={slot.id} className="transition-colors hover:bg-muted/30">
                    <td className="px-3.5 py-3 align-middle font-medium tabular-nums text-foreground">
                      {slot.date}
                    </td>
                    <td className="px-3 py-3 align-middle text-foreground">{slot.day_name}</td>
                    <td className="px-3 py-3 align-middle font-medium tabular-nums text-foreground">
                      {slot.start_time}
                    </td>
                    <td className="px-3 py-3 align-middle font-medium tabular-nums text-foreground">
                      {slot.end_time}
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <div className="font-semibold text-foreground">
                        {slot.mentor?.name || `Mentor #${slot.mentor_id}`}
                      </div>
                      {slot.student && (
                        <div className="mt-0.5 text-[10px] text-muted-foreground">
                          Student: {slot.student.name}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-middle tabular-nums text-foreground">
                      {slot.duration_minutes} mnt
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <div className="max-w-[180px] font-medium text-foreground">
                        {slot.learning_topic}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-middle">
                      {renderInlineStatusSelect(slot)}
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <div className="text-foreground">{slot.mentor_branch?.name || '-'}</div>
                      {slot.mentor_branch?.type && (
                        <div className="text-[10px] text-muted-foreground">
                          {slot.mentor_branch.type}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <div className="text-foreground">{slot.branch?.name || '-'}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {slot.branch?.type || ''}
                        {slot.physical_room?.room_name ? ` · ${slot.physical_room.room_name}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <span className="font-semibold tracking-wide text-foreground">
                        {slot.teaching_mode}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 align-middle">
                      <div className="flex items-center justify-end gap-1">
                        {slot.slot_status === 'pending' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={forwardingId === slot.id}
                            onClick={() => void handleForwardToStudent(slot)}
                            title="Setujui & Teruskan ke Student"
                            className="h-7 gap-1 border-chart-4/40 px-2 text-[11px] text-chart-4 hover:bg-chart-4/10 hover:text-chart-4"
                          >
                            {forwardingId === slot.id ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Send className="size-3" />
                            )}
                            Teruskan
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(slot)}
                          className="size-7 text-muted-foreground hover:text-foreground"
                          title="Edit Slot"
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(slot)}
                          className="size-7 text-muted-foreground hover:text-destructive"
                          title="Hapus Slot"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {slots.map((slot) => (
              <div
                key={slot.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-chart-4/40"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold tabular-nums text-foreground">
                        {slot.day_name}, {slot.date}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
                        <Clock className="size-3" />
                        {slot.start_time} – {slot.end_time} · {slot.duration_minutes} mnt
                      </p>
                    </div>
                    {renderInlineStatusSelect(slot)}
                  </div>

                  <div className="space-y-1 border-t border-border pt-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {slot.mentor?.name || `Mentor #${slot.mentor_id}`}
                      </span>
                      <span className="text-[11px] font-semibold text-chart-4">
                        {slot.teaching_mode}
                      </span>
                    </div>
                    <p className="text-muted-foreground">{slot.learning_topic}</p>
                    {slot.student && (
                      <p className="text-[11px] text-muted-foreground">
                        Student: <strong className="font-medium text-foreground">{slot.student.name}</strong>
                      </p>
                    )}
                    <p className="flex items-start gap-1 text-[11px] text-muted-foreground">
                      <MapPin className="mt-0.5 size-3 shrink-0" />
                      <span>
                        Asal: {slot.mentor_branch?.name || '-'} · Program: {slot.branch?.name || '-'}
                        {slot.physical_room?.room_name ? ` (${slot.physical_room.room_name})` : ''}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                  {slot.slot_status === 'pending' ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={forwardingId === slot.id}
                      onClick={() => void handleForwardToStudent(slot)}
                      className="h-7 gap-1 border-chart-4/40 px-2.5 text-[11px] text-chart-4 hover:bg-chart-4/10 hover:text-chart-4"
                    >
                      {forwardingId === slot.id ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Send className="size-3" />
                      )}
                      Teruskan ke Student
                    </Button>
                  ) : (
                    <span className="text-[10px] text-muted-foreground">
                      {slot.location || '-'}
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditModal(slot)}
                      className="size-7 text-muted-foreground hover:text-foreground"
                      title="Edit Slot"
                    >
                      <Edit2 className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(slot)}
                      className="size-7 text-muted-foreground hover:text-destructive"
                      title="Hapus Slot"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>
              Total <strong className="tabular-nums text-foreground">{totalItems}</strong> slot · Hal{' '}
              <strong className="tabular-nums text-foreground">{page}</strong> /{' '}
              <strong className="tabular-nums text-foreground">{totalPages}</strong>
            </span>
            <Select
              value={String(perPage)}
              onValueChange={(v) => {
                setPerPage(Number(v));
                setPage(1);
              }}
            >
              <SelectTrigger className="h-7 w-[78px] text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map((sz) => (
                  <SelectItem key={sz} value={String(sz)}>
                    {sz} / hal
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="size-7"
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="size-7"
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Floating Bottom-Right Control Panel */}
      <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-2">
        <AnimatePresence>
          {panelOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-[300px] space-y-3 rounded-xl border border-chart-4/40 bg-card p-3.5 shadow-xl sm:w-[330px]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Filter & Tampilan Jadwal</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  onClick={() => setPanelOpen(false)}
                >
                  <X className="size-3.5" />
                </Button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchDraft);
                  setPage(1);
                }}
                className="flex gap-1.5"
              >
                <Input
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Cari topik, mentor, cabang..."
                  className="h-8 text-xs"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="size-8 shrink-0 bg-chart-4 text-white hover:bg-chart-4/90"
                >
                  <Search className="size-3.5" />
                </Button>
              </form>

              <div className="grid grid-cols-2 gap-2">
                <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Status</SelectItem>
                    <SelectItem value="active">Schedule Active</SelectItem>
                    {STATUS_ORDER.map((st) => (
                      <SelectItem key={st} value={st}>
                        {STATUS_META[st].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={modeFilter} onValueChange={(v) => { setModeFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Type</SelectItem>
                    <SelectItem value="ONLINE">ONLINE</SelectItem>
                    <SelectItem value="OFFLINE">OFFLINE</SelectItem>
                    <SelectItem value="HYBRID">HYBRID</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Select value={mentorFilter} onValueChange={(v) => { setMentorFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Mentor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Mentor</SelectItem>
                    {mentors.map((m) => (
                      <SelectItem key={m.id} value={String(m.id)}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={mentorBranchFilter} onValueChange={(v) => { setMentorBranchFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Cabang Asal Mentor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Cabang Asal Mentor</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={branchFilter} onValueChange={(v) => { setBranchFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Cabang Program" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Cabang Program</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] text-muted-foreground">Dari Tanggal</span>
                  <Input
                    type="date"
                    value={startDateFilter}
                    onChange={(e) => { setStartDateFilter(e.target.value); setPage(1); }}
                    className="h-8 text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-muted-foreground">Sampai Tanggal</span>
                  <Input
                    type="date"
                    value={endDateFilter}
                    onChange={(e) => { setEndDateFilter(e.target.value); setPage(1); }}
                    className="h-8 text-[11px]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                <div className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium',
                      viewMode === 'list' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    <List className="size-3.5" /> List
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium',
                      viewMode === 'grid' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    <LayoutGrid className="size-3.5" /> Grid
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={() => void loadSlots()}
                    title="Muat ulang"
                  >
                    <RefreshCw className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={resetFilters}
                    title="Reset filter"
                  >
                    <RotateCcw className="size-3.5" />
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2 rounded-full border border-chart-4/40 bg-card p-1.5 shadow-lg">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setViewMode((m) => (m === 'list' ? 'grid' : 'list'))}
            className="size-9 rounded-full text-muted-foreground hover:text-foreground"
            title="Ubah tampilan Grid / List"
          >
            {viewMode === 'list' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setPanelOpen((o) => !o)}
            className={cn(
              'relative size-9 rounded-full',
              panelOpen ? 'bg-chart-4/15 text-chart-4' : 'text-muted-foreground'
            )}
            title="Cari & Filter"
          >
            <SlidersHorizontal className="size-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-chart-4 text-[9px] font-bold tabular-nums text-white">
                {activeFilterCount}
              </span>
            )}
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={openCreateModal}
            className="size-9 rounded-full bg-chart-4 text-white hover:bg-chart-4/90"
            title="Tambah Slot Jadwal"
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>

      {/* Add / Edit Single Slot Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingSlot ? 'Edit Slot Jadwal Mentor' : 'Tambah Slot Jadwal Baru'}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Learning Topic dan Cabang Asal otomatis mengikuti profil mentor yang dipilih.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSlot} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Mentor</Label>
                <Select value={formMentorId} onValueChange={handleFormMentorChange}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Pilih mentor..." />
                  </SelectTrigger>
                  <SelectContent>
                    {mentors.map((m) => (
                      <SelectItem key={m.id} value={String(m.id)}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedFormMentorBranch && (
                  <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <UserCheck className="size-3 text-chart-4" />
                    Cabang Asal: <strong className="text-foreground">{selectedFormMentorBranch.name}</strong>
                    {selectedFormMentorBranch.type ? ` (${selectedFormMentorBranch.type})` : ''}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Learning Topic (Profil Mentor)</Label>
                {selectedFormMentorTopics.length > 0 ? (
                  <Select value={formTopic} onValueChange={setFormTopic}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Pilih topik keahlian..." />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedFormMentorTopics.map((t) => (
                        <SelectItem key={`${t.id}-${t.name}`} value={t.name}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    placeholder="Contoh: Matematika Dasar"
                    className="h-9 text-xs"
                  />
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold">Tanggal</Label>
                <Input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="h-9 text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Jam Mulai</Label>
                <Input
                  type="time"
                  value={formStartTime}
                  onChange={(e) => setFormStartTime(e.target.value)}
                  className="h-9 text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Jam Selesai</Label>
                <Input
                  type="time"
                  value={formEndTime}
                  onChange={(e) => setFormEndTime(e.target.value)}
                  className="h-9 text-xs"
                  required
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Durasi otomatis: <strong className="tabular-nums text-foreground">{formDuration} menit</strong>
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Cabang Program (Tempat Mengajar)</Label>
                <Select
                  value={formBranchId}
                  onValueChange={(v) => {
                    setFormBranchId(v);
                    setFormRoomId('none');
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Pilih cabang program..." />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name} {b.type ? `(${b.type})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Ruangan Fisik (Opsional untuk Online)</Label>
                <Select value={formRoomId} onValueChange={setFormRoomId} disabled={formMode === 'ONLINE'}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Pilih ruangan..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tanpa Ruangan Fisik</SelectItem>
                    {filteredFormRooms.map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>
                        {r.room_name} ({r.capacity} org)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Type</Label>
                <Select value={formMode} onValueChange={(v) => setFormMode(v as TeachingMode)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ONLINE">ONLINE</SelectItem>
                    <SelectItem value="OFFLINE">OFFLINE</SelectItem>
                    <SelectItem value="HYBRID">HYBRID</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Status</Label>
                <Select value={formStatus} onValueChange={(v) => setFormStatus(v as SlotStatus)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_ORDER.map((st) => (
                      <SelectItem key={st} value={st}>
                        {STATUS_META[st].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Lokasi / Link Meeting</Label>
              <Input
                value={formLocation}
                onChange={(e) => setFormLocation(e.target.value)}
                placeholder="Contoh: Google Meet link atau Ruang 2A Lantai 2"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Catatan (Opsional)</Label>
              <Textarea
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Catatan internal atau kebutuhan kelas..."
                rows={2}
                className="text-xs"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-chart-4 text-white hover:bg-chart-4/90"
              >
                {isSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editingSlot ? 'Simpan Perubahan' : 'Simpan Slot'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Generate Modal (Daily / Weekly / Monthly Recurrence) */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate Massal Slot Available Time</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Pilih pola pengulangan harian, pekanan, atau bulanan sampai tanggal yang ditentukan (maks. 120 slot per proses).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleBulkGenerate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Mentor</Label>
                <Select value={bulkMentorId} onValueChange={handleBulkMentorChange}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Pilih mentor..." />
                  </SelectTrigger>
                  <SelectContent>
                    {mentors.map((m) => (
                      <SelectItem key={m.id} value={String(m.id)}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Learning Topic (Profil Mentor)</Label>
                {selectedBulkMentorTopics.length > 0 ? (
                  <Select value={bulkTopic} onValueChange={setBulkTopic}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Pilih topik..." />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedBulkMentorTopics.map((t) => (
                        <SelectItem key={`${t.id}-${t.name}`} value={t.name}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={bulkTopic}
                    onChange={(e) => setBulkTopic(e.target.value)}
                    placeholder="Contoh: Penalaran Matematika"
                    className="h-9 text-xs"
                  />
                )}
              </div>
            </div>

            {/* Recurrence Pattern */}
            <div className="space-y-3 rounded-lg border border-chart-4/30 bg-chart-4/5 p-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold">Pola Pengulangan</Label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {REPEAT_OPTIONS.map((opt) => {
                      const active = bulkRepeatType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setBulkRepeatType(opt.value)}
                          className={cn(
                            'rounded-md border px-2 py-2 text-[11px] font-semibold transition-colors',
                            active
                              ? 'border-chart-4 bg-chart-4 text-white'
                              : 'border-border bg-card text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {opt.label.replace('Berulang ', '')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Setiap ({activeRepeatUnit})</Label>
                  <Input
                    type="number"
                    min={1}
                    max={36}
                    value={bulkRepeatInterval}
                    onChange={(e) => setBulkRepeatInterval(Math.max(1, Number(e.target.value) || 1))}
                    className="h-9 bg-card text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Mulai Tanggal</Label>
                  <Input
                    type="date"
                    value={bulkStartDate}
                    onChange={(e) => setBulkStartDate(e.target.value)}
                    className="h-9 bg-card text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Berulang Sampai Tanggal</Label>
                  <Input
                    type="date"
                    value={bulkEndDate}
                    min={bulkStartDate}
                    onChange={(e) => setBulkEndDate(e.target.value)}
                    className="h-9 bg-card text-xs"
                    required
                  />
                </div>
              </div>

              {bulkRepeatType === 'weekly' && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Pilih Hari Aktif</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {DAY_CHIPS.map((d) => {
                      const active = bulkDays.includes(d.value);
                      return (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => toggleBulkDay(d.value)}
                          className={cn(
                            'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                            active
                              ? 'border-chart-4 bg-chart-4 text-white'
                              : 'border-border bg-card text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {bulkRepeatType === 'monthly' && (
                <p className="text-[11px] text-muted-foreground">
                  Akan berulang setiap{' '}
                  <strong className="tabular-nums text-foreground">{bulkRepeatInterval} bulan</strong> pada tanggal{' '}
                  <strong className="tabular-nums text-foreground">
                    {Number(bulkStartDate.slice(8, 10)) || 1}
                  </strong>{' '}
                  hingga <strong className="tabular-nums text-foreground">{bulkEndDate}</strong>.
                </p>
              )}

              <p className="text-[11px] text-muted-foreground">
                Estimasi hasil:{' '}
                <strong className="tabular-nums text-foreground">{bulkPreview.dateCount} tanggal</strong> ×{' '}
                <strong className="tabular-nums text-foreground">{bulkPreview.perDay} sesi/hari</strong> ={' '}
                <strong className="tabular-nums text-chart-4">{bulkPreview.total} slot</strong>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Mulai</Label>
                <Input
                  type="time"
                  value={bulkStartTime}
                  onChange={(e) => setBulkStartTime(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Selesai</Label>
                <Input
                  type="time"
                  value={bulkEndTime}
                  onChange={(e) => setBulkEndTime(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Durasi (mnt)</Label>
                <Input
                  type="number"
                  min={15}
                  max={300}
                  value={bulkDuration}
                  onChange={(e) => setBulkDuration(Number(e.target.value))}
                  className="h-9 text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Jeda (mnt)</Label>
                <Input
                  type="number"
                  min={0}
                  max={120}
                  value={bulkBreak}
                  onChange={(e) => setBulkBreak(Number(e.target.value))}
                  className="h-9 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Cabang Program</Label>
                <Select
                  value={bulkBranchId}
                  onValueChange={(v) => {
                    setBulkBranchId(v);
                    setBulkRoomId('none');
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Pilih cabang..." />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name} {b.type ? `(${b.type})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Ruangan Fisik</Label>
                <Select value={bulkRoomId} onValueChange={setBulkRoomId} disabled={bulkMode === 'ONLINE'}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Pilih ruangan..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tanpa Ruangan</SelectItem>
                    {filteredBulkRooms.map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>
                        {r.room_name} ({r.capacity} org)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Type</Label>
                <Select value={bulkMode} onValueChange={(v) => setBulkMode(v as TeachingMode)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ONLINE">ONLINE</SelectItem>
                    <SelectItem value="OFFLINE">OFFLINE</SelectItem>
                    <SelectItem value="HYBRID">HYBRID</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Status Awal</Label>
                <Select value={bulkStatus} onValueChange={(v) => setBulkStatus(v as SlotStatus)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_ORDER.map((st) => (
                      <SelectItem key={st} value={st}>
                        {STATUS_META[st].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Lokasi / Link Meeting</Label>
              <Input
                value={bulkLocation}
                onChange={(e) => setBulkLocation(e.target.value)}
                placeholder="Google Meet / Ruang Cabang"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Catatan (Opsional)</Label>
              <Input
                value={bulkNotes}
                onChange={(e) => setBulkNotes(e.target.value)}
                placeholder="Contoh: Batch Intensif Bulan Depan"
                className="h-9 text-xs"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isGenerating || bulkPreview.total === 0}
                className="bg-chart-4 text-white hover:bg-chart-4/90"
              >
                {isGenerating && <Loader2 className="mr-2 size-4 animate-spin" />}
                Generate {bulkPreview.total > 0 ? `${bulkPreview.total} Slot` : 'Slot'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Slot Jadwal?</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Slot <strong>{deleteTarget?.mentor?.name}</strong> pada{' '}
              <strong className="tabular-nums">
                {deleteTarget?.date} ({deleteTarget?.start_time}–{deleteTarget?.end_time})
              </strong>{' '}
              akan dihapus permanen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void handleDeleteSlot()}
            >
              {isDeleting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
