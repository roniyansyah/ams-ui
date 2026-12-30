'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Shield,
  KeyRound,
  RefreshCw,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  Copy,
  Check,
  Building2,
  Laptop,
  MoreVertical,
  Trash2,
  Edit,
  UserCheck,
  UserPlus,
  UserMinus,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { apiService } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';

interface ExamSessionItem {
  id: number;
  exam_package_id: number;
  program_id?: number | null;
  batch_id?: number | null;
  branch_id?: number | null;
  physical_room_id?: number | null;
  title: string;
  delivery_type: 'online' |'offline_branch' |'hybrid';
  session_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  max_capacity: number;
  current_participants_count: number;
  participants_count?: number;
  session_token?: string | null;
  token_generated_at?: string | null;
  status: 'scheduled' |'in_progress' |'completed' |'cancelled';
  allow_late_entry: boolean;
  late_entry_limit_minutes: number;
  package?: {
    id: number;
    name: string;
    visual_mode?: string;
    duration_minutes?: number;
  };
  program?: {
    id: number;
    name: string;
    slug?: string;
  };
  branch?: {
    id: number;
    name: string;
    code?: string;
  };
  physical_room?: {
    id: number;
    room_name: string;
    room_number: string;
    capacity: number;
  };
  proctor_assignments?: Array<{
    id: number;
    user_id: number;
    role: string;
    user?: {
      id: number;
      name: string;
      email: string;
    };
  }>;
}

