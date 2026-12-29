'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Megaphone,
  MessageSquarePlus,
  Trash2,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SyntaxCodeEditor } from '@/components/ui/syntax-code-editor';
import { CustomCodeSection } from '@/components/landing/CustomCodeSection';
import { sanitizeSafeUrl } from '@/lib/safe-html';
import { cn } from '@/lib/utils';
import {
  type AnnouncementAccent,
  type AnnouncementBarConfig,
  MAX_POPUPS,
  type PopupConfig,
  createPresetPopup,
} from './templates';

interface AnnouncementPanelProps {
  value: AnnouncementBarConfig;
  onChange: (next: AnnouncementBarConfig) => void;
  renderLinkPicker: (props: {
    title: string;
    value: AnnouncementBarConfig['cta'];
    onChange: (cta: AnnouncementBarConfig['cta']) => void;
    allowEmptyLabel?: boolean;
    compact?: boolean;
  }) => React.ReactNode;
}

const ACCENT_OPTIONS: Array<{ value: AnnouncementAccent; label: string; swatch: string }> = [
  { value: 'chart-4', label: 'Amber (Warm)', swatch: 'bg-chart-4' },
  { value: 'chart-2', label: 'Biru (Info)', swatch: 'bg-chart-2' },
  { value: 'chart-3', label: 'Hijau (Promo)', swatch: 'bg-chart-3' },
  { value: 'chart-5', label: 'Coral / Merah', swatch: 'bg-chart-5' },
  { value: 'primary', label: 'Primary Tema', swatch: 'bg-primary' },
];

const ACCENT_BAR_CLASS: Record<AnnouncementAccent, string> = {
  'chart-2': 'bg-chart-2 text-white dark:text-slate-950',
  'chart-3': 'bg-chart-3 text-white dark:text-slate-950',
  'chart-4': 'bg-chart-4 text-white dark:text-slate-950',
  'chart-5': 'bg-chart-5 text-white dark:text-slate-950',
  primary: 'bg-primary text-primary-foreground',
};

