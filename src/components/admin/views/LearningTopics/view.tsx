'use client';

import React, { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Edit3, FolderTree, Plus, Search, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import type { LearningTopicItem } from '../Mentors/utils';

export default function LearningTopicsView() {
  const [topics, setTopics] = useState<LearningTopicItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<LearningTopicItem | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [group, setGroup] = useState('SNBT / UTBK');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.learning.topics.list({ include_inactive: true });
      setTopics(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      alertActions.error('Learning Topic gagal dimuat', getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter((t) =>
      `${t.name} ${t.code} ${t.group || ''} ${t.description || ''}`.toLowerCase().includes(q)
    );
  }, [search, topics]);

  const openForm = (topic?: LearningTopicItem) => {
    setSelected(topic ?? null);
    setName(topic?.name ?? '');
    setCode(topic?.code ?? '');
    setGroup(topic?.group ?? 'SNBT / UTBK');
    setDescription(topic?.description ?? '');
    setSortOrder(String(topic?.sort_order ?? topics.length + 1));
    setIsActive(topic?.is_active !== false);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      if (selected) {
        await apiClient.learning.topics.update(selected.id, {
          name: name.trim(),
          group: group.trim() || 'Umum',
          description: description.trim() || null,
          sort_order: Number(sortOrder) || 0,
          is_active: isActive,
        });
      } else {
        await apiClient.learning.topics.create({
          name: name.trim(),
          code: code.trim() || undefined,
          group: group.trim() || 'Umum',
          description: description.trim() || null,
          sort_order: Number(sortOrder) || 0,
          is_active: isActive,
        });
      }
      setDialogOpen(false);
      await load();
      alertActions.success(
        'Learning Topic tersimpan',
        `${name.trim()} tersedia sebagai pilihan topik untuk Mentor & materi.`
      );
    } catch (error) {
      alertActions.error('Gagal menyimpan topik', getErrorMessage(error));
      setLoading(false);
    }
  };

  const handleDeactivate = async (topic: LearningTopicItem) => {
    try {
      await apiClient.learning.topics.remove(topic.id);
      await load();
      alertActions.success('Topik dinonaktifkan', `${topic.name} disembunyikan dari pilihan aktif.`);
    } catch (error) {
      alertActions.error('Gagal menonaktifkan topik', getErrorMessage(error));
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Materials · Master Topik
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Learning Topic
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Daftar topik pembelajaran terpusat yang digunakan sebagai pilihan checkbox pada profil Mentor.
          </p>
        </div>
        <Button className="min-h-10 w-full bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto" onClick={() => openForm()}>
          <Plus className="mr-2 size-4" />
          Tambah Topik
        </Button>
      </header>

      <Card className="border-border bg-card">
        <CardHeader className="gap-3 border-b border-border sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base text-foreground">Daftar Learning Topic</CardTitle>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, grup, atau kode..."
              className="h-10 bg-background pl-9 text-sm"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading && topics.length === 0 ? (
            <div className="space-y-3 p-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="grid min-h-48 place-items-center p-6 text-center">
              <div>
                <FolderTree className="mx-auto mb-2 size-8 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">Belum ada Learning Topic</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tambahkan topik baru agar dapat dipilih pada data Mentor.
                </p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {filtered.map((topic) => (
                <article
                  key={topic.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-foreground">{topic.name}</h2>
                      {topic.group && (
                        <Badge variant="outline" className="border-chart-2/35 bg-chart-2/10 text-[11px] text-chart-2">
                          {topic.group}
                        </Badge>
                      )}
                      <Badge
                        variant="outline"
                        className={
                          topic.is_active !== false
                            ? 'border-chart-3/40 bg-chart-3/10 text-[11px] text-chart-3'
                            : 'border-destructive/35 bg-destructive/10 text-[11px] text-destructive'
                        }
                      >
                        {topic.is_active !== false ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {topic.description || 'Tanpa deskripsi'} · <span className="font-mono">{topic.code}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" className="h-9" onClick={() => openForm(topic)}>
                      <Edit3 className="mr-1.5 size-3.5" />
                      Edit
                    </Button>
                    {topic.is_active !== false && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-destructive hover:bg-destructive/10"
                        onClick={() => void handleDeactivate(topic)}
                        aria-label={`Nonaktifkan ${topic.name}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => !loading && setDialogOpen(open)}>
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {selected ? `Edit ${selected.name}` : 'Tambah Learning Topic'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Topik aktif akan tampil sebagai pilihan checkbox pada form dan profil Mentor.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lt-name">Nama Topik</Label>
              <Input
                id="lt-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Penalaran Matematika"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lt-group">Kelompok / Rumpun</Label>
                <Input
                  id="lt-group"
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                  placeholder="Contoh: SNBT / UTBK"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lt-order">Urutan</Label>
                <Input
                  id="lt-order"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </div>
            </div>
            {!selected && (
              <div className="space-y-1.5">
                <Label htmlFor="lt-code">Kode (Opsional)</Label>
                <Input
                  id="lt-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toLowerCase())}
                  placeholder="otomatis dari nama jika dikosongkan"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="lt-desc">Deskripsi</Label>
              <textarea
                id="lt-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                placeholder="Deskripsi singkat ruang lingkup topik..."
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="size-4 accent-primary"
              />
              Topik Aktif
            </label>
            <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={loading} className="bg-primary text-primary-foreground hover:bg-primary/90">
                {loading ? 'Menyimpan...' : 'Simpan Topik'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