export default function MonitorSessionsView() {
  const [sessions, setSessions] = useState<ExamSessionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deliveryFilter, setDeliveryFilter] = useState('all');

  // Metadata dropdowns
  const [packages, setPackages] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [physicalRooms, setPhysicalRooms] = useState<any[]>([]);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedSession, setSelectedSession] = useState<ExamSessionItem | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    exam_package_id: '',
    program_id: '',
    branch_id: '',
    physical_room_id: '',
    title: '',
    delivery_type: 'online',
    session_date: new Date().toISOString().slice(0, 10),
    start_time: '09:00',
    end_time: '10:40',
    duration_minutes: 100,
    max_capacity: 50,
    allow_late_entry: true,
    late_entry_limit_minutes: 15,
  });

  // Proctor Modal State
  const [isProctorModalOpen, setIsProctorModalOpen] = useState(false);
  const [proctorUserId, setProctorUserId] = useState('');
  const [proctorRole, setProctorRole] = useState('chief_proctor');
  const [proctorNotes, setProctorNotes] = useState('');

  // Roster Modal State
  const [isRosterModalOpen, setIsRosterModalOpen] = useState(false);
  const [rosterList, setRosterList] = useState<any[]>([]);
  const [isRosterLoading, setIsRosterLoading] = useState(false);

  // Copy feedback
  const [copiedTokenId, setCopiedTokenId] = useState<number | null>(null);

  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiService.assessment.getSessions({
        search: search || undefined,
        branch_id: branchFilter !== 'all' ? Number(branchFilter) : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        delivery_type: deliveryFilter !== 'all' ? deliveryFilter : undefined,
        per_page: 50,
      });
      if (res?.data) {
        setSessions(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load assessment sessions: ', err);
    } finally {
      setIsLoading(false);
    }
  }, [search, branchFilter, statusFilter, deliveryFilter]);

  const fetchDropdowns = async () => {
    try {
      const [pkgsRes, roomsRes] = await Promise.all([
        apiService.assessment.getBlueprints({ per_page: 100 }),
        apiService.physicalRooms.list({ per_page: 100 }),
      ]);
      if (pkgsRes?.data) setPackages(pkgsRes.data);
      if (roomsRes?.data) setPhysicalRooms(roomsRes.data);
    } catch (err) {
      console.error('Failed to load dropdown options: ', err);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    fetchDropdowns();
  }, []);

  const handleCopyToken = (sessionId: number, token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedTokenId(sessionId);
    setTimeout(() => setCopiedTokenId(null), 2000);
  };

  const handleGenerateToken = async (sessionId: number) => {
    try {
      const res: any = await apiService.assessment.generateSessionToken(sessionId);
      const generatedToken = res?.data?.token || res?.token;
      if (generatedToken) {
        setSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? { ...s, session_token: generatedToken, status: 'in_progress' } : s))
        );
      }
    } catch (err: any) {
      alertActions.error('Gagal merilis token', err.message || 'Gagal merilis token sesi.');
    }
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        exam_package_id: Number(formData.exam_package_id),
        program_id: formData.program_id ? Number(formData.program_id) : null,
        branch_id: formData.branch_id ? Number(formData.branch_id) : null,
        physical_room_id: formData.physical_room_id ? Number(formData.physical_room_id) : null,
        duration_minutes: Number(formData.duration_minutes),
        max_capacity: Number(formData.max_capacity),
        late_entry_limit_minutes: Number(formData.late_entry_limit_minutes),
      };

      if (isEditing && selectedSession) {
        await apiService.assessment.updateSession(selectedSession.id, payload);
      } else {
        await apiService.assessment.createSession(payload);
      }

      setIsCreateModalOpen(false);
      fetchSessions();
    } catch (err: any) {
      alertActions.error('Gagal menyimpan sesi', err.message || 'Gagal menyimpan sesi ujian.');
    }
  };

  const handleDeleteSession = async (sessionId: number) => {
    if (!confirm('Apakah Anda yakin ingin membatalkan dan menghapus sesi ujian ini? ')) return;
    try {
      await apiService.assessment.deleteSession(sessionId);
      fetchSessions();
    } catch (err: any) {
      alertActions.error('Gagal menghapus sesi', err.message || 'Gagal menghapus sesi.');
    }
  };

  // Open Proctors Modal
  const openProctorsModal = (session: ExamSessionItem) => {
    setSelectedSession(session);
    setProctorUserId('');
    setProctorNotes('');
    setIsProctorModalOpen(true);
  };

  const handleAssignProctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession || !proctorUserId) return;
    try {
      await apiService.assessment.assignProctor(selectedSession.id, {
        user_id: Number(proctorUserId),
        role: proctorRole,
        assigned_notes: proctorNotes,
      });
      setIsProctorModalOpen(false);
      fetchSessions();
    } catch (err: any) {
      alertActions.error('Gagal menugaskan pengawas', err.message || 'Gagal menugaskan pengawas.');
    }
  };

  const handleRemoveProctor = async (assignmentId: number) => {
    if (!selectedSession || !confirm('Hapus penugasan pengawas ini? ')) return;
    try {
      await apiService.assessment.removeProctor(selectedSession.id, assignmentId);
      fetchSessions();
      setIsProctorModalOpen(false);
    } catch (err: any) {
      alertActions.error('Gagal menghapus penugasan', err.message || 'Gagal menghapus penugasan.');
    }
  };

  // Open Roster Modal
  const openRosterModal = async (session: ExamSessionItem) => {
    setSelectedSession(session);
    setIsRosterModalOpen(true);
    setIsRosterLoading(true);
    try {
      const res = await apiService.assessment.getSessionRoster(session.id);
      if (res?.data) {
        setRosterList(res.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsRosterLoading(false);
    }
  };

  const handleBulkRoster = async () => {
    if (!selectedSession) return;
    try {
      setIsRosterLoading(true);
      await apiService.assessment.bulkRosterAssign(selectedSession.id, {
        program_id: selectedSession.program_id ?? undefined,
      });
      const res = await apiService.assessment.getSessionRoster(selectedSession.id);
      if (res?.data) setRosterList(res.data);
      fetchSessions();
    } catch (err: any) {
      alertActions.error('Gagal mendaftarkan roster', err.message || 'Gagal mendaftarkan peserta ke roster.');
    } finally {
      setIsRosterLoading(false);
    }
  };

  // Metrics summary
  const totalSessions = sessions.length;
  const inProgressCount = sessions.filter((s) => s.status === 'in_progress').length;
  const scheduledCount = sessions.filter((s) => s.status === 'scheduled').length;
  const completedCount = sessions.filter((s) => s.status === 'completed').length;

  return (
    <div className="space-y-6 p-6">
      {/* Editorial Header Surface */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-card p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                <Laptop className="size-5" />
              </span>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Assessment Sessions & Room Control
              </h1>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Manajemen sesi ruang ujian tatap muka cabang & online serentak, alokasi kursi, penugasan pengawas, dan rilis token ujian dinamis.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchSessions}
              className="text-xs h-9 bg-card border-border hover:bg-card"
            >
              <RefreshCw className={`size-3.5 mr-1.5 ${isLoading ? 'animate-spin' :''}`} /> Segarkan
            </Button>

            <Button
              size="sm"
              onClick={() => {
                setIsEditing(false);
                setSelectedSession(null);
                setFormData({
                  exam_package_id: packages[0]?.id ? String(packages[0].id) :'',
                  program_id: '',
                  branch_id: '',
                  physical_room_id: '',
                  title: '',
                  delivery_type: 'online',
                  session_date: new Date().toISOString().slice(0, 10),
                  start_time: '09:00',
                  end_time: '10:40',
                  duration_minutes: 100,
                  max_capacity: 50,
                  allow_late_entry: true,
                  late_entry_limit_minutes: 15,
                });
                setIsCreateModalOpen(true);
              }}
              className="text-xs h-9 bg-primary text-primary-foreground font-semibold"
            >
              <Plus className="size-3.5 mr-1.5" /> Buat Sesi Ujian Baru
            </Button>
          </div>
        </div>
      </div>

      {/* 4 Minimalist Stat Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="p-4 rounded-xl border border-border bg-card flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-muted-foreground">Total Sesi Terjadwal</div>
            <div className="text-2xl font-extrabold text-foreground mt-1">{totalSessions}</div>
            <div className="text-[10px] text-muted-foreground">Sesi terdata di sistem</div>
          </div>
          <Calendar className="size-7 text-primary/40" />
        </div>

        <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-muted-foreground">Sedang Berjalan (Live)</div>
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-2">
              <span className="relative flex size-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full size-2.5 bg-emerald-500"></span>
              </span>
              {inProgressCount}
            </div>
            <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">Token aktif & dipantau</div>
          </div>
          <Sparkles className="size-7 text-emerald-500/40" />
        </div>

        <div className="p-4 rounded-xl border border-sky-500/20 bg-sky-500/5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-muted-foreground">Akan Datang (Scheduled)</div>
            <div className="text-2xl font-extrabold text-sky-600 dark:text-sky-400 mt-1">{scheduledCount}</div>
            <div className="text-[10px] text-sky-700 dark:text-sky-400 font-medium">Menunggu jam mulai</div>
          </div>
          <Clock className="size-7 text-sky-500/40" />
        </div>

        <div className="p-4 rounded-xl border border-border bg-card flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-muted-foreground">Selesai Diselenggarakan</div>
            <div className="text-2xl font-extrabold text-muted-foreground mt-1">{completedCount}</div>
            <div className="text-[10px] text-muted-foreground">Siap cetak berita acara</div>
          </div>
          <CheckCircle2 className="size-7 text-muted-foreground/40" />
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px] max-w-xs flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari sesi atau kode token..."
              className="pl-9 h-9 text-xs bg-card border-border focus:border-primary/60"
            />
          </div>

          <select
            value={deliveryFilter}
            onChange={(e) => setDeliveryFilter(e.target.value)}
            className="h-9 px-3 rounded-lg text-xs bg-card border border-border text-foreground focus:outline-none focus:border-primary/60"
          >
            <option value="all">Semua Tipe Ruang</option>
            <option value="online">Virtual / Online Course</option>
            <option value="offline_branch">Tatap Muka Cabang</option>
            <option value="hybrid">Hybrid</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-lg text-xs bg-card border border-border text-foreground focus:outline-none focus:border-primary/60"
          >
            <option value="all">Semua Status Sesi</option>
            <option value="scheduled">Terjadwal</option>
            <option value="in_progress">Sedang Berjalan</option>
            <option value="completed">Selesai</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
        </div>
      </div>

      {/* Main Glass Data Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted text-muted-foreground uppercase text-[10px] tracking-wider border-b border-border">
              <tr>
                <th className="px-4 py-3">Sesi & Paket Ujian</th>
                <th className="px-4 py-3">Jadwal & Waktu</th>
                <th className="px-4 py-3">Lokasi / Cabang</th>
                <th className="px-4 py-3">Kuota & Roster</th>
                <th className="px-4 py-3 text-center">Token Ujian Live</th>
                <th className="px-4 py-3">Pengawas (Proctors)</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                    <RefreshCw className="size-5 animate-spin mx-auto mb-2 text-primary" />
                    Memuat daftar sesi ruang ujian...
                  </td>
                </tr>
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                    <Laptop className="size-8 mx-auto mb-2 text-muted-foreground/30" />
                    Belum ada sesi ruang ujian yang dibuat.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => {
                  const rosterCount = s.participants_count ?? s.current_participants_count ?? 0;
                  const capacityPercent = Math.min(100, Math.round((rosterCount / s.max_capacity) * 100));

                  return (
                    <tr key={s.id} className="hover:bg-muted transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground text-[12px]">{s.title}</div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                          <span>{s.package?.name ?? 'Blueprint Terpilih'}</span>
                          {s.package?.visual_mode && (
                            <Badge variant="outline" className="text-[9px] px-1 py-0 uppercase">
                              {s.package.visual_mode}
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-foreground">{s.session_date}</div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Clock className="size-3" />
                          {s.start_time} - {s.end_time} ({s.duration_minutes}m)
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        {s.delivery_type === 'online' ? (
                          <div className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-medium">
                            <Laptop className="size-3.5" /> Virtual Online
                          </div>
                        ) : (
                          <div>
                            <div className="inline-flex items-center gap-1 text-foreground font-medium">
                              <Building2 className="size-3" /> {s.branch?.name ?? 'Cabang Terpilih'}
                            </div>
                            <div className="text-[10px] text-muted-foreground mt-0.5">
                              {s.physical_room?.room_name ?? 'Ruang Fisik'} (No: {s.physical_room?.room_number ?? '-'})
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap min-w-[130px]">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-semibold text-foreground">{rosterCount}</span>
                          <span className="text-muted-foreground">/ {s.max_capacity} Kursi</span>
                        </div>
                        <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              capacityPercent >= 100 ? 'bg-destructive' :'bg-primary'
                            }`}
                            style={{ width: `${capacityPercent}%` }}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-3 text-center">
                        {s.session_token ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary font-mono font-bold text-xs">
                            <span>{s.session_token}</span>
                            <button
                              onClick={() => handleCopyToken(s.id, s.session_token!)}
                              className="text-muted-foreground hover:text-foreground transition-colors"
                              title="Salin Token"
                            >
                              {copiedTokenId === s.id ? (
                                <Check className="size-3 text-emerald-500" />
                              ) : (
                                <Copy className="size-3" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleGenerateToken(s.id)}
                            className="h-6 px-2 text-[10px] bg-primary/5 hover:bg-primary/15 text-primary border-primary/20"
                          >
                            <KeyRound className="size-2.5 mr-1" /> Rilis Token
                          </Button>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] font-medium text-foreground">
                            {s.proctor_assignments?.length ?? 0} Pengawas
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openProctorsModal(s)}
                            className="h-6 px-1.5 text-[10px] text-primary"
                          >
                            Kelola
                          </Button>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-center">
                        {s.status === 'in_progress' ? (
                          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-semibold">
                            LIVE
                          </Badge>
                        ) : s.status === 'completed' ? (
                          <Badge variant="outline" className="text-muted-foreground text-[10px]">
                            SELESAI
                          </Badge>
                        ) : (
                          <Badge className="bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30 text-[10px]">
                            TERJADWAL
                          </Badge>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openRosterModal(s)}
                            className="h-7 px-2 text-[10px] bg-card"
                            title="Kelola Roster Peserta & Cetak Kartu"
                          >
                            <Users className="size-3 mr-1" /> Roster
                          </Button>

                          <a
                            href={`/api/v1/assessment/sessions/${s.id}/berita-acara`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center h-7 px-2 text-[10px] rounded-md border border-border bg-card hover:bg-muted text-foreground transition-colors"
                            title="Cetak Berita Acara Ujian Resmi"
                          >
                            <FileText className="size-3 mr-1 text-primary" /> BAP
                          </a>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteSession(s.id)}
                            className="h-7 px-1.5 text-muted-foreground hover:text-destructive"
                            title="Hapus Sesi"
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create / Edit Session */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="max-w-lg bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
              <Laptop className="size-4 text-primary" />
              {isEditing ? 'Perbarui Sesi Ujian' :'Buat Sesi Ujian Baru'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveSession} className="space-y-3.5 pt-2 text-xs">
            <div>
              <Label className="text-xs font-semibold">Judul Sesi Ujian</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Contoh: TryOut Akbar CPNS Gelombang 1"
                className="h-8 text-xs mt-1"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Paket Soal Blueprint</Label>
                <select
                  value={formData.exam_package_id}
                  onChange={(e) => setFormData({ ...formData, exam_package_id: e.target.value })}
                  className="w-full h-8 px-2 rounded-md border border-border bg-background text-xs mt-1"
                  required
                >
                  <option value="">Pilih Paket Soal...</option>
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.visual_mode ?? 'Standard'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-semibold">Tipe Pelaksanaan</Label>
                <select
                  value={formData.delivery_type}
                  onChange={(e) => setFormData({ ...formData, delivery_type: e.target.value as any })}
                  className="w-full h-8 px-2 rounded-md border border-border bg-background text-xs mt-1"
                >
                  <option value="online">Virtual / Online Course</option>
                  <option value="offline_branch">Tatap Muka Cabang</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
            </div>

            {formData.delivery_type !== 'online' && (
              <div>
                <Label className="text-xs font-semibold">Ruangan Fisik Cabang</Label>
                <select
                  value={formData.physical_room_id}
                  onChange={(e) => {
                    const roomId = e.target.value;
                    const room = physicalRooms.find((r) => r.id === Number(roomId));
                    setFormData({
                      ...formData,
                      physical_room_id: roomId,
                      branch_id: room?.branch_id ? String(room.branch_id) : formData.branch_id,
                      max_capacity: room?.capacity ?? formData.max_capacity,
                    });
                  }}
                  className="w-full h-8 px-2 rounded-md border border-border bg-background text-xs mt-1"
                  required
                >
                  <option value="">Pilih Ruang Kelas Cabang...</option>
                  {physicalRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.room_name} (No: {r.room_number}, Kapasitas: {r.capacity} Kursi)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold">Tanggal Ujian</Label>
                <Input
                  type="date"
                  value={formData.session_date}
                  onChange={(e) => setFormData({ ...formData, session_date: e.target.value })}
                  className="h-8 text-xs mt-1"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">Jam Mulai</Label>
                <Input
                  type="time"
                  value={formData.start_time}
                  onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                  className="h-8 text-xs mt-1"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">Jam Selesai</Label>
                <Input
                  type="time"
                  value={formData.end_time}
                  onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                  className="h-8 text-xs mt-1"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Durasi (Menit)</Label>
                <Input
                  type="number"
                  value={formData.duration_minutes}
                  onChange={(e) => setFormData({ ...formData, duration_minutes: Number(e.target.value) })}
                  className="h-8 text-xs mt-1"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">Batas Kuota Peserta</Label>
                <Input
                  type="number"
                  value={formData.max_capacity}
                  onChange={(e) => setFormData({ ...formData, max_capacity: Number(e.target.value) })}
                  className="h-8 text-xs mt-1"
                  required
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="bg-primary text-primary-foreground font-semibold">
                Simpan Sesi Ujian
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Proctor Assignments */}
      <Dialog open={isProctorModalOpen} onOpenChange={setIsProctorModalOpen}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
              <Shield className="size-4 text-primary" /> Tim Pengawas (Proctor)
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-muted-foreground text-[11px] uppercase tracking-wider">
                Pengawas yang Ditugaskan
              </div>
              {selectedSession?.proctor_assignments?.length === 0 ? (
                <div className="p-3 text-center text-muted-foreground border border-dashed border-border rounded-lg">
                  Belum ada pengawas yang ditugaskan.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {selectedSession?.proctor_assignments?.map((proc) => (
                    <div
                      key={proc.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-card border border-border"
                    >
                      <div>
                        <div className="font-semibold text-foreground">{proc.user?.name ?? 'Pengawas'}</div>
                        <div className="text-[10px] text-muted-foreground uppercase">{proc.role.replace('_', '')}</div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveProctor(proc.id)}
                        className="h-6 px-1.5 text-destructive hover:bg-destructive/10"
                      >
                        <UserMinus className="size-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleAssignProctor} className="p-3 rounded-lg bg-muted border border-border space-y-2.5">
              <div className="font-semibold text-foreground text-[11px]">Tugaskan Pengawas Baru</div>
              <div>
                <Label className="text-[11px]">User ID Pengawas / Tentor</Label>
                <Input
                  type="number"
                  value={proctorUserId}
                  onChange={(e) => setProctorUserId(e.target.value)}
                  placeholder="Masukkan User ID..."
                  className="h-8 text-xs mt-1"
                  required
                />
              </div>

              <div>
                <Label className="text-[11px]">Peran Pengawas</Label>
                <select
                  value={proctorRole}
                  onChange={(e) => setProctorRole(e.target.value)}
                  className="w-full h-8 px-2 rounded-md border border-border bg-background text-xs mt-1"
                >
                  <option value="chief_proctor">Chief Proctor (Pengawas Utama)</option>
                  <option value="assistant_proctor">Assistant Proctor (Pendamping)</option>
                  <option value="technical_support">Technical Support (IT)</option>
                </select>
              </div>

              <Button type="submit" size="sm" className="w-full h-8 bg-primary text-primary-foreground font-semibold">
                <UserPlus className="size-3 mr-1.5" /> Tugaskan ke Sesi
              </Button>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Roster Peserta */}
      <Dialog open={isRosterModalOpen} onOpenChange={setIsRosterModalOpen}>
        <DialogContent className="max-w-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold flex items-center justify-between">
              <span className="flex items-center gap-2 text-foreground">
                <Users className="size-4 text-primary" /> Roster Peserta Ujian: {selectedSession?.title}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={handleBulkRoster}
                className="h-7 text-xs bg-primary/10 border-primary/20 text-primary font-semibold"
              >
                <UserCheck className="size-3 mr-1" /> Bulk Roster Program
              </Button>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 pt-2 text-xs">
            <div className="max-h-[350px] overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted text-muted-foreground text-[10px] uppercase">
                  <tr>
                    <th className="px-3 py-2">No</th>
                    <th className="px-3 py-2">Nama Peserta</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Meja</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Kartu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {isRosterLoading ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                        <RefreshCw className="size-4 animate-spin mx-auto mb-1 text-primary" />
                        Memuat data roster...
                      </td>
                    </tr>
                  ) : rosterList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                        Belum ada peserta terdaftar. Klik"Bulk Roster Program" untuk memasukkan siswa.
                      </td>
                    </tr>
                  ) : (
                    rosterList.map((p, idx) => (
                      <tr key={p.id}>
                        <td className="px-3 py-2 text-muted-foreground">{idx + 1}</td>
                        <td className="px-3 py-2 font-semibold text-foreground">{p.user?.name ?? 'Peserta'}</td>
                        <td className="px-3 py-2 text-muted-foreground">{p.user?.email ?? '-'}</td>
                        <td className="px-3 py-2 font-mono">{p.seat_number ?? '-'}</td>
                        <td className="px-3 py-2">
                          <Badge variant="outline" className="text-[9px] uppercase">
                            {p.attendance_status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <a
                            href={`/api/v1/assessment/sessions/${selectedSession?.id}/kartu-peserta/${p.user_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center h-6 px-2 text-[10px] rounded bg-muted hover:bg-muted text-foreground"
                          >
                            <Printer className="size-2.5 mr-1" /> Cetak
                          </a>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
