'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Building2,
  MapPin,
  Lock,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiService } from '@/lib/api';

interface AvailableSlot {
  id: number;
  mentor_id: number;
  branch_id?: number | null;
  physical_room_id?: number | null;
  learning_topic?: string | null;
  subject?: string | null;
  location?: string | null;
  slot_status: 'available' | 'booked' | 'blocked';
  start_time: string;
  end_time: string;
  duration_minutes: number;
  mentor?: {
    id: number;
    specialization?: string;
    user?: {
      id: number;
      name: string;
      email: string;
      branch_id?: number | null;
    };
  };
  branch?: { id: number; name: string; code: string } | null;
  physical_room?: { id: number; room_name: string; room_number: string } | null;
}

const DAYS = [
  { value: 1, label: 'Sen' },
  { value: 2, label: 'Sel' },
  { value: 3, label: 'Rab' },
  { value: 4, label: 'Kam' },
  { value: 5, label: 'Jum' },
  { value: 6, label: 'Sab' },
  { value: 0, label: 'Min' },
];

export default function ScheduleAvailableTimeView() {
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([]);
  const [rooms, setRooms] = useState<Array<{ id: number; branch_id?: number | null; room_name: string; room_number: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [filterMentorId, setFilterMentorId] = useState('all');
  const [filterBranchId, setFilterBranchId] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTopic, setSearchTopic] = useState('');

  // Bulk modal state
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [bulkForm, setBulkForm] = useState({
    mentor_id: '',
    branch_id: '',
    physical_room_id: '',
    learning_topic: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    days_of_week: [1, 3, 5] as number[],
    start_time: '09:00',
    end_time: '15:00',
    duration_minutes: 60,
    break_minutes: 15,
    location: '',
  });

  const loadMetadata = useCallback(async () => {
    try {
      const [branchRes, roomRes, mentorRes] = await Promise.all([
        apiService.auth.getBranches(),
        apiService.physicalRooms.list({ per_page: 100 }),
        apiService.learning.mentors.list({ per_page: 100 }),
      ]);
      setBranches(branchRes?.data ?? []);
      setRooms(roomRes?.data ?? []);
      const mList = Array.isArray(mentorRes?.data)
        ? mentorRes.data
        : mentorRes?.data?.data ?? mentorRes ?? [];
      setMentors(Array.isArray(mList) ? mList : []);
    } catch (err) {
      console.error('Failed loading schedule metadata', err);
    }
  }, []);

  const fetchSlots = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: Record<string, any> = { per_page: 50 };
      if (filterMentorId !== 'all') params.mentor_id = Number(filterMentorId);
      if (filterBranchId !== 'all') params.branch_id = Number(filterBranchId);
      if (filterStatus !== 'all') params.slot_status = filterStatus;
      if (searchTopic.trim()) params.learning_topic = searchTopic.trim();

      const res = await apiService.learning.availableTimes.list(params);
      setSlots(res?.data ?? []);
    } catch (err) {
      console.error('Failed fetching available time slots', err);
    } finally {
      setIsLoading(false);
    }
  }, [filterMentorId, filterBranchId, filterStatus, searchTopic]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void fetchSlots();
  }, [fetchSlots]);

  const toggleDay = (day: number) => {
    setBulkForm((prev) => ({
      ...prev,
      days_of_week: prev.days_of_week.includes(day)
        ? prev.days_of_week.filter((d) => d !== day)
        : [...prev.days_of_week, day],
    }));
  };

  const handleBulkGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkForm.mentor_id || bulkForm.days_of_week.length === 0) return;

    setIsSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await apiService.learning.availableTimes.bulkGenerate({
        mentor_id: Number(bulkForm.mentor_id),
        branch_id: bulkForm.branch_id ? Number(bulkForm.branch_id) : null,
        physical_room_id: bulkForm.physical_room_id ? Number(bulkForm.physical_room_id) : null,
        learning_topic: bulkForm.learning_topic,
        start_date: bulkForm.start_date,
        end_date: bulkForm.end_date,
        days_of_week: bulkForm.days_of_week,
        start_time: bulkForm.start_time,
        end_time: bulkForm.end_time,
        duration_minutes: Number(bulkForm.duration_minutes),
        break_minutes: Number(bulkForm.break_minutes),
        location: bulkForm.location || null,
      });
      setFeedbackMsg({ type: 'success', text: res?.message || 'Slot jadwal berhasil dibuat.' });
      setIsBulkModalOpen(false);
      await fetchSlots();
    } catch (err: any) {
      setFeedbackMsg({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Gagal menghasilkan slot bulk.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (slot: AvailableSlot) => {
    const nextStatus = slot.slot_status === 'available' ? 'blocked' : 'available';
    try {
      await apiService.learning.availableTimes.update(slot.id, { slot_status: nextStatus });
      setSlots((prev) => prev.map((s) => (s.id === slot.id ? { ...s, slot_status: nextStatus } : s)));
    } catch (err) {
      console.error('Failed updating slot status', err);
    }
  };

  const handleDeleteSlot = async (id: number) => {
    if (!confirm('Hapus slot waktu ketersediaan ini?')) return;
    try {
      await apiService.learning.availableTimes.remove(id);
      setSlots((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      console.error('Failed deleting slot', err);
    }
  };

  const selectedMentor = mentors.find((m) => String(m.id) === bulkForm.mentor_id);
  const mentorBranchId = selectedMentor?.user?.branch_id;
  const filteredRoomsForBulk = rooms.filter((r) => {
    const activeBranch = bulkForm.branch_id ? Number(bulkForm.branch_id) : mentorBranchId;
    return !activeBranch || !r.branch_id || Number(r.branch_id) === Number(activeBranch);
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'available':
        return (
          <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60">
            Available
          </Badge>
        );
      case 'booked':
        return (
          <Badge className="bg-[#E1F3FE] text-[#1F6C9F] border-[#C5E4FA] dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60">
            Booked
          </Badge>
        );
      default:
        return (
          <Badge className="bg-[#FBF3DB] text-[#956400] border-[#F0E1B4] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60">
            Blocked
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Editorial Header */}
      <div className="rounded-xl border border-border bg-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">Schedule Tool</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            Available Time &amp; Bulk Slot Generator
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola ketersediaan jadwal mengajar mentor, pemecahan slot otomatis, dan penjagaan isolasi cabang yang sama.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={fetchSlots} className="min-h-11 sm:min-h-10 rounded-md">
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Segarkan
          </Button>
          <Button onClick={() => setIsBulkModalOpen(true)} className="min-h-11 sm:min-h-10 rounded-md">
            <Plus className="size-4 mr-1.5" />
            Generate Bulk Slots
          </Button>
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`rounded-xl border p-4 text-sm ${
            feedbackMsg.type === 'success'
              ? 'border-[#D5E5D3] bg-[#EDF3EC] text-[#346538] dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-[#F8D0D3] bg-[#FDEBEC] text-[#9F2F2D] dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300'
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Total Slot Aktif</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-foreground">{slots.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Tersedia (Available)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#346538] dark:text-emerald-300">
            {slots.filter((s) => s.slot_status === 'available').length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Terpesan (Booked)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#1F6C9F] dark:text-sky-300">
            {slots.filter((s) => s.slot_status === 'booked').length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Diblokir (Blocked)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#956400] dark:text-amber-300">
            {slots.filter((s) => s.slot_status === 'blocked').length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-border bg-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={searchTopic}
            onChange={(e) => setSearchTopic(e.target.value)}
            placeholder="Cari topik keilmuan..."
            className="pl-9 min-h-11 sm:min-h-10"
          />
        </div>

        <select
          value={filterMentorId}
          onChange={(e) => setFilterMentorId(e.target.value)}
          className="min-h-11 sm:min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
        >
          <option value="all">Semua Mentor</option>
          {mentors.map((m) => (
            <option key={m.id} value={m.id}>
              {m.user?.name || `Mentor #${m.id}`}
            </option>
          ))}
        </select>

        <select
          value={filterBranchId}
          onChange={(e) => setFilterBranchId(e.target.value)}
          className="min-h-11 sm:min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
        >
          <option value="all">Semua Cabang</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="min-h-11 sm:min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
        >
          <option value="all">Semua Status</option>
          <option value="available">Available</option>
          <option value="booked">Booked</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>

      {/* Slot Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Waktu &amp; Durasi</th>
                <th className="px-4 py-3 font-medium">Mentor</th>
                <th className="px-4 py-3 font-medium">Learning Topic</th>
                <th className="px-4 py-3 font-medium">Cabang &amp; Ruangan</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {slots.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {isLoading ? 'Memuat slot ketersediaan...' : 'Belum ada slot tersedia. Klik Generate Bulk Slots untuk membuat jadwal mentor.'}
                  </td>
                </tr>
              ) : (
                slots.map((slot) => (
                  <tr key={slot.id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs">
                      <div className="font-semibold text-foreground">
                        {new Date(slot.start_time).toLocaleDateString('id-ID', {
                          weekday: 'short',
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                      <div className="text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Clock className="size-3" />
                        {new Date(slot.start_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        {' - '}
                        {new Date(slot.end_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        <span className="ml-1">({slot.duration_minutes}m)</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{slot.mentor?.user?.name || `Mentor #${slot.mentor_id}`}</div>
                      <div className="text-xs text-muted-foreground">{slot.mentor?.specialization || 'Pengajar'}</div>
                    </td>
                    <td className="px-4 py-3 text-foreground">{slot.learning_topic || slot.subject || '-'}</td>
                    <td className="px-4 py-3 text-xs">
                      <div className="flex items-center gap-1 text-foreground">
                        <Building2 className="size-3.5 text-muted-foreground" />
                        {slot.branch?.name || 'Online / Pusat'}
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground mt-0.5">
                        <MapPin className="size-3" />
                        {slot.physical_room ? `${slot.physical_room.room_number} - ${slot.physical_room.room_name}` : slot.location || 'Fleksibel'}
                      </div>
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(slot.slot_status)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {slot.slot_status !== 'booked' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleStatus(slot)}
                            className="h-8 text-xs"
                          >
                            {slot.slot_status === 'available' ? (
                              <>
                                <Lock className="size-3 mr-1" /> Blokir
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="size-3 mr-1" /> Buka
                              </>
                            )}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteSlot(slot.id)}
                          className="h-8 text-xs text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="size-3.5" />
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

      {/* Bulk Generator Modal */}
      <Dialog open={isBulkModalOpen} onOpenChange={setIsBulkModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto border border-border bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Bulk Generator Available Time</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleBulkGenerate} className="space-y-4">
            {feedbackMsg?.type === 'error' && (
              <div className="rounded-lg border border-[#F8D0D3] bg-[#FDEBEC] p-3 text-xs text-[#9F2F2D]">
                {feedbackMsg.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Pilih Mentor *</Label>
                <select
                  required
                  value={bulkForm.mentor_id}
                  onChange={(e) => {
                    const m = mentors.find((item) => String(item.id) === e.target.value);
                    setBulkForm((prev) => ({
                      ...prev,
                      mentor_id: e.target.value,
                      branch_id: m?.user?.branch_id ? String(m.user.branch_id) : prev.branch_id,
                      physical_room_id: '',
                    }));
                  }}
                  className="w-full min-h-11 sm:min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="">-- Pilih Mentor --</option>
                  {mentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.user?.name} ({m.specialization})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Topik Keilmuan *</Label>
                <Input
                  required
                  value={bulkForm.learning_topic}
                  onChange={(e) => setBulkForm((p) => ({ ...p, learning_topic: e.target.value }))}
                  placeholder="Contoh: Penalaran Matematika UTBK"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Cabang (Same-Branch Filter)</Label>
                <select
                  value={bulkForm.branch_id}
                  onChange={(e) => setBulkForm((p) => ({ ...p, branch_id: e.target.value, physical_room_id: '' }))}
                  className="w-full min-h-11 sm:min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="">Otomatis Sesuai Cabang Mentor / Online</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Ruangan Fisik (Opsional untuk Offline)</Label>
                <select
                  value={bulkForm.physical_room_id}
                  onChange={(e) => setBulkForm((p) => ({ ...p, physical_room_id: e.target.value }))}
                  className="w-full min-h-11 sm:min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="">Online / Tanpa Ruang Fisik Khusus</option>
                  {filteredRoomsForBulk.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.room_number} - {r.room_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Tanggal Mulai *</Label>
                <Input
                  type="date"
                  required
                  value={bulkForm.start_date}
                  onChange={(e) => setBulkForm((p) => ({ ...p, start_date: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Tanggal Selesai *</Label>
                <Input
                  type="date"
                  required
                  value={bulkForm.end_date}
                  onChange={(e) => setBulkForm((p) => ({ ...p, end_date: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Hari Mengajar *</Label>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day) => {
                  const active = bulkForm.days_of_week.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      className={`px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-card text-foreground border-border hover:bg-muted'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label>Jam Mulai *</Label>
                <Input
                  type="time"
                  required
                  value={bulkForm.start_time}
                  onChange={(e) => setBulkForm((p) => ({ ...p, start_time: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jam Selesai *</Label>
                <Input
                  type="time"
                  required
                  value={bulkForm.end_time}
                  onChange={(e) => setBulkForm((p) => ({ ...p, end_time: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Durasi (mnt) *</Label>
                <Input
                  type="number"
                  min={15}
                  max={360}
                  required
                  value={bulkForm.duration_minutes}
                  onChange={(e) => setBulkForm((p) => ({ ...p, duration_minutes: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jeda (mnt)</Label>
                <Input
                  type="number"
                  min={0}
                  max={120}
                  value={bulkForm.break_minutes}
                  onChange={(e) => setBulkForm((p) => ({ ...p, break_minutes: Number(e.target.value) }))}
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setIsBulkModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                <Sparkles className="size-4 mr-1.5" />
                {isSubmitting ? 'Menghasilkan...' : 'Generate Slots'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
