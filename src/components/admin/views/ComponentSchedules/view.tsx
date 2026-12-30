'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  Edit2,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
  Video,
  MapPin,
  ArrowLeftRight,
  Camera,
  CalendarDays,
  List as ListIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiService } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { ComponentFloatingPanel } from '../ComponentToolsShared/FloatingPanel';

interface ScheduleDefinition {
  id: number;
  title: string;
  description?: string | null;
  session_mode: 'online_live' | 'offline_onsite' | 'hybrid';
  duration_minutes: number;
  total_meetings: number;
  min_attendance_percentage: number;
  reschedule_deadline_hours: number;
  max_reschedule_count: number;
  allow_dynamic_qr: boolean;
  allow_pin_checkin: boolean;
  scheduled_sessions_count?: number;
}

interface ClassSession {
  id: number;
  title: string;
  meeting_number: number;
  scheduled_start: string;
  scheduled_end: string;
  status: string;
  checkin_pin?: string | null;
  session_token?: string | null;
  qr_payload?: string | null;
  virtual_meeting_url?: string | null;
  class_name?: string | null;
  whatsapp_group_name?: string | null;
  documentation_photo_url?: string | null;
  program?: { id: number; name: string } | null;
  branch?: { id: number; name: string; code: string } | null;
  physical_room?: { id: number; room_name: string; room_number: string } | null;
  mentor?: { id: number; name: string; email: string } | null;
  session_definition?: ScheduleDefinition | null;
  attendance_records?: Array<{
    id: number;
    student_id: number;
    attendance_status: string;
    checkin_method?: string | null;
    reschedule_count: number;
    student?: { id: number; name: string; email: string } | null;
  }>;
}

/**
 * Lightweight zero-dependency deterministic SVG matrix visual for dynamic session QR payload.
 */
function SessionQrSvg({ payload }: { payload: string }) {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

    const drawFinder = (ox: number, oy: number) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const border = x === 0 || x === 6 || y === 0 || y === 6;
          const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          grid[oy + y][ox + x] = border || inner;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inFinder =
          (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
        if (inFinder) continue;
        hash ^= (x * 31 + y * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[y][x] = (hash & 1) === 1;
      }
    }

    return grid;
  }, [payload]);

  return (
    <svg
      viewBox="0 0 21 21"
      className="size-44 rounded-lg border border-border bg-white p-3"
      role="img"
      aria-label="Dynamic Session QR Check-in"
    >
      {cells.map((row, y) =>
        row.map((on, x) =>
          on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#111111" /> : null
        )
      )}
    </svg>
  );
}

