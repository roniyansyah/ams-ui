'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardList,
  MessageSquare,
  RefreshCw,
  Star,
  UserCheck,
  Edit3,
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

interface AttendanceRecord {
  id: number;
  student_id: number;
  attendance_status: 'present' | 'sick' | 'permitted' | 'absent' | 'rescheduled';
  checkin_method?: string | null;
  checkin_at?: string | null;
  override_reason?: string | null;
  feedback_rating?: number | null;
  feedback_criteria?: {
    discipline?: number;
    delivery?: number;
    mastery?: number;
    communication?: number;
  } | null;
  feedback_notes?: string | null;
  mentor_evaluation_notes?: string | null;
  student?: { id: number; name: string; email: string } | null;
}

interface EvaluationSession {
  id: number;
  title: string;
  meeting_number: number;
  scheduled_start: string;
  status: string;
  documentation_photo_url?: string | null;
  mentor_notes?: string | null;
  program?: { id: number; name: string } | null;
  branch?: { id: number; name: string } | null;
  physical_room?: { id: number; room_number: string; room_name: string } | null;
  mentor?: { id: number; name: string } | null;
  attendance_records: AttendanceRecord[];
}

export default function MonitorScheduleEvaluationsView() {
  const [summary, setSummary] = useState({
    total_sessions: 0,
    completed_sessions: 0,
    total_attendance_records: 0,
    present_count: 0,
    attendance_rate: 0,
    average_mentor_rating: 0,
    rated_responses: 0,
  });
  const [sessions, setSessions] = useState<EvaluationSession[]>([]);
  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([]);
  const [programs, setPrograms] = useState<Array<{ id: number; name: string }>>([]);
  const [students, setStudents] = useState<Array<{ id: number; name: string; email: string }>>([]);
  const [filterBranchId, setFilterBranchId] = useState('all');
  const [filterProgramId, setFilterProgramId] = useState('all');
  const [isLoading, setIsLoading] = useState(true);

  // Documentation Upload Modal
  const [docSession, setDocSession] = useState<EvaluationSession | null>(null);
  const [docPhotoFile, setDocPhotoFile] = useState<File | null>(null);
  const [docPhotoUrl, setDocPhotoUrl] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [docMarkCompleted, setDocMarkCompleted] = useState(true);
  const [isSavingDoc, setIsSavingDoc] = useState(false);

  // Override Attendance Modal
  const [overrideSession, setOverrideSession] = useState<EvaluationSession | null>(null);
  const [overrideForm, setOverrideForm] = useState({
    student_id: '',
    attendance_status: 'present',
    override_reason: '',
  });

  // 2-Way Feedback Modal
  const [feedbackSession, setFeedbackSession] = useState<EvaluationSession | null>(null);
  const [feedbackForm, setFeedbackForm] = useState({
    student_id: '',
    feedback_rating: 9,
    discipline: 5,
    delivery: 5,
    mastery: 5,
    communication: 5,
    feedback_notes: '',
    mentor_evaluation_notes: '',
  });

  const loadMetadata = useCallback(async () => {
    try {
      const [branchRes, progRes, userRes] = await Promise.all([
        apiService.auth.getBranches(),
        apiService.admin.programs.list({ per_page: 100 }),
        apiService.admin.users.list({ per_page: 100 }),
      ]);
      setBranches(branchRes?.data ?? []);
      setPrograms(Array.isArray(progRes?.data) ? progRes.data : (progRes?.data as any)?.data ?? []);
      const uList = Array.isArray(userRes?.data) ? userRes.data : (userRes?.data as any)?.data ?? [];
      setStudents(Array.isArray(uList) ? uList : []);
    } catch (err) {
      console.error('Failed loading evaluation metadata', err);
    }
  }, []);

  const fetchEvaluations = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: Record<string, any> = {};
      if (filterBranchId !== 'all') params.branch_id = Number(filterBranchId);
      if (filterProgramId !== 'all') params.program_id = Number(filterProgramId);

      const res = await apiService.learning.scheduleEvaluations.list(params);
      if (res?.data) {
        setSummary(res.data.summary);
        setSessions(res.data.sessions ?? []);
      }
    } catch (err) {
      console.error('Failed loading schedule evaluations', err);
    } finally {
      setIsLoading(false);
    }
  }, [filterBranchId, filterProgramId]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void fetchEvaluations();
  }, [fetchEvaluations]);

  const handleSaveDocumentation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docSession) return;
    setIsSavingDoc(true);
    try {
      const fd = new FormData();
      if (docPhotoFile) fd.append('photo', docPhotoFile);
      if (docPhotoUrl.trim()) fd.append('documentation_photo_url', docPhotoUrl.trim());
      if (docNotes.trim()) fd.append('mentor_notes', docNotes.trim());
      fd.append('mark_completed', docMarkCompleted ? '1' : '0');

      await apiService.learning.classSessions.uploadDocumentation(docSession.id, fd);
      setDocSession(null);
      await fetchEvaluations();
    } catch (err: any) {
      alertActions.error('Gagal menyimpan dokumentasi', err?.response?.data?.message || err?.message || 'Gagal menyimpan dokumentasi.');
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideSession) return;
    try {
      await apiService.learning.classSessions.overrideAttendance(overrideSession.id, {
        student_id: Number(overrideForm.student_id),
        attendance_status: overrideForm.attendance_status,
        override_reason: overrideForm.override_reason,
      });
      setOverrideSession(null);
      await fetchEvaluations();
    } catch (err: any) {
      alertActions.error('Gagal memperbarui presensi', err?.response?.data?.message || err?.message || 'Gagal memperbarui presensi.');
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackSession) return;
    try {
      await apiService.learning.classSessions.submitFeedback(feedbackSession.id, {
        student_id: Number(feedbackForm.student_id),
        feedback_rating: Number(feedbackForm.feedback_rating),
        feedback_criteria: {
          discipline: Number(feedbackForm.discipline),
          delivery: Number(feedbackForm.delivery),
          mastery: Number(feedbackForm.mastery),
          communication: Number(feedbackForm.communication),
        },
        feedback_notes: feedbackForm.feedback_notes || undefined,
        mentor_evaluation_notes: feedbackForm.mentor_evaluation_notes || undefined,
      });
      setFeedbackSession(null);
      await fetchEvaluations();
    } catch (err: any) {
      alertActions.error('Gagal menyimpan feedback', err?.response?.data?.message || err?.message || 'Gagal menyimpan feedback 2 arah.');
    }
  };

  const getAttendanceBadge = (status: string) => {
    switch (status) {
      case 'present':
        return (
          <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60">
            Hadir
          </Badge>
        );
      case 'permitted':
      case 'rescheduled':
        return (
          <Badge className="bg-[#E1F3FE] text-[#1F6C9F] border-[#C5E4FA] dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60">
            {status === 'rescheduled' ? 'Rescheduled' : 'Izin'}
          </Badge>
        );
      case 'sick':
        return (
          <Badge className="bg-[#FBF3DB] text-[#956400] border-[#F0E1B4] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60">
            Sakit
          </Badge>
        );
      default:
        return (
          <Badge className="bg-[#FDEBEC] text-[#9F2F2D] border-[#F8D0D3] dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60">
            Alpa
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="rounded-xl border border-border bg-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">Monitor</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Schedule Evaluation &amp; Presensi Lapangan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Rekap kehadiran QR/PIN, dokumentasi foto kelas (R2/CDN), dan ulasan rating Likert 1–10 timbal balik antara siswa dan mentor.
          </p>
        </div>
        <Button variant="outline" onClick={fetchEvaluations} className="min-h-11 sm:min-h-10 rounded-md">
          <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
        </Button>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Total Sesi Bimbingan</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-foreground">{summary.total_sessions}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{summary.completed_sessions} sesi selesai</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Tingkat Kehadiran</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#346538] dark:text-emerald-300">
            {summary.attendance_rate}%
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {summary.present_count} dari {summary.total_attendance_records} presensi
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Rata-rata Rating Mentor</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#956400] dark:text-amber-300 flex items-center gap-1.5">
            <Star className="size-5 fill-current" />
            {summary.average_mentor_rating} / 10
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{summary.rated_responses} ulasan masuk</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Standar Kelulusan</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-foreground">Min. 80%</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Syarat klaim sertifikat</p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-border bg-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select
          value={filterBranchId}
          onChange={(e) => setFilterBranchId(e.target.value)}
          className="min-h-10 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="all">Semua Cabang</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={filterProgramId}
          onChange={(e) => setFilterProgramId(e.target.value)}
          className="min-h-10 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="all">Semua Program</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Sessions & Attendance Cards */}
      <div className="space-y-4">
        {sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            {isLoading ? 'Memuat evaluasi sesi...' : 'Belum ada data evaluasi sesi bimbingan.'}
          </div>
        ) : (
          sessions.map((s) => (
            <div key={s.id} className="rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-border pb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-base text-foreground">
                      {s.title} <span className="font-mono text-xs text-muted-foreground">(#{s.meeting_number})</span>
                    </h3>
                    <Badge className="bg-muted text-foreground border-border font-mono">{s.status}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Mentor: <span className="font-medium text-foreground">{s.mentor?.name || '-'}</span> · Cabang:{' '}
                    {s.branch?.name || 'Online'} · {new Date(s.scheduled_start).toLocaleString('id-ID')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDocSession(s);
                      setDocPhotoFile(null);
                      setDocPhotoUrl(s.documentation_photo_url ?? '');
                      setDocNotes(s.mentor_notes ?? '');
                      setDocMarkCompleted(s.status !== 'completed');
                    }}
                    className="h-8 text-xs"
                  >
                    <Camera className="size-3.5 mr-1.5" /> Dokumentasi Sesi
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setOverrideSession(s);
                      setOverrideForm({ student_id: '', attendance_status: 'present', override_reason: '' });
                    }}
                    className="h-8 text-xs"
                  >
                    <UserCheck className="size-3.5 mr-1.5" /> Presensi Manual
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      const firstRec = s.attendance_records[0];
                      setFeedbackSession(s);
                      setFeedbackForm({
                        student_id: firstRec?.student_id ? String(firstRec.student_id) : '',
                        feedback_rating: firstRec?.feedback_rating ?? 9,
                        discipline: firstRec?.feedback_criteria?.discipline ?? 5,
                        delivery: firstRec?.feedback_criteria?.delivery ?? 5,
                        mastery: firstRec?.feedback_criteria?.mastery ?? 5,
                        communication: firstRec?.feedback_criteria?.communication ?? 5,
                        feedback_notes: firstRec?.feedback_notes ?? '',
                        mentor_evaluation_notes: firstRec?.mentor_evaluation_notes ?? '',
                      });
                    }}
                    className="h-8 text-xs"
                  >
                    <MessageSquare className="size-3.5 mr-1.5" /> Input Evaluasi 2 Arah
                  </Button>
                </div>
              </div>

              {/* Documentation Preview Strip */}
              {(s.documentation_photo_url || s.mentor_notes) && (
                <div className="rounded-lg border border-border bg-muted/40 p-3 flex flex-col sm:flex-row sm:items-center gap-3 text-xs">
                  {s.documentation_photo_url && (
                    <a
                      href={s.documentation_photo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4 text-foreground shrink-0"
                    >
                      <CheckCircle2 className="size-3.5 text-[#346538]" /> Lihat Foto Dokumentasi
                    </a>
                  )}
                  {s.mentor_notes && (
                    <span className="text-muted-foreground">Catatan Mentor: {s.mentor_notes}</span>
                  )}
                </div>
              )}

              {/* Attendance & Feedback Table */}
              {s.attendance_records.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada catatan presensi siswa di sesi ini.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted text-muted-foreground uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-2 font-medium">Siswa</th>
                        <th className="px-3 py-2 font-medium">Kehadiran</th>
                        <th className="px-3 py-2 font-medium">Metode</th>
                        <th className="px-3 py-2 font-medium">Rating Mentor</th>
                        <th className="px-3 py-2 font-medium">Ulasan Siswa &amp; Catatan Mentor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {s.attendance_records.map((rec) => (
                        <tr key={rec.id}>
                          <td className="px-3 py-2 font-medium text-foreground">
                            {rec.student?.name || `User #${rec.student_id}`}
                          </td>
                          <td className="px-3 py-2">{getAttendanceBadge(rec.attendance_status)}</td>
                          <td className="px-3 py-2 font-mono text-muted-foreground">
                            {rec.checkin_method || '-'}
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold text-foreground">
                            {rec.feedback_rating ? `${rec.feedback_rating}/10` : '-'}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {rec.feedback_notes && <div>Siswa: &ldquo;{rec.feedback_notes}&rdquo;</div>}
                            {rec.mentor_evaluation_notes && (
                              <div className="text-foreground">Mentor: &ldquo;{rec.mentor_evaluation_notes}&rdquo;</div>
                            )}
                            {rec.override_reason && (
                              <div className="italic">Override: {rec.override_reason}</div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Documentation Modal */}
      <Dialog open={Boolean(docSession)} onOpenChange={(o) => !o && setDocSession(null)}>
        <DialogContent className="max-w-md border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Dokumentasi Foto &amp; Penutupan Sesi</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveDocumentation} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Unggah Foto Dokumentasi (Cloudflare R2 / Storage)</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => setDocPhotoFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Atau URL Foto Dokumentasi (HTTPS)</Label>
              <Input
                type="url"
                value={docPhotoUrl}
                onChange={(e) => setDocPhotoUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>Ringkasan Materi &amp; Catatan Mentor</Label>
              <textarea
                rows={3}
                value={docNotes}
                onChange={(e) => setDocNotes(e.target.value)}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
                placeholder="Materi yang dibahas dan progres kelas..."
              />
            </div>
            <label className="flex items-center justify-between rounded-lg border border-border p-3 text-xs cursor-pointer">
              <span>Tandai Sesi Selesai (Completed)</span>
              <Switch checked={docMarkCompleted} onCheckedChange={setDocMarkCompleted} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDocSession(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSavingDoc}>
                {isSavingDoc ? 'Mengunggah...' : 'Simpan Dokumentasi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Override Attendance Modal */}
      <Dialog open={Boolean(overrideSession)} onOpenChange={(o) => !o && setOverrideSession(null)}>
        <DialogContent className="max-w-md border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Presensi Manual / Override</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleOverrideSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Siswa *</Label>
              <select
                required
                value={overrideForm.student_id}
                onChange={(e) => setOverrideForm((p) => ({ ...p, student_id: e.target.value }))}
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
              <Label>Status Kehadiran *</Label>
              <select
                value={overrideForm.attendance_status}
                onChange={(e) => setOverrideForm((p) => ({ ...p, attendance_status: e.target.value }))}
                className="w-full min-h-10 rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="present">Hadir (Present)</option>
                <option value="permitted">Izin (Permitted)</option>
                <option value="sick">Sakit (Sick)</option>
                <option value="rescheduled">Rescheduled</option>
                <option value="absent">Alpa (Absent)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Alasan Perubahan *</Label>
              <Input
                required
                minLength={3}
                value={overrideForm.override_reason}
                onChange={(e) => setOverrideForm((p) => ({ ...p, override_reason: e.target.value }))}
                placeholder="Contoh: Kendala jaringan QR, hadir penuh di kelas"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOverrideSession(null)}>
                Batal
              </Button>
              <Button type="submit">Simpan Presensi</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 2-Way Feedback & Rating Modal */}
      <Dialog open={Boolean(feedbackSession)} onOpenChange={(o) => !o && setFeedbackSession(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl flex items-center gap-2">
              <ClipboardList className="size-5" /> Evaluasi &amp; Ulasan 2 Arah
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleFeedbackSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Siswa *</Label>
              <select
                required
                value={feedbackForm.student_id}
                onChange={(e) => {
                  const sid = e.target.value;
                  const existing = feedbackSession?.attendance_records.find((r) => String(r.student_id) === sid);
                  setFeedbackForm((p) => ({
                    ...p,
                    student_id: sid,
                    feedback_rating: existing?.feedback_rating ?? 9,
                    discipline: existing?.feedback_criteria?.discipline ?? 5,
                    delivery: existing?.feedback_criteria?.delivery ?? 5,
                    mastery: existing?.feedback_criteria?.mastery ?? 5,
                    communication: existing?.feedback_criteria?.communication ?? 5,
                    feedback_notes: existing?.feedback_notes ?? '',
                    mentor_evaluation_notes: existing?.mentor_evaluation_notes ?? '',
                  }));
                }}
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

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="space-y-1 sm:col-span-5">
                <Label>Rating Keseluruhan Mentor (1-10)</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={feedbackForm.feedback_rating}
                  onChange={(e) => setFeedbackForm((p) => ({ ...p, feedback_rating: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1 col-span-1 sm:col-span-2">
                <Label className="text-xs">Kedisiplinan (1-5)</Label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={feedbackForm.discipline}
                  onChange={(e) => setFeedbackForm((p) => ({ ...p, discipline: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1 col-span-1 sm:col-span-3">
                <Label className="text-xs">Penyampaian Materi (1-5)</Label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={feedbackForm.delivery}
                  onChange={(e) => setFeedbackForm((p) => ({ ...p, delivery: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1 col-span-1 sm:col-span-2">
                <Label className="text-xs">Penguasaan (1-5)</Label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={feedbackForm.mastery}
                  onChange={(e) => setFeedbackForm((p) => ({ ...p, mastery: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1 col-span-1 sm:col-span-3">
                <Label className="text-xs">Komunikasi (1-5)</Label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={feedbackForm.communication}
                  onChange={(e) => setFeedbackForm((p) => ({ ...p, communication: Number(e.target.value) }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Ulasan &amp; Saran Siswa untuk Mentor</Label>
              <textarea
                rows={2}
                value={feedbackForm.feedback_notes}
                onChange={(e) => setFeedbackForm((p) => ({ ...p, feedback_notes: e.target.value }))}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
                placeholder="Kesan dan pesan siswa terhadap sesi bimbingan..."
              />
            </div>

            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Edit3 className="size-3.5" /> Catatan Evaluasi Mentor untuk Siswa
              </Label>
              <textarea
                rows={2}
                value={feedbackForm.mentor_evaluation_notes}
                onChange={(e) => setFeedbackForm((p) => ({ ...p, mentor_evaluation_notes: e.target.value }))}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
                placeholder="Evaluasi pemahaman dan target belajar siswa berikutnya..."
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFeedbackSession(null)}>
                Batal
              </Button>
              <Button type="submit">Simpan Evaluasi</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
