'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Trash2,
  Users,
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';

interface AvailableSlot {
  id: number;
  mentor_id: number;
  branch_id?: number | null;
  physical_room_id?: number | null;
  learning_topic?: string | null;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes?: number | null;
  teaching_mode?: string | null;
  max_capacity?: number | null;
  fee_min?: number | null;
  fee_max?: number | null;
  fee_unit?: 'PER_SESSION' | 'PER_HOUR';
  slot_status: 'available' | 'booked' | 'blocked';
  location?: string | null;
  notes?: string | null;
  branch?: { id: number; name: string; code: string } | null;
  physical_room?: { id: number; name: string; code: string; branch_id?: number | null } | null;
}

interface BranchOption {
  id: number;
  name: string;
  code: string;
}

interface RoomOption {
  id: number;
  branch_id?: number | null;
  name: string;
  code: string;
  capacity?: number | null;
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

export function CrossedToolsIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Crossed screwdriver #1 */}
      <path d="M5 19l9.5-9.5" />
      <path d="M14.5 9.5l2.2-5 2.8 2.8-5 2.2z" />
      <path d="M4.2 18.2l1.6 1.6" />
      {/* Crossed screwdriver #2 */}
      <path d="M19 19L9.5 9.5" />
      <path d="M9.5 9.5L4.5 7.3 7.3 4.5l2.2 5z" />
      <path d="M19.8 18.2l-1.6 1.6" />
    </svg>
  );
}