export function AnnouncementBarPanel({ value, onChange, renderLinkPicker }: AnnouncementPanelProps) {
  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* Live Preview Strip */}
      <div className="space-y-2 rounded-2xl border border-chart-4/35 bg-muted/20 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-chart-4">
            <Megaphone className="size-3.5" /> Pratinjau Pita Pengumuman (Tepat di Bawah Header)
          </p>
          <Badge
            variant="outline"
            className={cn(
              'text-[10px] font-semibold',
              value.enabled ? 'border-chart-3/40 bg-chart-3/10 text-chart-3' : 'border-border text-muted-foreground'
            )}
          >
            {value.enabled ? 'Aktif di Publik' : 'Nonaktif'}
          </Badge>
        </div>

        <div
          className={cn(
            'flex items-center justify-between gap-3 rounded-lg px-4 py-2 text-xs font-medium shadow-sm',
            ACCENT_BAR_CLASS[value.accent] || ACCENT_BAR_CLASS['chart-4'],
            !value.enabled && 'opacity-50'
          )}
        >
          <div className="flex flex-1 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
            <span className="inline-flex items-center gap-1.5">
              <Megaphone className="size-3.5 shrink-0" />
              <span>{value.text || 'Tulis teks pengumuman Anda di bawah...'}</span>
            </span>
            {value.cta?.label && (
              <span className="inline-flex items-center gap-1 rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-bold dark:bg-slate-950/20">
                {value.cta.label} <ArrowRight className="size-3" />
              </span>
            )}
          </div>
          {value.dismissible && <X className="size-3.5 shrink-0 opacity-85" />}
        </div>
      </div>

      {/* Controls */}
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-4 py-3 text-xs">
            <div>
              <p className="font-semibold text-foreground">Aktifkan Announcement Bar</p>
              <p className="text-[11px] text-muted-foreground">Tampil tipis tepat di bawah header tetap pada halaman publik.</p>
            </div>
            <input
              type="checkbox"
              checked={value.enabled}
              onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
              className="size-4 accent-amber-600"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-4 py-3 text-xs">
            <div>
              <p className="font-semibold text-foreground">Tampilkan Tombol Tutup (X)</p>
              <p className="text-[11px] text-muted-foreground">Muncul kembali otomatis jika teks/tautan pengumuman diubah.</p>
            </div>
            <input
              type="checkbox"
              checked={value.dismissible}
              onChange={(e) => onChange({ ...value, dismissible: e.target.checked })}
              className="size-4 accent-amber-600"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">Teks Pengumuman</Label>
          <textarea
            rows={2}
            maxLength={220}
            value={value.text}
            onChange={(e) => onChange({ ...value, text: e.target.value })}
            placeholder="Contoh: Pendaftaran batch terbaru telah dibuka — daftar sekarang!"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-chart-4/40"
          />
          <p className="text-right text-[10px] text-muted-foreground">{(value.text || '').length}/220 karakter</p>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">Warna Aksen Pita</Label>
          <div className="flex flex-wrap gap-2">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...value, accent: opt.value })}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                  value.accent === opt.value
                    ? 'border-chart-4 bg-chart-4/10 text-foreground ring-1 ring-chart-4/40'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                <span className={cn('size-3 rounded-full', opt.swatch)} />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {renderLinkPicker({
          title: 'Tombol / Tautan Pengumuman (Opsional)',
          value: value.cta,
          onChange: (cta) => onChange({ ...value, cta }),
          allowEmptyLabel: true,
        })}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Mulai Tayang (Opsional)</Label>
            <Input
              type="datetime-local"
              value={value.starts_at || ''}
              onChange={(e) => onChange({ ...value, starts_at: e.target.value })}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Berakhir Tayang (Opsional)</Label>
            <Input
              type="datetime-local"
              value={value.ends_at || ''}
              onChange={(e) => onChange({ ...value, ends_at: e.target.value })}
              className="h-9 text-xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface PopupsPanelProps {
  popups: PopupConfig[];
  onChange: (next: PopupConfig[]) => void;
  onLimitReached: () => void;
  renderLinkPicker: (props: {
    title: string;
    value: PopupConfig['cta'];
    onChange: (cta: PopupConfig['cta']) => void;
    allowEmptyLabel?: boolean;
    compact?: boolean;
  }) => React.ReactNode;
}

