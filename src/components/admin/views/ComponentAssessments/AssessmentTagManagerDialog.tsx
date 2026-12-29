'use client';

import { useState } from 'react';
import { Edit2, Loader2, Plus, Tag, Trash2, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiService } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';

export interface AssessmentTagItem {
  id: number;
  name: string;
  slug?: string;
  color_token?: string;
  usage_count?: number;
}

const COLOR_OPTIONS = [
  { value: 'chart-2', label: 'Teal' },
  { value: 'chart-3', label: 'Indigo' },
  { value: 'chart-4', label: 'Amber' },
  { value: 'chart-5', label: 'Rose' },
];

export function tagBadgeClass(token?: string): string {
  switch (token) {
    case 'chart-2':
      return 'border-chart-2/30 bg-chart-2/10 text-chart-2';
    case 'chart-4':
      return 'border-chart-4/30 bg-chart-4/10 text-chart-4';
    case 'chart-5':
      return 'border-chart-5/30 bg-chart-5/10 text-chart-5';
    default:
      return 'border-chart-3/30 bg-chart-3/10 text-chart-3';
  }
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tags: AssessmentTagItem[];
  onChanged: () => void;
}

export function AssessmentTagManagerDialog({ open, onOpenChange, tags, onChanged }: Props) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('chart-3');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('chart-3');
  const [busyId, setBusyId] = useState<number | 'new' | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusyId('new');
    try {
      await apiService.assessment.createTag({ name: newName.trim(), color_token: newColor });
      setNewName('');
      alertActions.success('Tag Ditambahkan', 'Assessment tag baru siap dipakai di Blueprint.');
      onChanged();
    } catch (err) {
      alertActions.error('Gagal Menambah Tag', getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (id: number) => {
    if (!editName.trim()) return;
    setBusyId(id);
    try {
      await apiService.assessment.updateTag(id, { name: editName.trim(), color_token: editColor });
      setEditingId(null);
      alertActions.success('Tag Diperbarui', 'Perubahan tag berhasil disimpan.');
      onChanged();
    } catch (err) {
      alertActions.error('Gagal Mengubah Tag', getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (tag: AssessmentTagItem) => {
    setBusyId(tag.id);
    try {
      await apiService.assessment.deleteTag(tag.id);
      alertActions.success('Tag Dihapus', `Tag "${tag.name}" dihapus.`);
      onChanged();
    } catch (err) {
      alertActions.error('Tidak Dapat Dihapus', getErrorMessage(err, 'Tag sedang dipakai paket Assessment.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-xl border border-border bg-card">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <Tag className="size-4 text-chart-3" /> Kelola Assessment Tag
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Taksonomi khusus paket ujian di Component Tools (terpisah dari Tag Soal dan Topik Wacana).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
          <Input
            placeholder="Nama tag baru (mis. Tryout Nasional)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-9 flex-1 min-w-44 text-xs"
          />
          <select
            aria-label="Warna tag"
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground"
          >
            {COLOR_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          <Button type="submit" size="sm" disabled={busyId === 'new' || !newName.trim()} className="h-9 gap-1 bg-chart-3 text-white hover:bg-chart-3/90">
            {busyId === 'new' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            Tambah
          </Button>
        </form>

        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {tags.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Belum ada Assessment Tag.</p>
          ) : (
            tags.map((tag) => {
              const isEditing = editingId === tag.id;
              return (
                <div key={tag.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-2">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-8 flex-1 text-xs"
                      />
                      <select
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value)}
                        className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
                      >
                        {COLOR_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                      <Button type="button" size="sm" variant="ghost" onClick={() => handleSaveEdit(tag.id)} disabled={busyId === tag.id} className="h-8 w-8 p-0 text-chart-2">
                        <Check className="size-3.5" />
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)} className="h-8 w-8 p-0">
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge variant="outline" className={`text-[11px] font-medium ${tagBadgeClass(tag.color_token)}`}>
                          {tag.name}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {tag.usage_count ?? 0} paket
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingId(tag.id);
                            setEditName(tag.name);
                            setEditColor(tag.color_token || 'chart-3');
                          }}
                          className="h-7 w-7 p-0"
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busyId === tag.id || (tag.usage_count ?? 0) > 0}
                          title={(tag.usage_count ?? 0) > 0 ? 'Tag sedang dipakai paket Assessment' : 'Hapus tag'}
                          onClick={() => handleDelete(tag)}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive disabled:opacity-30"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