function formatSlotDate(dateStr: string): string {
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

interface TeachingAvailableTimeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TeachingAvailableTimeDialog({
  open,
  onOpenChange,
}: TeachingAvailableTimeDialogProps) {
  const [activeView, setActiveView] = useState<'list' | 'single' | 'bulk'>('list');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const twoWeeksStr = useMemo(
    () => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    []
  );

  const [singleForm, setSingleForm] = useState({
    learning_topic: '',
    date: todayStr,
    start_time: '16:00',
    end_time: '17:30',
    teaching_mode: 'ONLINE',
    branch_id: '',
    physical_room_id: '',
    location: '',
    max_capacity: 1,
    fee_min: '100000',
    fee_max: '150000',
    fee_unit: 'PER_SESSION' as 'PER_SESSION' | 'PER_HOUR',
    notes: '',
  });

  const [bulkForm, setBulkForm] = useState({
    learning_topic: '',
    start_date: todayStr,
    end_date: twoWeeksStr,
    days_of_week: [1, 3, 5] as number[],
    start_time: '09:00',
    end_time: '15:00',
    duration_minutes: 60,
    break_minutes: 15,
    teaching_mode: 'ONLINE',
    branch_id: '',
    physical_room_id: '',
    location: '',
    max_capacity: 1,
    fee_min: '100000',
    fee_max: '150000',
    fee_unit: 'PER_SESSION' as 'PER_SESSION' | 'PER_HOUR',
    notes: '',
  });

  const fetchSlots = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.mentor.availableTimes.list();
      if (res.data) {
        setSlots(Array.isArray(res.data.slots) ? res.data.slots : []);
        setBranches(Array.isArray(res.data.branches) ? res.data.branches : []);
        setRooms(Array.isArray(res.data.rooms) ? res.data.rooms : []);
      }
    } catch (err) {
      alertActions.error('Gagal memuat slot tersedia', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void fetchSlots();
    }
  }, [open, fetchSlots]);

  const toggleBulkDay = (dayVal: number) => {
    setBulkForm((prev) => ({
      ...prev,
      days_of_week: prev.days_of_week.includes(dayVal)
        ? prev.days_of_week.filter((d) => d !== dayVal)
        : [...prev.days_of_week, dayVal],
    }));
  };

  const handleCreateSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.mentor.availableTimes.create({
        mode: 'single',
        ...singleForm,
        branch_id: singleForm.branch_id ? Number(singleForm.branch_id) : null,
        physical_room_id: singleForm.physical_room_id
          ? Number(singleForm.physical_room_id)
          : null,
      });
      alertActions.success('Slot ditambahkan', 'Jadwal slot tersedia berhasil disimpan.');
      setSingleForm((prev) => ({ ...prev, learning_topic: '', location: '', notes: '' }));
      setActiveView('list');
      await fetchSlots();
    } catch (err) {
      alertActions.error('Gagal menambah slot', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bulkForm.days_of_week.length === 0) {
      alertActions.error('Pilih hari mengajar', 'Minimal pilih 1 hari untuk generate slot.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.mentor.availableTimes.create({
        mode: 'bulk',
        ...bulkForm,
        branch_id: bulkForm.branch_id ? Number(bulkForm.branch_id) : null,
        physical_room_id: bulkForm.physical_room_id
          ? Number(bulkForm.physical_room_id)
          : null,
      });
      alertActions.success(
        'Slot berhasil digenerate',
        res?.message || 'Rangkaian slot waktu tersedia berhasil dibuat.'
      );
      setActiveView('list');
      await fetchSlots();
    } catch (err) {
      alertActions.error('Gagal generate slot', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (slot: AvailableSlot) => {
    if (slot.slot_status === 'booked') return;
    const nextStatus = slot.slot_status === 'available' ? 'blocked' : 'available';
    try {
      await apiClient.mentor.availableTimes.update(slot.id, { slot_status: nextStatus });
      setSlots((prev) =>
        prev.map((s) => (s.id === slot.id ? { ...s, slot_status: nextStatus } : s))
      );
    } catch (err) {
      alertActions.error('Gagal memperbarui status slot', getErrorMessage(err));
    }
  };

  const handleDeleteSlot = async (id: number) => {
    try {
      await apiClient.mentor.availableTimes.remove(id);
      setSlots((prev) => prev.filter((s) => s.id !== id));
      alertActions.success('Slot dihapus', 'Slot waktu kosong berhasil dihapus.');
    } catch (err) {
      alertActions.error('Gagal menghapus slot', getErrorMessage(err));
    }
  };

  const availableCount = slots.filter((s) => s.slot_status === 'available').length;
  const bookedCount = slots.filter((s) => s.slot_status === 'booked').length;
  const blockedCount = slots.filter((s) => s.slot_status === 'blocked').length;

  const filterRoomsByBranch = (branchId: string) => {
    if (!branchId) return rooms;
    return rooms.filter((r) => !r.branch_id || Number(r.branch_id) === Number(branchId));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border px-5 pb-4 pt-5 text-left">
          <div className="flex items-start gap-3 pr-8">
            <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <CrossedToolsIcon className="size-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold leading-tight">
                Teaching Available Time
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-muted-foreground">
                Atur slot waktu kosong mengajar Anda agar siswa dan tim akademik dapat melihat jadwal yang tersedia.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Sub-navigation tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/35 px-5 py-2.5">
          <div className="inline-flex h-8 items-center rounded-lg border border-border bg-muted/70 p-0.5">
            {(
              [
                { id: 'list', label: `Daftar Slot (${slots.length})` },
                { id: 'single', label: 'Tambah Satuan' },
                { id: 'bulk', label: 'Generate Berulang' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`h-full whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                  activeView === tab.id
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-2 text-[11px] text-muted-foreground sm:flex">
            <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
              {availableCount} kosong
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-sky-600 dark:text-sky-400 tabular-nums">
              {bookedCount} terpesan
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{blockedCount} diblokir</span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {activeView === 'list' ? (
            loading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
                <Loader2 className="size-5 animate-spin text-primary" />
                <p className="text-xs">Memuat daftar slot tersedia…</p>
              </div>
            ) : slots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-12 text-center">
                <CrossedToolsIcon className="mx-auto mb-2.5 size-8 text-muted-foreground/45" />
                <p className="text-sm font-medium text-foreground">
                  Belum ada slot ketersediaan mengajar
                </p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                  Tambahkan jadwal kosong secara satuan atau buat beberapa slot sekaligus di tab Generate Berulang.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setActiveView('single')}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Plus className="size-3.5" />
                    Tambah Slot
                  </Button>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-border/70 border-y border-border/70">
                {slots.map((slot) => {
                  const statusColor =
                    slot.slot_status === 'available'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : slot.slot_status === 'booked'
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-amber-600 dark:text-amber-400';
                  const statusLabel =
                    slot.slot_status === 'available'
                      ? 'Tersedia'
                      : slot.slot_status === 'booked'
                        ? 'Terpesan'
                        : 'Diblokir';

                  return (
                    <li
                      key={slot.id}
                      className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold text-foreground">
                            {formatSlotDate(slot.date)}
                          </span>
                          <span aria-hidden="true" className="text-muted-foreground">·</span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground tabular-nums">
                            <Clock className="size-3 text-muted-foreground" />
                            {slot.start_time} – {slot.end_time}
                          </span>
                          <span aria-hidden="true" className="text-muted-foreground">·</span>
                          <span className={`text-xs font-semibold ${statusColor}`}>
                            {statusLabel}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground/85">
                            {slot.learning_topic || 'Umum'}
                          </span>
                          {slot.teaching_mode && <span>{slot.teaching_mode}</span>}
                          {slot.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3" />
                              {slot.location}
                            </span>
                          )}
                          {slot.max_capacity && slot.max_capacity > 1 && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users className="size-3" />
                              Maks {slot.max_capacity} siswa
                            </span>
                          )}
                          {slot.fee_min != null && slot.fee_min > 0 && (
                            <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                              Rp{Number(slot.fee_min).toLocaleString('id-ID')}
                              {slot.fee_max && slot.fee_max !== slot.fee_min
                                ? ` – Rp${Number(slot.fee_max).toLocaleString('id-ID')}`
                                : ''}
                              {slot.fee_unit === 'PER_HOUR' ? '/jam' : '/sesi'}
                            </span>
                          )}
                        </div>
                        {slot.notes && (
                          <p className="text-[11px] italic text-muted-foreground">
                            {slot.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {slot.slot_status !== 'booked' && (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void handleToggleStatus(slot)}
                              className="h-8 gap-1 px-2.5 text-xs"
                            >
                              {slot.slot_status === 'available' ? (
                                <>
                                  <Lock className="size-3" />
                                  Blokir
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="size-3" />
                                  Buka
                                </>
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => void handleDeleteSlot(slot.id)}
                              aria-label="Hapus slot"
                              className="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          ) : activeView === 'single' ? (
            <form id="single-slot-form" onSubmit={handleCreateSingle} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="slot-topic">Topik / Mata Pelajaran</Label>
                  <Input
                    id="slot-topic"
                    value={singleForm.learning_topic}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, learning_topic: e.target.value }))
                    }
                    placeholder="Contoh: Penalaran Matematika UTBK"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-date">Tanggal</Label>
                  <Input
                    id="slot-date"
                    type="date"
                    value={singleForm.date}
                    onChange={(e) => setSingleForm((p) => ({ ...p, date: e.target.value }))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-mode">Mode Mengajar</Label>
                  <select
                    id="slot-mode"
                    value={singleForm.teaching_mode}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, teaching_mode: e.target.value }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="ONLINE">Online</option>
                    <option value="OFFLINE">Offline</option>
                    <option value="HYBRID">Hybrid</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-start">Jam Mulai</Label>
                  <Input
                    id="slot-start"
                    type="time"
                    value={singleForm.start_time}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, start_time: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-end">Jam Selesai</Label>
                  <Input
                    id="slot-end"
                    type="time"
                    value={singleForm.end_time}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, end_time: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-branch">Cabang</Label>
                  <select
                    id="slot-branch"
                    value={singleForm.branch_id}
                    onChange={(e) =>
                      setSingleForm((p) => ({
                        ...p,
                        branch_id: e.target.value,
                        physical_room_id: '',
                      }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="">Cabang Default / Online</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-room">Ruangan Fisik (opsional)</Label>
                  <select
                    id="slot-room"
                    value={singleForm.physical_room_id}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, physical_room_id: e.target.value }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="">Online / Tanpa Ruang Khusus</option>
                    {filterRoomsByBranch(singleForm.branch_id).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} — {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-location">Lokasi / Tautan Kelas</Label>
                  <Input
                    id="slot-location"
                    value={singleForm.location}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, location: e.target.value }))
                    }
                    placeholder="Zoom / Google Meet / Ruang"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-cap">Kapasitas Siswa per Slot</Label>
                  <Input
                    id="slot-cap"
                    type="number"
                    min={1}
                    max={100}
                    value={singleForm.max_capacity}
                    onChange={(e) =>
                      setSingleForm((p) => ({
                        ...p,
                        max_capacity: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-fee-min">Honor Minimum (Rp)</Label>
                  <Input
                    id="slot-fee-min"
                    type="number"
                    min={0}
                    step={5000}
                    value={singleForm.fee_min}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, fee_min: e.target.value }))
                    }
                    placeholder="100000"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-fee-max">Honor Maksimum (Rp)</Label>
                  <Input
                    id="slot-fee-max"
                    type="number"
                    min={0}
                    step={5000}
                    value={singleForm.fee_max}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, fee_max: e.target.value }))
                    }
                    placeholder="150000"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="slot-fee-unit">Satuan Honor</Label>
                  <select
                    id="slot-fee-unit"
                    value={singleForm.fee_unit}
                    onChange={(e) =>
                      setSingleForm((p) => ({
                        ...p,
                        fee_unit: e.target.value === 'PER_HOUR' ? 'PER_HOUR' : 'PER_SESSION',
                      }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="PER_SESSION">Per Sesi</option>
                    <option value="PER_HOUR">Per Jam</option>
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="slot-notes">Catatan Persiapan (opsional)</Label>
                  <Textarea
                    id="slot-notes"
                    rows={2}
                    value={singleForm.notes}
                    onChange={(e) =>
                      setSingleForm((p) => ({ ...p, notes: e.target.value }))
                    }
                    placeholder="Mis. harap siswa mengirim soal yang ingin dibahas H-1."
                  />
                </div>
              </div>
            </form>
          ) : (
            <form id="bulk-slot-form" onSubmit={handleCreateBulk} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="bulk-topic">Topik / Mata Pelajaran</Label>
                  <Input
                    id="bulk-topic"
                    value={bulkForm.learning_topic}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, learning_topic: e.target.value }))
                    }
                    placeholder="Contoh: Klinik Penalaran Kuantitatif"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bulk-start-date">Dari Tanggal</Label>
                  <Input
                    id="bulk-start-date"
                    type="date"
                    value={bulkForm.start_date}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, start_date: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bulk-end-date">Sampai Tanggal</Label>
                  <Input
                    id="bulk-end-date"
                    type="date"
                    value={bulkForm.end_date}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, end_date: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Pilih Hari Tersedia</Label>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS.map((day) => {
                    const active = bulkForm.days_of_week.includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => toggleBulkDay(day.value)}
                        className={`h-9 min-w-[44px] rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-foreground hover:bg-muted'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-start-time">Jam Mulai</Label>
                  <Input
                    id="bulk-start-time"
                    type="time"
                    value={bulkForm.start_time}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, start_time: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-end-time">Jam Selesai</Label>
                  <Input
                    id="bulk-end-time"
                    type="time"
                    value={bulkForm.end_time}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, end_time: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-duration">Durasi (mnt)</Label>
                  <Input
                    id="bulk-duration"
                    type="number"
                    min={15}
                    max={360}
                    value={bulkForm.duration_minutes}
                    onChange={(e) =>
                      setBulkForm((p) => ({
                        ...p,
                        duration_minutes: Number(e.target.value) || 60,
                      }))
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-break">Jeda (mnt)</Label>
                  <Input
                    id="bulk-break"
                    type="number"
                    min={0}
                    max={120}
                    value={bulkForm.break_minutes}
                    onChange={(e) =>
                      setBulkForm((p) => ({
                        ...p,
                        break_minutes: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-mode">Mode Mengajar</Label>
                  <select
                    id="bulk-mode"
                    value={bulkForm.teaching_mode}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, teaching_mode: e.target.value }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="ONLINE">Online</option>
                    <option value="OFFLINE">Offline</option>
                    <option value="HYBRID">Hybrid</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-cap">Kapasitas Siswa per Slot</Label>
                  <Input
                    id="bulk-cap"
                    type="number"
                    min={1}
                    max={100}
                    value={bulkForm.max_capacity}
                    onChange={(e) =>
                      setBulkForm((p) => ({
                        ...p,
                        max_capacity: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-fee-min">Honor Minimum (Rp)</Label>
                  <Input
                    id="bulk-fee-min"
                    type="number"
                    min={0}
                    step={5000}
                    value={bulkForm.fee_min}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, fee_min: e.target.value }))
                    }
                    placeholder="100000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-fee-max">Honor Maksimum (Rp)</Label>
                  <Input
                    id="bulk-fee-max"
                    type="number"
                    min={0}
                    step={5000}
                    value={bulkForm.fee_max}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, fee_max: e.target.value }))
                    }
                    placeholder="150000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-fee-unit">Satuan Honor</Label>
                  <select
                    id="bulk-fee-unit"
                    value={bulkForm.fee_unit}
                    onChange={(e) =>
                      setBulkForm((p) => ({
                        ...p,
                        fee_unit: e.target.value === 'PER_HOUR' ? 'PER_HOUR' : 'PER_SESSION',
                      }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="PER_SESSION">Per Sesi</option>
                    <option value="PER_HOUR">Per Jam</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-branch">Cabang</Label>
                  <select
                    id="bulk-branch"
                    value={bulkForm.branch_id}
                    onChange={(e) =>
                      setBulkForm((p) => ({
                        ...p,
                        branch_id: e.target.value,
                        physical_room_id: '',
                      }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="">Cabang Default / Online</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-location">Lokasi / Tautan</Label>
                  <Input
                    id="bulk-location"
                    value={bulkForm.location}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, location: e.target.value }))
                    }
                    placeholder="Zoom / Ruang A-101"
                  />
                </div>
              </div>
            </form>
          )}
        </div>

        <DialogFooter className="border-t border-border bg-muted/20 px-5 py-3">
          <div className="flex w-full items-center justify-between gap-2">
            {activeView === 'list' ? (
              <span className="text-[11px] text-muted-foreground">
                Slot berstatus Terpesan terkunci otomatis agar tidak bentrok dengan siswa.
              </span>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveView('list')}
                className="h-8 px-3 text-xs"
              >
                Kembali ke Daftar
              </Button>
            )}

            <div className="flex items-center gap-2">
              {activeView === 'single' && (
                <Button
                  type="submit"
                  form="single-slot-form"
                  size="sm"
                  disabled={submitting}
                  className="h-8 gap-1.5 px-4 text-xs"
                >
                  {submitting && <Loader2 className="size-3.5 animate-spin" />}
                  Simpan Slot
                </Button>
              )}
              {activeView === 'bulk' && (
                <Button
                  type="submit"
                  form="bulk-slot-form"
                  size="sm"
                  disabled={submitting}
                  className="h-8 gap-1.5 px-4 text-xs"
                >
                  {submitting && <Loader2 className="size-3.5 animate-spin" />}
                  Generate Slots
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="h-8 px-3 text-xs"
              >
                Tutup
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