export default function ComponentSchedulesView() {
  const [activeTab, setActiveTab] = useState<'definitions' | 'sessions'>('definitions');
  const [definitions, setDefinitions] = useState<ScheduleDefinition[]>([]);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [programs, setPrograms] = useState<Array<{ id: number; name: string }>>([]);
  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([]);
  const [rooms, setRooms] = useState<Array<{ id: number; branch_id?: number | null; room_name: string; room_number: string }>>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [students, setStudents] = useState<Array<{ id: number; name: string; email: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Definition modal
  const [isDefModalOpen, setIsDefModalOpen] = useState(false);
  const [editingDef, setEditingDef] = useState<ScheduleDefinition | null>(null);
  const [defForm, setDefForm] = useState({
    title: '',
    description: '',
    session_mode: 'offline_onsite' as 'online_live' | 'offline_onsite' | 'hybrid',
    duration_minutes: 60,
    total_meetings: 4,
    min_attendance_percentage: 80,
    reschedule_deadline_hours: 24,
    max_reschedule_count: 1,
    allow_dynamic_qr: true,
    allow_pin_checkin: true,
  });

  // Session create modal
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionForm, setSessionForm] = useState({
    session_definition_id: '',
    program_id: '',
    branch_id: '',
    physical_room_id: '',
    mentor_id: '',
    title: '',
    class_name: '',
    whatsapp_group_name: '',
    meeting_number: 1,
    scheduled_start: '',
    scheduled_end: '',
    virtual_meeting_url: '',
  });
  const [sessionViewMode, setSessionViewMode] = useState<'list' | 'calendar'>('list');
  const [filterMentorId, setFilterMentorId] = useState('all');
  const [filterProgramId, setFilterProgramId] = useState('all');
  const [transferTarget, setTransferTarget] = useState<ClassSession | null>(null);
  const [transferMentorId, setTransferMentorId] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [photoTarget, setPhotoTarget] = useState<ClassSession | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');

  // Live QR/PIN & Control Modals
  const [qrModalSession, setQrModalSession] = useState<ClassSession | null>(null);
  const [copiedPin, setCopiedPin] = useState(false);
  const [checkinStudentId, setCheckinStudentId] = useState('');
  const [checkinPinInput, setCheckinPinInput] = useState('');
  const [checkinFeedback, setCheckinFeedback] = useState<string | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<ClassSession | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    student_id: '',
    reason: '',
    admin_override: false,
    new_start: '',
    new_end: '',
  });
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const loadMetadata = useCallback(async () => {
    try {
      const [progRes, branchRes, roomRes, mentorRes, userRes] = await Promise.all([
        apiService.admin.programs.list({ per_page: 100 }),
        apiService.auth.getBranches(),
        apiService.physicalRooms.list({ per_page: 100 }),
        apiService.learning.mentors.list({ per_page: 100 }),
        apiService.admin.users.list({ per_page: 100 }),
      ]);
      setPrograms(Array.isArray(progRes?.data) ? progRes.data : (progRes?.data as any)?.data ?? []);
      setBranches(branchRes?.data ?? []);
      setRooms(roomRes?.data ?? []);
      const mList = Array.isArray(mentorRes?.data) ? mentorRes.data : mentorRes?.data?.data ?? mentorRes ?? [];
      setMentors(Array.isArray(mList) ? mList : []);
      const uList = Array.isArray(userRes?.data) ? userRes.data : (userRes?.data as any)?.data ?? [];
      setStudents(Array.isArray(uList) ? uList : []);
    } catch (err) {
      console.error('Failed loading schedule component metadata', err);
    }
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [defRes, sessRes] = await Promise.all([
        apiService.learning.scheduleComponents.list({ per_page: 50 }),
        apiService.learning.classSessions.list({ per_page: 50 }),
      ]);
      setDefinitions(defRes?.data ?? []);
      setSessions(sessRes?.data ?? []);
    } catch (err) {
      console.error('Failed fetching schedule component data', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMetadata();
    void fetchData();
  }, [loadMetadata, fetchData]);

  const handleSaveDefinition = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingDef) {
        await apiService.learning.scheduleComponents.update(editingDef.id, defForm);
      } else {
        await apiService.learning.scheduleComponents.create(defForm);
      }
      setIsDefModalOpen(false);
      await fetchData();
    } catch (err: any) {
      alertActions.error('Gagal menyimpan template', err?.response?.data?.message || err?.message || 'Gagal menyimpan template jadwal.');
    }
  };

  const handleDeleteDefinition = async (id: number) => {
    if (!confirm('Hapus template komponen jadwal ini?')) return;
    await apiService.learning.scheduleComponents.remove(id);
    await fetchData();
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSessionError(null);
    try {
      await apiService.learning.classSessions.create({
        ...sessionForm,
        session_definition_id: sessionForm.session_definition_id ? Number(sessionForm.session_definition_id) : null,
        program_id: sessionForm.program_id ? Number(sessionForm.program_id) : null,
        branch_id: sessionForm.branch_id ? Number(sessionForm.branch_id) : null,
        physical_room_id: sessionForm.physical_room_id ? Number(sessionForm.physical_room_id) : null,
        mentor_id: Number(sessionForm.mentor_id),
        meeting_number: Number(sessionForm.meeting_number),
        virtual_meeting_url: sessionForm.virtual_meeting_url || null,
      });
      setIsSessionModalOpen(false);
      await fetchData();
    } catch (err: any) {
      setSessionError(err?.response?.data?.message || err?.message || 'Gagal menjadwalkan sesi.');
    }
  };

  const handleStartSession = async (session: ClassSession) => {
    try {
      const res = await apiService.learning.classSessions.start(session.id);
      const updated: ClassSession = {
        ...session,
        status: 'in_progress',
        checkin_pin: res?.data?.checkin_pin,
        session_token: res?.data?.session_token,
        qr_payload: res?.data?.qr_payload,
      };
      setSessions((prev) => prev.map((s) => (s.id === session.id ? updated : s)));
      setQrModalSession(updated);
      setCheckinFeedback(null);
    } catch (err: any) {
      alertActions.error('Gagal memulai sesi', err?.response?.data?.message || err?.message || 'Gagal memulai sesi.');
    }
  };

  const handleSimulateCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrModalSession) return;
    setCheckinFeedback(null);
    try {
      await apiService.learning.classSessions.checkIn(qrModalSession.id, {
        pin: checkinPinInput || undefined,
        student_id: checkinStudentId ? Number(checkinStudentId) : undefined,
      });
      setCheckinFeedback('Check-in berhasil dicatat.');
      setCheckinPinInput('');
      await fetchData();
    } catch (err: any) {
      setCheckinFeedback(err?.response?.data?.message || err?.message || 'Check-in gagal.');
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setRescheduleError(null);
    try {
      await apiService.learning.classSessions.reschedule(rescheduleTarget.id, {
        student_id: Number(rescheduleForm.student_id),
        reason: rescheduleForm.reason,
        admin_override: rescheduleForm.admin_override,
        new_start: rescheduleForm.new_start || undefined,
        new_end: rescheduleForm.new_end || undefined,
      });
      setRescheduleTarget(null);
      await fetchData();
    } catch (err: any) {
      setRescheduleError(err?.response?.data?.message || err?.message || 'Reschedule ditolak.');
    }
  };

  const handleTransferMentorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget || !transferMentorId) return;
    try {
      await apiService.assessment.transferSessionMentor(transferTarget.id, {
        mentor_id: Number(transferMentorId),
        reason: transferReason.trim() || 'Pengalihan mentor pengganti oleh Admin',
      });
      setTransferTarget(null);
      setTransferMentorId('');
      setTransferReason('');
      await fetchData();
    } catch (err: any) {
      alertActions.error('Gagal mengalihkan mentor', err?.response?.data?.message || err?.message || 'Gagal mengalihkan mentor.');
    }
  };

  const handleSaveDocPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoTarget || !photoUrl.trim()) return;
    try {
      await apiService.assessment.saveSessionDocPhoto(photoTarget.id, {
        photo_url: photoUrl.trim(),
      });
      setPhotoTarget(null);
      setPhotoUrl('');
      await fetchData();
    } catch (err: any) {
      alertActions.error('Gagal menyimpan foto', err?.response?.data?.message || err?.message || 'Gagal menyimpan foto dokumentasi.');
    }
  };

  const filteredSessions = sessions.filter((s) => {
    if (filterMentorId !== 'all' && String(s.mentor?.id ?? '') !== filterMentorId) return false;
    if (filterProgramId !== 'all' && String(s.program?.id ?? '') !== filterProgramId) return false;
    return true;
  });

  const sessionsByDate = filteredSessions.reduce<Record<string, ClassSession[]>>((acc, s) => {
    const dayKey = s.scheduled_start ? new Date(s.scheduled_start).toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }) : 'Tanpa Tanggal';
    if (!acc[dayKey]) acc[dayKey] = [];
    acc[dayKey].push(s);
    return acc;
  }, {});

  const filteredRoomsForSession = rooms.filter((r) => {
    if (!sessionForm.branch_id) return true;
    return !r.branch_id || Number(r.branch_id) === Number(sessionForm.branch_id);
  });

  const getModeBadge = (mode: string) => {
    if (mode === 'online_live') {
      return (
        <Badge className="bg-[#E1F3FE] text-[#1F6C9F] border-[#C5E4FA] dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60">
          <Video className="size-3 mr-1" /> Online Live
        </Badge>
      );
    }
    if (mode === 'offline_onsite') {
      return (
        <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60">
          <MapPin className="size-3 mr-1" /> Offline On-Site
        </Badge>
      );
    }
    return (
      <Badge className="bg-[#FBF3DB] text-[#956400] border-[#F0E1B4] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60">
        Hybrid
      </Badge>
    );
  };

  const openPrimaryScheduleAction = () => {
    if (activeTab === 'definitions') {
      setEditingDef(null);
      setDefForm({
        title: '',
        description: '',
        session_mode: 'offline_onsite',
        duration_minutes: 60,
        total_meetings: 4,
        min_attendance_percentage: 80,
        reschedule_deadline_hours: 24,
        max_reschedule_count: 1,
        allow_dynamic_qr: true,
        allow_pin_checkin: true,
      });
      setIsDefModalOpen(true);
    } else {
      setSessionError(null);
      setIsSessionModalOpen(true);
    }
  };

  return (
    <div className="space-y-6 p-6 pb-24">
      <div className="rounded-xl border border-chart-5/30 bg-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-chart-5">Component Tools</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Schedule Component &amp; Presensi Sesi
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Atur template komponen sesi bimbingan (ambang hadir 80%, aturan reschedule H-1) dan jalankan kontrol presensi QR/PIN dinamis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-chart-5/25 bg-chart-5/10 px-3 py-1.5 text-xs font-medium text-chart-5 tabular-nums">
            {definitions.length} Template · {sessions.length} Sesi
          </div>
          <Button variant="outline" onClick={fetchData} className="min-h-11 sm:min-h-10 rounded-md">
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button
            onClick={openPrimaryScheduleAction}
            className="min-h-11 sm:min-h-10 rounded-md bg-chart-5 text-white hover:bg-chart-5/90"
          >
            <Plus className="size-4 mr-1.5" />{' '}
            {activeTab === 'definitions' ? 'Buat Template Jadwal' : 'Jadwalkan Sesi Kelas'}
          </Button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="inline-flex rounded-lg border border-chart-5/25 bg-card p-1 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('definitions')}
          className={`px-4 py-2 rounded-md text-xs font-medium cursor-pointer transition-colors tabular-nums ${
            activeTab === 'definitions'
              ? 'bg-chart-5 text-white'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted'
          }`}
        >
          Template Komponen Jadwal ({definitions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sessions')}
          className={`px-4 py-2 rounded-md text-xs font-medium cursor-pointer transition-colors tabular-nums ${
            activeTab === 'sessions'
              ? 'bg-chart-5 text-white'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted'
          }`}
        >
          Instance Sesi &amp; QR/PIN ({sessions.length})
        </button>
      </div>

      {/* TAB 1: MASTER DEFINITIONS */}
      {activeTab === 'definitions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {definitions.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed border-chart-5/30 bg-card p-10 text-center text-sm text-muted-foreground">
              {isLoading ? 'Memuat template jadwal...' : 'Belum ada template komponen jadwal.'}
            </div>
          ) : (
            definitions.map((def) => (
              <div key={def.id} className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4 transition-colors hover:border-chart-5/40">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-foreground">{def.title}</h3>
                    {getModeBadge(def.session_mode)}
                  </div>
                  {def.description && <p className="text-xs text-muted-foreground">{def.description}</p>}

                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                      <span className="text-muted-foreground block">Durasi / Pertemuan</span>
                      <span className="font-mono font-semibold text-foreground">
                        {def.duration_minutes}m × {def.total_meetings} sesi
                      </span>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                      <span className="text-muted-foreground block">Min. Kehadiran</span>
                      <span className="font-mono font-semibold text-foreground">{def.min_attendance_percentage}%</span>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                      <span className="text-muted-foreground block">Batas Reschedule</span>
                      <span className="font-mono font-semibold text-foreground">
                        H-{def.reschedule_deadline_hours}j ({def.max_reschedule_count}x)
                      </span>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                      <span className="text-muted-foreground block">Presensi Aktif</span>
                      <span className="font-mono font-semibold text-foreground">
                        {def.allow_dynamic_qr ? 'QR' : ''} {def.allow_dynamic_qr && def.allow_pin_checkin ? '+' : ''} {def.allow_pin_checkin ? 'PIN' : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border">
                  <span className="text-xs font-mono text-muted-foreground">
                    {def.scheduled_sessions_count ?? 0} sesi terpasang
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingDef(def);
                        setDefForm({
                          title: def.title,
                          description: def.description ?? '',
                          session_mode: def.session_mode,
                          duration_minutes: def.duration_minutes,
                          total_meetings: def.total_meetings,
                          min_attendance_percentage: Number(def.min_attendance_percentage),
                          reschedule_deadline_hours: def.reschedule_deadline_hours,
                          max_reschedule_count: def.max_reschedule_count,
                          allow_dynamic_qr: def.allow_dynamic_qr,
                          allow_pin_checkin: def.allow_pin_checkin,
                        });
                        setIsDefModalOpen(true);
                      }}
                      className="h-8 w-8 p-0"
                    >
                      <Edit2 className="size-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteDefinition(def.id)}
                      className="h-8 w-8 p-0 text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: CLASS SESSIONS */}
      {activeTab === 'sessions' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <select value={filterProgramId} onChange={(e) => setFilterProgramId(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2.5 text-xs">
                <option value="all">Semua Program</option>
                {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={filterMentorId} onChange={(e) => setFilterMentorId(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2.5 text-xs">
                <option value="all">Semua Mentor</option>
                {mentors.map((m) => (
                  <option key={m.id} value={m.user?.id || m.user_id}>{m.user?.name || `Mentor #${m.id}`}</option>
                ))}
              </select>
            </div>
            <div className="inline-flex rounded-md border border-border bg-muted p-0.5">
              <button
                type="button"
                onClick={() => setSessionViewMode('list')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${sessionViewMode === 'list' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
              >
                <ListIcon className="size-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setSessionViewMode('calendar')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${sessionViewMode === 'calendar' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
              >
                <CalendarDays className="size-3.5" /> Kalender
              </button>
            </div>
          </div>

          {sessionViewMode === 'calendar' ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {Object.keys(sessionsByDate).length === 0 ? (
                <div className="col-span-full rounded-xl border border-dashed border-border bg-card p-10 text-center text-xs text-muted-foreground">
                  Tidak ada sesi pada filter ini.
                </div>
              ) : (
                Object.entries(sessionsByDate).map(([dateLabel, items]) => (
                  <div key={dateLabel} className="rounded-xl border border-border bg-card p-4 space-y-2.5">
                    <p className="text-xs font-bold text-chart-5 border-b border-border pb-2">{dateLabel}</p>
                    {items.map((s) => (
                      <div key={s.id} className="rounded-lg border border-border bg-muted/40 p-2.5 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground truncate">{s.title}</span>
                          <Badge variant="outline" className="text-[10px] font-mono">{s.status}</Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {new Date(s.scheduled_start).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} – {new Date(s.scheduled_end).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          {' · '}{s.mentor?.name || '-'}
                        </p>
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Sesi Kelas</th>
                  <th className="px-4 py-3 font-medium">Jadwal</th>
                  <th className="px-4 py-3 font-medium">Mentor &amp; Lokasi</th>
                  <th className="px-4 py-3 font-medium">PIN / Status</th>
                  <th className="px-4 py-3 font-medium text-right">Kontrol Lapangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredSessions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      {isLoading ? 'Memuat sesi kelas...' : 'Belum ada sesi kelas terjadwal.'}
                    </td>
                  </tr>
                ) : (
                  filteredSessions.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">
                          {s.title} <span className="font-mono text-xs text-muted-foreground">(#{s.meeting_number})</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {s.program?.name || 'Sesi Mandiri'}
                          {s.class_name ? ` · Kelas ${s.class_name}` : ''}
                          {s.whatsapp_group_name ? ` · WA: ${s.whatsapp_group_name}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        <div>{new Date(s.scheduled_start).toLocaleDateString('id-ID')}</div>
                        <div className="text-muted-foreground tabular-nums">
                          {new Date(s.scheduled_start).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          {' - '}
                          {new Date(s.scheduled_end).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-foreground">{s.mentor?.name || '-'}</div>
                        <div className="text-muted-foreground">
                          {s.branch?.name || 'Online'} ·{' '}
                          {s.physical_room ? `${s.physical_room.room_number}` : s.virtual_meeting_url ? 'Online Meeting' : 'Hybrid'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge className="bg-muted text-foreground border-border font-mono">{s.status}</Badge>
                          {s.checkin_pin && (
                            <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-chart-3/15 text-chart-3 border border-chart-3/30">
                              PIN {s.checkin_pin}
                            </span>
                          )}
                          {s.documentation_photo_url && (
                            <Badge variant="outline" className="text-[10px] border-chart-2/30 text-chart-2">
                              <Camera className="size-2.5 mr-1" /> Foto Ada
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <Button size="sm" variant="default" onClick={() => handleStartSession(s)} className="h-8 text-xs">
                            {s.checkin_pin ? <QrCode className="size-3.5 mr-1" /> : <Play className="size-3.5 mr-1" />}
                            {s.checkin_pin ? 'QR & PIN' : 'Buka Sesi'}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            title="Transfer Mentor Pengganti"
                            onClick={() => { setTransferTarget(s); setTransferMentorId(''); setTransferReason(''); }}
                            className="h-8 text-xs"
                          >
                            <ArrowLeftRight className="size-3.5 mr-1" /> Mentor
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            title="Upload Foto Dokumentasi (Opsional)"
                            onClick={() => { setPhotoTarget(s); setPhotoUrl(s.documentation_photo_url || ''); }}
                            className="h-8 text-xs"
                          >
                            <Camera className="size-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRescheduleTarget(s);
                              setRescheduleError(null);
                              setRescheduleForm({
                                student_id: '',
                                reason: '',
                                admin_override: false,
                                new_start: '',
                                new_end: '',
                              });
                            }}
                            className="h-8 text-xs"
                          >
                            <CalendarClock className="size-3.5 mr-1" /> Reschedule
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
          )}
        </div>
      )}

      {/* Definition Modal */}
      <Dialog open={isDefModalOpen} onOpenChange={setIsDefModalOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingDef ? 'Edit Template Jadwal' : 'Buat Template Komponen Jadwal'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveDefinition} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Template *</Label>
              <Input
                required
                value={defForm.title}
                onChange={(e) => setDefForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Contoh: Bimbingan Tatap Muka Intensif"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Mode Sesi</Label>
                <select
                  value={defForm.session_mode}
                  onChange={(e) => setDefForm((p) => ({ ...p, session_mode: e.target.value as any }))}
                  className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="offline_onsite">Offline On-Site (Cabang)</option>
                  <option value="online_live">Online Live Meeting</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Min. Kehadiran (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={defForm.min_attendance_percentage}
                  onChange={(e) => setDefForm((p) => ({ ...p, min_attendance_percentage: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Durasi Sesi (Menit)</Label>
                <Input
                  type="number"
                  min={15}
                  max={480}
                  value={defForm.duration_minutes}
                  onChange={(e) => setDefForm((p) => ({ ...p, duration_minutes: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Total Pertemuan</Label>
                <Input
                  type="number"
                  min={1}
                  max={200}
                  value={defForm.total_meetings}
                  onChange={(e) => setDefForm((p) => ({ ...p, total_meetings: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Batas Reschedule (Jam sebelum sesi)</Label>
                <Input
                  type="number"
                  min={0}
                  max={168}
                  value={defForm.reschedule_deadline_hours}
                  onChange={(e) => setDefForm((p) => ({ ...p, reschedule_deadline_hours: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Maks. Reschedule Mandiri</Label>
                <Input
                  type="number"
                  min={0}
                  max={10}
                  value={defForm.max_reschedule_count}
                  onChange={(e) => setDefForm((p) => ({ ...p, max_reschedule_count: Number(e.target.value) }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between rounded-lg border border-border p-3 text-xs cursor-pointer">
                <span>Aktifkan Dynamic QR Check-In</span>
                <Switch
                  checked={defForm.allow_dynamic_qr}
                  onCheckedChange={(v) => setDefForm((p) => ({ ...p, allow_dynamic_qr: v }))}
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-border p-3 text-xs cursor-pointer">
                <span>Aktifkan 6-Digit PIN Check-In</span>
                <Switch
                  checked={defForm.allow_pin_checkin}
                  onCheckedChange={(v) => setDefForm((p) => ({ ...p, allow_pin_checkin: v }))}
                />
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDefModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit">Simpan Template</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Session Modal */}
      <Dialog open={isSessionModalOpen} onOpenChange={setIsSessionModalOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Jadwalkan Sesi Kelas (Strict Same-Branch)</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateSession} className="space-y-4">
            {sessionError && (
              <div className="rounded-lg border border-[#F8D0D3] bg-[#FDEBEC] p-3 text-xs text-[#9F2F2D]">
                {sessionError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Judul Pertemuan *</Label>
                <Input
                  required
                  value={sessionForm.title}
                  onChange={(e) => setSessionForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Contoh: Sesi 1 - Aljabar Dasar"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nama Kelas (Opsional)</Label>
                <Input
                  value={sessionForm.class_name}
                  onChange={(e) => setSessionForm((p) => ({ ...p, class_name: e.target.value }))}
                  placeholder="Contoh: Kelas Intensif A"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nama Grup WhatsApp (Opsional)</Label>
                <Input
                  value={sessionForm.whatsapp_group_name}
                  onChange={(e) => setSessionForm((p) => ({ ...p, whatsapp_group_name: e.target.value }))}
                  placeholder="Contoh: WA UTBK Batch 1"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Template Komponen</Label>
                <select
                  value={sessionForm.session_definition_id}
                  onChange={(e) => setSessionForm((p) => ({ ...p, session_definition_id: e.target.value }))}
                  className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="">-- Opsional --</option>
                  {definitions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Program</Label>
                <select
                  value={sessionForm.program_id}
                  onChange={(e) => setSessionForm((p) => ({ ...p, program_id: e.target.value }))}
                  className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="">-- Opsional --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Mentor Pengajar (User) *</Label>
                <select
                  required
                  value={sessionForm.mentor_id}
                  onChange={(e) => {
                    const m = mentors.find((item) => String(item.user?.id || item.user_id) === e.target.value);
                    setSessionForm((p) => ({
                      ...p,
                      mentor_id: e.target.value,
                      branch_id: m?.user?.branch_id ? String(m.user.branch_id) : p.branch_id,
                      physical_room_id: '',
                    }));
                  }}
                  className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="">-- Pilih Mentor --</option>
                  {mentors.map((m) => (
                    <option key={m.id} value={m.user?.id || m.user_id}>
                      {m.user?.name || `Mentor #${m.id}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Cabang</Label>
                <select
                  value={sessionForm.branch_id}
                  onChange={(e) => setSessionForm((p) => ({ ...p, branch_id: e.target.value, physical_room_id: '' }))}
                  className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="">Online / Tanpa Cabang</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Ruangan Fisik (Offline)</Label>
                <select
                  value={sessionForm.physical_room_id}
                  onChange={(e) => setSessionForm((p) => ({ ...p, physical_room_id: e.target.value }))}
                  className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="">-- Online Meeting --</option>
                  {filteredRoomsForSession.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.room_number} - {r.room_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Link Virtual Meeting (Online)</Label>
                <Input
                  type="url"
                  value={sessionForm.virtual_meeting_url}
                  onChange={(e) => setSessionForm((p) => ({ ...p, virtual_meeting_url: e.target.value }))}
                  placeholder="https://meet.google.com/..."
                />
              </div>

              <div className="space-y-1.5">
                <Label>Waktu Mulai *</Label>
                <Input
                  type="datetime-local"
                  required
                  value={sessionForm.scheduled_start}
                  onChange={(e) => setSessionForm((p) => ({ ...p, scheduled_start: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Waktu Selesai *</Label>
                <Input
                  type="datetime-local"
                  required
                  value={sessionForm.scheduled_end}
                  onChange={(e) => setSessionForm((p) => ({ ...p, scheduled_end: e.target.value }))}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsSessionModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit">Simpan Sesi</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dynamic QR & 6-Digit PIN Control Modal */}
      <Dialog open={Boolean(qrModalSession)} onOpenChange={(o) => !o && setQrModalSession(null)}>
        <DialogContent className="max-w-md border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Presensi QR &amp; PIN Sesi</DialogTitle>
          </DialogHeader>
          {qrModalSession && (
            <div className="space-y-5">
              <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/40 p-5">
                <SessionQrSvg payload={qrModalSession.qr_payload || String(qrModalSession.id)} />
                <div className="text-center">
                  <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
                    6-Digit Check-in PIN
                  </p>
                  <div className="mt-1 flex items-center justify-center gap-2">
                    <span className="font-mono text-3xl font-bold tracking-[0.22em] text-foreground">
                      {qrModalSession.checkin_pin || '------'}
                    </span>
                    {qrModalSession.checkin_pin && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard.writeText(qrModalSession.checkin_pin || '');
                          setCopiedPin(true);
                          setTimeout(() => setCopiedPin(false), 1800);
                        }}
                        className="h-8 w-8 p-0"
                      >
                        {copiedPin ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSimulateCheckIn} className="space-y-3 rounded-xl border border-border p-4">
                <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <UserCheck className="size-3.5" /> Check-In Siswa via PIN
                </p>
                {checkinFeedback && <p className="text-xs text-muted-foreground">{checkinFeedback}</p>}
                <select
                  value={checkinStudentId}
                  onChange={(e) => setCheckinStudentId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-card px-2.5 text-xs"
                >
                  <option value="">Akun Aktif Saat Ini</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.email})
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <Input
                    value={checkinPinInput}
                    onChange={(e) => setCheckinPinInput(e.target.value)}
                    placeholder="Masukkan PIN 6-digit"
                    maxLength={6}
                    className="font-mono h-9 text-xs"
                  />
                  <Button type="submit" size="sm" className="h-9 text-xs">
                    Verifikasi
                  </Button>
                </div>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reschedule Policy Modal */}
      <Dialog open={Boolean(rescheduleTarget)} onOpenChange={(o) => !o && setRescheduleTarget(null)}>
        <DialogContent className="max-w-md border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Pengajuan &amp; Override Reschedule</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRescheduleSubmit} className="space-y-4">
            {rescheduleError && (
              <div className="rounded-lg border border-[#F8D0D3] bg-[#FDEBEC] p-3 text-xs text-[#9F2F2D]">
                {rescheduleError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Pilih Siswa *</Label>
              <select
                required
                value={rescheduleForm.student_id}
                onChange={(e) => setRescheduleForm((p) => ({ ...p, student_id: e.target.value }))}
                className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="">-- Pilih Siswa --</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Alasan Reschedule *</Label>
              <Input
                required
                minLength={5}
                value={rescheduleForm.reason}
                onChange={(e) => setRescheduleForm((p) => ({ ...p, reason: e.target.value }))}
                placeholder="Minimal 5 karakter"
              />
            </div>

            <label className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-3 text-xs cursor-pointer">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="size-3.5 text-[#956400]" />
                Admin Discretionary Override (Lewati blokir &lt; 24 jam / batas 1x)
              </span>
              <Switch
                checked={rescheduleForm.admin_override}
                onCheckedChange={(v) => setRescheduleForm((p) => ({ ...p, admin_override: v }))}
              />
            </label>

            {rescheduleForm.admin_override && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Mulai Baru (Opsional)</Label>
                  <Input
                    type="datetime-local"
                    value={rescheduleForm.new_start}
                    onChange={(e) => setRescheduleForm((p) => ({ ...p, new_start: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Selesai Baru (Opsional)</Label>
                  <Input
                    type="datetime-local"
                    value={rescheduleForm.new_end}
                    onChange={(e) => setRescheduleForm((p) => ({ ...p, new_end: e.target.value }))}
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRescheduleTarget(null)}>
                Batal
              </Button>
              <Button type="submit">Proses Reschedule</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Fallback Mentor Transfer Modal */}
      <Dialog open={Boolean(transferTarget)} onOpenChange={(o) => !o && setTransferTarget(null)}>
        <DialogContent className="max-w-md border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Transfer Mentor Pengganti</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTransferMentorSubmit} className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Sesi: <strong className="text-foreground">{transferTarget?.title}</strong> (Mentor saat ini: {transferTarget?.mentor?.name || '-'})
            </p>
            <div className="space-y-1.5">
              <Label>Mentor Pengganti *</Label>
              <select
                required
                value={transferMentorId}
                onChange={(e) => setTransferMentorId(e.target.value)}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="">-- Pilih Mentor Pengganti --</option>
                {mentors.map((m) => (
                  <option key={m.id} value={m.user?.id || m.user_id}>{m.user?.name || `Mentor #${m.id}`}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Alasan Pengalihan</Label>
              <Input value={transferReason} onChange={(e) => setTransferReason(e.target.value)} placeholder="Contoh: Mentor berhalangan hadir" className="text-xs" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTransferTarget(null)}>Batal</Button>
              <Button type="submit" className="bg-chart-5 text-white hover:bg-chart-5/90">Alihkan Mentor</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Optional Documentation Photo Modal */}
      <Dialog open={Boolean(photoTarget)} onOpenChange={(o) => !o && setPhotoTarget(null)}>
        <DialogContent className="max-w-md border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Foto Dokumentasi Sesi (Opsional)</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveDocPhoto} className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Tautan foto dokumentasi untuk <strong>{photoTarget?.title}</strong>. Akan muncul di <strong>Monitor &gt; Schedule Evaluation</strong>.
            </p>
            <div className="space-y-1.5">
              <Label>URL Foto Dokumentasi *</Label>
              <Input
                type="url"
                required
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://..."
                className="text-xs font-mono"
              />
            </div>
            {photoUrl && (
              <div className="overflow-hidden rounded-lg border border-border bg-muted">
                <img src={photoUrl} alt="Dokumentasi sesi" className="h-40 w-full object-cover" />
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPhotoTarget(null)}>Batal</Button>
              <Button type="submit" className="bg-chart-2 text-white hover:bg-chart-2/90">Simpan Foto</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ComponentFloatingPanel
        accent="chart-5"
        title="Navigasi & Aksi Jadwal"
        onRefresh={() => void fetchData()}
        onPrimaryAction={openPrimaryScheduleAction}
        primaryLabel={activeTab === 'definitions' ? 'Buat Template Jadwal' : 'Jadwalkan Sesi Kelas'}
      >
        <div className="space-y-1.5">
          <Label className="text-[11px] font-medium text-muted-foreground">Pindah Tampilan</Label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('definitions')}
              className={`rounded-md border px-2.5 py-2 text-[11px] font-medium transition-colors tabular-nums ${
                activeTab === 'definitions'
                  ? 'border-chart-5 bg-chart-5/15 text-chart-5'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              Template ({definitions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sessions')}
              className={`rounded-md border px-2.5 py-2 text-[11px] font-medium transition-colors tabular-nums ${
                activeTab === 'sessions'
                  ? 'border-chart-5 bg-chart-5/15 text-chart-5'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              Sesi ({sessions.length})
            </button>
          </div>
        </div>
      </ComponentFloatingPanel>
    </div>
  );
}
