'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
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
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import type { ScheduleNoteItem, ScheduleNotePayload } from '@/types/workspace';

interface ScheduleNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUncheckedCountChange?: (count: number) => void;
}

function formatSavedTime(iso?: string | null): string {
  if (!iso) return 'Belum pernah disimpan';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(dt);
}

function itemsEqual(a: ScheduleNoteItem[], b: ScheduleNoteItem[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (item, idx) =>
      item.id === b[idx]?.id &&
      item.text === b[idx]?.text &&
      item.checked === b[idx]?.checked
  );
}

export function ChecklistRingIcon({ className = 'size-4' }: { className?: string }) {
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
      <circle cx="12" cy="12" r="9.25" />
      <path d="M8.5 9.25l1.1 1.1 2.2-2.2" />
      <path d="M13.75 9.25h2.25" />
      <path d="M8.5 14.5l1.1 1.1 2.2-2.2" />
      <path d="M13.75 14.5h2.25" />
    </svg>
  );
}

export function ScheduleNoteDialog({
  open,
  onOpenChange,
  onUncheckedCountChange,
}: ScheduleNoteDialogProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savedItems, setSavedItems] = useState<ScheduleNoteItem[]>([]);
  const [draftItems, setDraftItems] = useState<ScheduleNoteItem[]>([]);
  const [newTaskText, setNewTaskText] = useState('');
  const [meta, setMeta] = useState<{
    history_count: number;
    history_index: number;
    max_history: number;
    can_undo: boolean;
    can_redo: boolean;
    updated_at: string | null;
  }>({
    history_count: 1,
    history_index: 0,
    max_history: 10,
    can_undo: false,
    can_redo: false,
    updated_at: null,
  });

  const applyPayload = useCallback(
    (payload: ScheduleNotePayload) => {
      const items = Array.isArray(payload.items) ? payload.items : [];
      setSavedItems(items);
      setDraftItems(items);
      setMeta({
        history_count: payload.history_count ?? 1,
        history_index: payload.history_index ?? 0,
        max_history: payload.max_history ?? 10,
        can_undo: Boolean(payload.can_undo),
        can_redo: Boolean(payload.can_redo),
        updated_at: payload.updated_at || null,
      });
      onUncheckedCountChange?.(items.filter((i) => !i.checked).length);
    },
    [onUncheckedCountChange]
  );

  const loadNote = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.workspace.getScheduleNote();
      if (res.data) {
        applyPayload(res.data as ScheduleNotePayload);
      }
    } catch (err) {
      alertActions.error('Gagal memuat catatan', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [applyPayload]);

  useEffect(() => {
    void loadNote();
  }, [loadNote]);

  useEffect(() => {
    if (open) {
      void loadNote();
      setIsEditing(false);
      setNewTaskText('');
    }
  }, [open, loadNote]);

  const isDirty = useMemo(
    () => !itemsEqual(draftItems, savedItems),
    [draftItems, savedItems]
  );

  const completedCount = useMemo(
    () => draftItems.filter((item) => item.checked).length,
    [draftItems]
  );

  const handleAddItem = () => {
    const trimmed = newTaskText.trim();
    if (!trimmed) return;
    setDraftItems((prev) => [
      ...prev,
      {
        id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text: trimmed,
        checked: false,
      },
    ]);
    setNewTaskText('');
  };

  const handleToggleItem = (id: string) => {
    setDraftItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const handleEditText = (id: string, text: string) => {
    setDraftItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, text } : item))
    );
  };

  const handleDeleteItem = (id: string) => {
    setDraftItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const cleaned = draftItems
        .map((item) => ({ ...item, text: item.text.trim() }))
        .filter((item) => item.text.length > 0);
      const res = await apiClient.workspace.updateScheduleNote({
        action: 'save',
        items: cleaned,
      });
      if (res.data) {
        applyPayload(res.data as ScheduleNotePayload);
        setIsEditing(false);
        alertActions.success(
          'Catatan tersimpan',
          'Daftar to-do jadwal berhasil disimpan ke database.'
        );
      }
    } catch (err) {
      alertActions.error('Gagal menyimpan catatan', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleHistoryAction = async (action: 'undo' | 'redo') => {
    setSaving(true);
    try {
      const res = await apiClient.workspace.updateScheduleNote({ action });
      if (res.data) {
        applyPayload(res.data as ScheduleNotePayload);
      }
    } catch (err) {
      alertActions.error(
        action === 'undo' ? 'Gagal Undo' : 'Gagal Redo',
        getErrorMessage(err)
      );
    } finally {
      setSaving(false);
    }
  };

  const historyBackCount = Math.max(0, meta.history_index);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[86vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border px-5 pb-4 pt-5 text-left">
          <div className="flex items-start gap-3 pr-8">
            <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <ChecklistRingIcon className="size-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold leading-tight">
                Catatan Jadwal (To-Do List)
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-muted-foreground">
                Daftar tugas mandiri Anda terkait jadwal. Tidak terikat tanggal dan tersimpan dengan riwayat Undo/Redo hingga {meta.max_history} kali simpan ke belakang.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Action Toolbar: Edit, Undo, Redo, Save */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/35 px-5 py-2.5">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant={isEditing ? 'default' : 'outline'}
              size="sm"
              disabled={loading || saving}
              onClick={() => setIsEditing((prev) => !prev)}
              className="h-8 gap-1.5 rounded-lg px-3 text-xs"
            >
              {isEditing ? (
                <>
                  <Check className="size-3.5" />
                  Selesai Edit
                </>
              ) : (
                <>
                  <Pencil className="size-3.5" />
                  Edit
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={!meta.can_undo || loading || saving}
              onClick={() => void handleHistoryAction('undo')}
              title="Undo ke versi tersimpan sebelumnya"
              aria-label="Undo catatan"
              className="size-8 rounded-lg"
            >
              <Undo2 className="size-3.5" />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={!meta.can_redo || loading || saving}
              onClick={() => void handleHistoryAction('redo')}
              title="Redo ke versi tersimpan berikutnya"
              aria-label="Redo catatan"
              className="size-8 rounded-lg"
            >
              <Redo2 className="size-3.5" />
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            disabled={!isDirty || loading || saving}
            onClick={() => void handleSave()}
            className="h-8 gap-1.5 rounded-lg px-3 text-xs"
          >
            {saving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Save
          </Button>
        </div>

        {/* Quiet Metadata Line */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/60 px-5 py-2 text-[11px] text-muted-foreground">
          <span className="tabular-nums">
            {completedCount}/{draftItems.length} selesai
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            Riwayat Undo {historyBackCount}/{meta.max_history}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {isDirty ? (
              <span className="font-medium text-amber-600 dark:text-amber-400">
                Ada perubahan belum disimpan
              </span>
            ) : (
              <>Tersimpan {formatSavedTime(meta.updated_at)}</>
            )}
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {isEditing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddItem();
              }}
              className="flex items-center gap-2"
            >
              <Input
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="Tambah item to-do baru…"
                className="h-9 flex-1 text-sm"
                maxLength={500}
              />
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={!newTaskText.trim()}
                className="h-9 shrink-0 gap-1 px-3 text-xs"
              >
                <Plus className="size-3.5" />
                Tambah
              </Button>
            </form>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin text-primary" />
              <p className="text-xs">Memuat catatan jadwal…</p>
            </div>
          ) : draftItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center">
              <ChecklistRingIcon className="mx-auto mb-2 size-8 text-muted-foreground/50" />
              <p className="text-sm font-medium text-foreground">
                Belum ada catatan to-do
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Klik tombol <strong>Edit</strong> untuk mulai menambahkan daftar tugas jadwal Anda.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/70 border-y border-border/70">
              {draftItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 py-2.5 transition-colors"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.checked}
                    aria-label={`Tandai ${item.text}`}
                    onClick={() => handleToggleItem(item.id)}
                    className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      item.checked
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/45 bg-background hover:border-primary'
                    }`}
                  >
                    {item.checked && <Check className="size-3" strokeWidth={2.6} />}
                  </button>

                  {isEditing ? (
                    <Input
                      value={item.text}
                      onChange={(e) => handleEditText(item.id, e.target.value)}
                      className="h-8 flex-1 text-sm"
                      maxLength={500}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleItem(item.id)}
                      className={`flex-1 text-left text-sm leading-snug transition-colors ${
                        item.checked
                          ? 'text-muted-foreground line-through'
                          : 'text-foreground'
                      }`}
                    >
                      {item.text}
                    </button>
                  )}

                  {isEditing && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteItem(item.id)}
                      aria-label={`Hapus ${item.text}`}
                      className="size-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter className="border-t border-border bg-muted/20 px-5 py-3">
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {isDirty
                ? 'Tekan Save agar perubahan tersimpan ke database.'
                : 'Klik Undo / Redo untuk berpindah riwayat simpan.'}
            </span>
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