export function PopupsManagerPanel({ popups, onChange, onLimitReached, renderLinkPicker }: PopupsPanelProps) {
  const [expandedId, setExpandedId] = useState<string>(popups[0]?.id || '');
  const [codeTabs, setCodeTabs] = useState<Record<string, 'html' | 'css' | 'js'>>({});

  const addPopup = (mode: 'visual' | 'custom_code') => {
    if (popups.length >= MAX_POPUPS) {
      onLimitReached();
      return;
    }
    const created = createPresetPopup(mode, popups.length + 1);
    onChange([...popups, created]);
    setExpandedId(created.id);
  };

  const updatePopup = (id: string, patch: (p: PopupConfig) => PopupConfig) => {
    onChange(popups.map((p) => (p.id === id ? patch(p) : p)));
  };

  const duplicatePopup = (idx: number) => {
    if (popups.length >= MAX_POPUPS) {
      onLimitReached();
      return;
    }
    const source = popups[idx];
    const clone: PopupConfig = {
      ...JSON.parse(JSON.stringify(source)),
      id: `popup-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${source.name} (Salinan)`,
      enabled: false,
    };
    const next = [...popups];
    next.splice(idx + 1, 0, clone);
    onChange(next);
    setExpandedId(clone.id);
  };

  const deletePopup = (id: string) => {
    onChange(popups.filter((p) => p.id !== id));
    if (expandedId === id) setExpandedId('');
  };

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-chart-4/45 bg-chart-4/5 px-4 py-3">
        <div className="space-y-0.5 text-xs">
          <p className="font-semibold text-foreground">Gadget Pop-up &amp; Modal Promosi ({popups.length}/{MAX_POPUPS})</p>
          <p className="text-[11px] text-muted-foreground">
            Saat beberapa pop-up memenuhi syarat, sistem hanya menampilkan 1 pop-up prioritas tertinggi per kunjungan agar pengunjung tidak terganggu.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => addPopup('visual')}
            className="h-8 border-chart-4/40 bg-background text-xs font-semibold hover:bg-chart-4/10"
          >
            <MessageSquarePlus className="mr-1.5 size-3.5 text-chart-4" />
            Pop-up Visual
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => addPopup('custom_code')}
            className="h-8 bg-chart-2 text-xs font-semibold text-white hover:bg-chart-2/90 dark:text-slate-950"
          >
            <Code2 className="mr-1.5 size-3.5" />
            Pop-up HTML/CSS/JS
          </Button>
        </div>
      </div>

      {popups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-12 text-center">
          <MessageSquarePlus className="mx-auto mb-2 size-8 text-muted-foreground/50" />
          <p className="text-sm font-semibold text-foreground">Belum ada pop-up promosi</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tambahkan pop-up visual atau kode HTML/CSS/JS bersandbox untuk menampilkan promo, info pendaftaran, atau pengumuman penting.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {popups.map((pop, idx) => {
            const isOpen = expandedId === pop.id;
            const activeCodeLang = codeTabs[pop.id] || 'html';
            const safeImg = pop.image_url ? sanitizeSafeUrl(pop.image_url, '') : '';

            return (
              <div
                key={pop.id}
                className={cn(
                  'overflow-hidden rounded-2xl border transition-colors',
                  pop.enabled ? 'border-chart-4/35 bg-card' : 'border-border bg-muted/25 opacity-85'
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? '' : pop.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-chart-4/35 bg-chart-4/10 text-xs font-bold tabular-nums text-chart-4">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-foreground">{pop.name}</span>
                        <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-medium">
                          {pop.style === 'slide_in' ? 'Slide-in' : pop.style === 'floating_bar' ? 'Floating Bar' : 'Modal'}
                        </Badge>
                        {pop.content_mode === 'custom_code' && (
                          <Badge variant="outline" className="border-chart-2/40 bg-chart-2/10 px-1.5 py-0 text-[10px] text-chart-2">
                            HTML/CSS/JS
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className={cn(
                            'px-1.5 py-0 text-[10px] font-semibold',
                            pop.enabled ? 'border-chart-3/40 bg-chart-3/10 text-chart-3' : 'border-border text-muted-foreground'
                          )}
                        >
                          {pop.enabled ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </div>
                      <p className="truncate text-[11px] text-muted-foreground">
                        Pemicu: {pop.trigger === 'delay' ? `Tunda ${pop.trigger_value} dtk` : pop.trigger === 'scroll' ? `Scroll ${pop.trigger_value}%` : 'Exit intent'} ·
                        Target: {pop.target_scope === 'all' ? 'Semua halaman publik' : pop.target_scope === 'home' ? 'Beranda' : `${pop.target_paths.length} path kustom`}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 rounded-lg"
                      onClick={() => duplicatePopup(idx)}
                      title="Duplikat pop-up"
                    >
                      <Copy className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className={cn('size-8 rounded-lg', pop.enabled ? 'border-chart-3/40 text-chart-3' : 'text-muted-foreground')}
                      onClick={() => updatePopup(pop.id, (p) => ({ ...p, enabled: !p.enabled }))}
                      title={pop.enabled ? 'Matikan pop-up' : 'Aktifkan pop-up'}
                    >
                      {pop.enabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 rounded-lg text-destructive hover:bg-destructive/10"
                      onClick={() => deletePopup(pop.id)}
                      title="Hapus pop-up"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-4 p-4 sm:p-5">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">Nama Pop-up (Internal)</Label>
                        <Input
                          value={pop.name}
                          onChange={(e) => updatePopup(pop.id, (p) => ({ ...p, name: e.target.value }))}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">Gaya Tampilan</Label>
                        <Select
                          value={pop.style}
                          onValueChange={(v) => updatePopup(pop.id, (p) => ({ ...p, style: v as PopupConfig['style'] }))}
                        >
                          <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="modal">Modal Tengah</SelectItem>
                            <SelectItem value="slide_in">Slide-in Pojok Kanan Bawah</SelectItem>
                            <SelectItem value="floating_bar">Floating Bar Bawah</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">Mode Konten</Label>
                        <Select
                          value={pop.content_mode}
                          onValueChange={(v) => updatePopup(pop.id, (p) => ({ ...p, content_mode: v as PopupConfig['content_mode'] }))}
                        >
                          <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="visual">Visual (Gambar + Teks + Tombol)</SelectItem>
                            <SelectItem value="custom_code">Custom HTML + CSS + JS (Sandbox)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {pop.content_mode === 'visual' ? (
                      <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-xs">Judul Pop-up</Label>
                            <Input
                              value={pop.title}
                              onChange={(e) => updatePopup(pop.id, (p) => ({ ...p, title: e.target.value }))}
                              className="h-9 text-xs font-semibold"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">URL Gambar Banner (Opsional)</Label>
                            <Input
                              value={pop.image_url}
                              onChange={(e) => updatePopup(pop.id, (p) => ({ ...p, image_url: e.target.value }))}
                              placeholder="https://... atau /images/..."
                              className="h-9 font-mono text-xs"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Deskripsi Singkat</Label>
                          <textarea
                            rows={2}
                            value={pop.description}
                            onChange={(e) => updatePopup(pop.id, (p) => ({ ...p, description: e.target.value }))}
                            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-chart-4/40"
                          />
                        </div>
                        {safeImg && safeImg !== '#' && (
                          <div className="max-w-xs overflow-hidden rounded-lg border border-border">
                            <img src={safeImg} alt={pop.title || 'Preview'} className="h-28 w-full object-cover" />
                          </div>
                        )}
                        {renderLinkPicker({
                          title: 'Tombol Aksi Pop-up (Opsional)',
                          value: pop.cta,
                          onChange: (cta) => updatePopup(pop.id, (p) => ({ ...p, cta })),
                          allowEmptyLabel: true,
                          compact: true,
                        })}
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-xl border border-chart-2/35 bg-chart-2/5 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1 rounded-lg border border-chart-2/30 bg-background p-0.5">
                            {(['html', 'css', 'js'] as const).map((lang) => (
                              <button
                                key={lang}
                                type="button"
                                onClick={() => setCodeTabs((prev) => ({ ...prev, [pop.id]: lang }))}
                                className={cn(
                                  'rounded-md px-3 py-1 font-mono text-[11px] font-bold uppercase',
                                  activeCodeLang === lang ? 'bg-chart-2 text-white dark:text-slate-950' : 'text-muted-foreground'
                                )}
                              >
                                {lang}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Label className="text-[11px] text-muted-foreground">Tinggi Min (px)</Label>
                            <Input
                              type="number"
                              min={80}
                              max={1200}
                              value={pop.min_height}
                              onChange={(e) =>
                                updatePopup(pop.id, (p) => ({
                                  ...p,
                                  min_height: Math.min(1200, Math.max(80, Number(e.target.value || 220))),
                                }))
                              }
                              className="h-8 w-20 bg-background text-xs tabular-nums"
                            />
                          </div>
                        </div>

                        <SyntaxCodeEditor
                          value={String(pop[activeCodeLang] || '')}
                          onChange={(val) => updatePopup(pop.id, (p) => ({ ...p, [activeCodeLang]: val }))}
                          language={activeCodeLang}
                          minHeightClass="min-h-[200px]"
                        />

                        <div className="overflow-hidden rounded-lg border border-border bg-background p-2">
                          <CustomCodeSection
                            id={`admin-popup-preview-${pop.id}`}
                            html={pop.html}
                            css={pop.css}
                            js={pop.js}
                            heightMode="auto"
                            minHeight={Math.min(480, Math.max(80, Number(pop.min_height || 200)))}
                          />
                        </div>
                      </div>
                    )}

                    {/* Trigger, Frequency, Targeting, Schedule */}
                    <div className="grid gap-3 rounded-xl border border-border bg-muted/15 p-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Pemicu Tampil</Label>
                        <Select
                          value={pop.trigger}
                          onValueChange={(v) => updatePopup(pop.id, (p) => ({ ...p, trigger: v as PopupConfig['trigger'] }))}
                        >
                          <SelectTrigger className="h-8 bg-background text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="delay">Tunda Waktu (detik)</SelectItem>
                            <SelectItem value="scroll">Posisi Scroll (%)</SelectItem>
                            <SelectItem value="exit_intent">Exit Intent (Kursor keluar atas)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">
                          {pop.trigger === 'scroll' ? 'Persen Scroll (%)' : 'Tunda (detik)'}
                        </Label>
                        <Input
                          type="number"
                          disabled={pop.trigger === 'exit_intent'}
                          min={0}
                          max={pop.trigger === 'scroll' ? 100 : 120}
                          value={pop.trigger_value}
                          onChange={(e) =>
                            updatePopup(pop.id, (p) => ({
                              ...p,
                              trigger_value: Math.max(0, Number(e.target.value || 0)),
                            }))
                          }
                          className="h-8 bg-background text-xs tabular-nums"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Frekuensi Pengunjung</Label>
                        <Select
                          value={pop.frequency}
                          onValueChange={(v) => updatePopup(pop.id, (p) => ({ ...p, frequency: v as PopupConfig['frequency'] }))}
                        >
                          <SelectTrigger className="h-8 bg-background text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="once_per_session">Sekali per sesi</SelectItem>
                            <SelectItem value="once_per_day">Sekali per hari</SelectItem>
                            <SelectItem value="once_forever">Sekali saja selamanya</SelectItem>
                            <SelectItem value="always">Selalu tampil</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Target Halaman</Label>
                        <Select
                          value={pop.target_scope}
                          onValueChange={(v) => updatePopup(pop.id, (p) => ({ ...p, target_scope: v as PopupConfig['target_scope'] }))}
                        >
                          <SelectTrigger className="h-8 bg-background text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="home">Hanya Beranda (/)</SelectItem>
                            <SelectItem value="all">Semua Halaman Publik</SelectItem>
                            <SelectItem value="custom">Path Kustom</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {pop.target_scope === 'custom' && (
                        <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                          <Label className="text-[11px] font-semibold">Daftar Path (pisahkan koma, dukung wildcard *)</Label>
                          <Input
                            value={(pop.target_paths || []).join(', ')}
                            onChange={(e) =>
                              updatePopup(pop.id, (p) => ({
                                ...p,
                                target_paths: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              }))
                            }
                            placeholder="/, /programs, /exams/*"
                            className="h-8 bg-background font-mono text-xs"
                          />
                        </div>
                      )}

                      <div className="space-y-1 sm:col-span-1 lg:col-span-2">
                        <Label className="text-[11px] font-semibold">Mulai Tayang (Opsional)</Label>
                        <Input
                          type="datetime-local"
                          value={pop.starts_at || ''}
                          onChange={(e) => updatePopup(pop.id, (p) => ({ ...p, starts_at: e.target.value }))}
                          className="h-8 bg-background text-xs"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-1 lg:col-span-2">
                        <Label className="text-[11px] font-semibold">Berakhir Tayang (Opsional)</Label>
                        <Input
                          type="datetime-local"
                          value={pop.ends_at || ''}
                          onChange={(e) => updatePopup(pop.id, (p) => ({ ...p, ends_at: e.target.value }))}
                          className="h-8 bg-background text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
