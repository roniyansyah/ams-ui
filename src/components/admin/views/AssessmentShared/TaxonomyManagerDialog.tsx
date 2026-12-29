'use client';

import React, { useState } from 'react';
import { Check, Edit2, Loader2, Plus, Trash2, X } from 'lucide-react';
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
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import type { TaxonomyItem } from './types';

interface TaxonomyManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  itemLabel: string;
  usageLabel: string;
  accent: 'chart-2' | 'chart-3';
  items: TaxonomyItem[];
  getUsageCount: (item: TaxonomyItem) => number;
  onCreate: (name: string) => Promise<void>;
  onUpdate: (id: number, name: string) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function TaxonomyManagerDialog({
  open,
  onOpenChange,
  title,
  description,
  itemLabel,
  usageLabel,
  accent,
  items,
  getUsageCount,
  onCreate,
  onUpdate,
  onDelete,
}: TaxonomyManagerDialogProps) {
  const [newName, setNewName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const accentBg = accent === 'chart-2' ? 'bg-chart-2 text-white hover:bg-chart-2/90' : 'bg-chart-3 text-white hover:bg-chart-3/90';
  const accentText = accent === 'chart-2' ? 'text-chart-2' : 'text-chart-3';

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setErrorMsg('');
    setIsAdding(true);
    try {
      await onCreate(trimmed);
      setNewName('');
      alertActions.success(`${itemLabel} "${trimmed}" ditambahkan.`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, `Gagal menambahkan ${itemLabel}.`));
    } finally {
      setIsAdding(false);
    }
  };

  const handleSaveEdit = async (id: number) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    setErrorMsg('');
    setBusyId(id);
    try {
      await onUpdate(id, trimmed);
      setEditingId(null);
      setEditingName('');
      alertActions.success(`${itemLabel} diperbarui.`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, `Gagal memperbarui ${itemLabel}.`));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: TaxonomyItem) => {
    const used = getUsageCount(item);
    if (used > 0) return;
    setErrorMsg('');
    setBusyId(item.id);
    try {
      await onDelete(item.id);
      alertActions.success(`${itemLabel} "${item.name}" dihapus.`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, `Gagal menghapus ${itemLabel}.`));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-foreground">{title}</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAdd} className="flex items-center gap-2 pt-1">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={`Tambah ${itemLabel} baru...`}
            className="h-9 flex-1 text-sm"
            maxLength={80}
          />
          <Button
            type="submit"
            size="sm"
            disabled={!newName.trim() || isAdding}
            className={cn('h-9 shrink-0 gap-1.5 whitespace-nowrap px-4', accentBg)}
          >
            {isAdding ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            Tambah
          </Button>
        </form>

        {errorMsg && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {errorMsg}
          </p>
        )}

        <div className="max-h-[320px] divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
          {items.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              Belum ada {itemLabel}. Tambahkan yang pertama melalui formulir di atas.
            </div>
          ) : (
            items.map((item) => {
              const used = getUsageCount(item);
              const isEditing = editingId === item.id;
              const isBusy = busyId === item.id;

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/40"
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-2">
                      <Input
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveEdit(item.id);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                        autoFocus
                        className="h-8 flex-1 text-sm"
                        maxLength={80}
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={!editingName.trim() || isBusy}
                        onClick={() => void handleSaveEdit(item.id)}
                        className={cn('size-8', accentText)}
                        title="Simpan"
                      >
                        {isBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-4" />}
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                        className="size-8 text-muted-foreground"
                        title="Batal"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          {used} {usageLabel}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditingName(item.name);
                            setErrorMsg('');
                          }}
                          className="size-8 text-muted-foreground hover:text-foreground"
                          title={`Ubah ${itemLabel}`}
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={used > 0 || isBusy}
                          onClick={() => void handleDelete(item)}
                          className={cn(
                            'size-8',
                            used > 0
                              ? 'cursor-not-allowed text-muted-foreground/40'
                              : 'text-destructive hover:bg-destructive/10 hover:text-destructive'
                          )}
                          title={
                            used > 0
                              ? `Tidak bisa dihapus: sedang digunakan oleh ${used} ${usageLabel}`
                              : `Hapus ${itemLabel}`
                          }
                        >
                          {isBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
