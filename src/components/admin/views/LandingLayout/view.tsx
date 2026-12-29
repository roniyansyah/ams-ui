'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Link2,
  Loader2,
  Mail,
  MapPin,
  PanelBottom,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/loaders';
import { SyntaxCodeEditor } from '@/components/ui/syntax-code-editor';
import { CustomCodeSection } from '@/components/landing/CustomCodeSection';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { sanitizeSafeUrl } from '@/lib/safe-html';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import {
  type AnnouncementBarConfig,
  type BrandingConfig,
  CUSTOM_CODE_TEMPLATES,
  type ColumnSpan,
  DEFAULT_ANNOUNCEMENT_BAR,
  DEFAULT_BRANDING,
  DEFAULT_FOOTER,
  type FooterConfig,
  type LinkConfig,
  MAX_SECTIONS,
  type PopupConfig,
  SECTION_DESCRIPTIONS,
  type SectionConfig,
  type SectionType,
  createPresetSection,
} from './templates';
import { AnnouncementBarPanel, PopupsManagerPanel } from './GadgetPanels';

type AvailablePage = {
  id: number;
  title: string;
  slug: string;
  status: string;
  excerpt?: string;
  show_in_footer?: boolean;
  public_url: string;
};

type ReservedRoute = { label: string; url: string };

interface LinkSourcePickerProps {
  title: string;
  value: LinkConfig;
  pages: AvailablePage[];
  routes: ReservedRoute[];
  onChange: (next: LinkConfig) => void;
  allowEmptyLabel?: boolean;
  compact?: boolean;
}

function LinkSourcePicker({
  title,
  value,
  pages,
  routes,
  onChange,
  allowEmptyLabel,
  compact,
}: LinkSourcePickerProps) {
  const safeVal: LinkConfig = value || { label: '', source_type: 'route', page_id: null, url: '/' };

  const handleSourceTypeChange = (nextType: 'content_page' | 'route' | 'external') => {
    if (nextType === 'content_page') {
      const firstPage = pages.find((p) => p.status === 'published') || pages[0];
      onChange({
        label: safeVal.label || firstPage?.title || 'Selengkapnya',
        source_type: 'content_page',
        page_id: firstPage ? firstPage.id : null,
        url: firstPage ? `/${firstPage.slug}` : '/',
      });
    } else if (nextType === 'route') {
      const firstRoute = routes[0]?.url || '/programs';
      onChange({
        label: safeVal.label,
        source_type: 'route',
        page_id: null,
        url: safeVal.url?.startsWith('/') ? safeVal.url : firstRoute,
      });
    } else {
      onChange({
        label: safeVal.label,
        source_type: 'external',
        page_id: null,
        url: /^https?:\/\//i.test(safeVal.url || '') ? safeVal.url : 'https://',
      });
    }
  };

  return (
    <div className={cn('space-y-2 rounded-xl border border-chart-4/25 bg-chart-4/5', compact ? 'p-2.5' : 'p-3')}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-foreground">
            <Link2 className="size-3.5 text-chart-4" />
            {title}
          </span>
          <Badge variant="outline" className="border-chart-4/35 bg-background text-[10px] font-medium">
            {safeVal.source_type === 'content_page'
              ? 'Content Page'
              : safeVal.source_type === 'external'
                ? 'Eksternal'
                : 'Rute Aplikasi'}
          </Badge>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Label</Label>
          <Input
            value={safeVal.label || ''}
            onChange={(e) => onChange({ ...safeVal, label: e.target.value })}
            placeholder={allowEmptyLabel ? 'Kosongkan jika tanpa link' : 'Contoh: Mulai Belajar'}
            className="h-8 bg-background text-xs"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Sumber</Label>
          <Select value={safeVal.source_type} onValueChange={(v) => handleSourceTypeChange(v as any)}>
            <SelectTrigger className="h-8 bg-background text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="content_page">Content Page</SelectItem>
              <SelectItem value="route">Rute Sistem</SelectItem>
              <SelectItem value="external">URL Eksternal</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Tujuan URL</Label>
          {safeVal.source_type === 'content_page' ? (
            <Select
              value={safeVal.page_id ? String(safeVal.page_id) : ''}
              onValueChange={(pid) => {
                const picked = pages.find((p) => String(p.id) === pid);
                if (picked) {
                  onChange({
                    ...safeVal,
                    source_type: 'content_page',
                    page_id: picked.id,
                    url: `/${picked.slug}`,
                    page_title: picked.title,
                    page_status: picked.status,
                  });
                }
              }}
            >
              <SelectTrigger className="h-8 bg-background text-xs">
                <SelectValue placeholder="Pilih halaman..." />
              </SelectTrigger>
              <SelectContent>
                {pages.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.title} ({p.status === 'published' ? `/${p.slug}` : 'Draft'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : safeVal.source_type === 'route' ? (
            <Select
              value={safeVal.url || '/programs'}
              onValueChange={(url) => onChange({ ...safeVal, source_type: 'route', page_id: null, url })}
            >
              <SelectTrigger className="h-8 bg-background text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {routes.map((r) => (
                  <SelectItem key={r.url} value={r.url}>
                    {r.label} ({r.url})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={safeVal.url || ''}
              onChange={(e) => onChange({ ...safeVal, source_type: 'external', page_id: null, url: e.target.value })}
              placeholder="https://contoh.com"
              className="h-8 bg-background font-mono text-xs"
            />
          )}
        </div>
      </div>

      {safeVal.source_type === 'content_page' && safeVal.page_id && (() => {
        const linked = pages.find((p) => Number(p.id) === Number(safeVal.page_id));
        if (linked && linked.status !== 'published') {
          return (
            <p className="text-[11px] font-medium text-chart-4">
              Catatan: Halaman &ldquo;{linked.title}&rdquo; masih Draft sehingga belum tampil di publik.
            </p>
          );
        }
        return null;
      })()}
    </div>
  );
}

const PRESET_SECTION_OPTIONS: Array<{ type: SectionType; label: string; desc: string }> = [
  { type: 'hero', label: 'Hero Section', desc: 'Badge, judul utama, subjudul, dan tombol aksi.' },
  { type: 'features', label: 'Keunggulan Utama', desc: '3 kartu sorotan fitur dengan tautan opsional.' },
  { type: 'featured_programs', label: 'Program Unggulan', desc: 'Katalog program terbaru secara otomatis.' },
  { type: 'exam_cta', label: 'Banner CTA Ujian', desc: 'Banner ajakan mengikuti ujian/sertifikasi.' },
  { type: 'benefits', label: 'Kenapa Memilih Kami', desc: 'Daftar poin manfaat & 4 kartu statistik.' },
  { type: 'content_showcase', label: 'Blok Content Page', desc: 'Kartu artikel dari menu Content Page.' },
];

export default function LandingLayoutView() {
  const [sections, setSections] = useState<SectionConfig[]>([]);
  const [branding, setBranding] = useState<BrandingConfig>(DEFAULT_BRANDING);
  const [announcementBar, setAnnouncementBar] = useState<AnnouncementBarConfig>(DEFAULT_ANNOUNCEMENT_BAR);
  const [popups, setPopups] = useState<PopupConfig[]>([]);
  const [footer, setFooter] = useState<FooterConfig>(DEFAULT_FOOTER);
  const [footerCodeTab, setFooterCodeTab] = useState<'html' | 'css' | 'js'>('html');
  const [availablePages, setAvailablePages] = useState<AvailablePage[]>([]);
  const [reservedRoutes, setReservedRoutes] = useState<ReservedRoute[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [updatedBy, setUpdatedBy] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'sections' | 'announcement' | 'popups' | 'branding' | 'footer' | 'preview'>('sections');
  const [expandedId, setExpandedId] = useState<string>('hero');
  const [codeTabs, setCodeTabs] = useState<Record<string, 'html' | 'css' | 'js'>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [newBenefitText, setNewBenefitText] = useState('');
  const floatingRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (floatingRef.current && !floatingRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    if (searchOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [searchOpen]);

  const applyServerLayout = useCallback((layoutObj: any) => {
    setSections(Array.isArray(layoutObj?.sections) ? layoutObj.sections : []);
    if (layoutObj?.branding) {
      setBranding({ ...DEFAULT_BRANDING, ...layoutObj.branding });
    }
    if (layoutObj?.announcement_bar) {
      setAnnouncementBar({
        ...DEFAULT_ANNOUNCEMENT_BAR,
        ...layoutObj.announcement_bar,
        cta: layoutObj.announcement_bar.cta || DEFAULT_ANNOUNCEMENT_BAR.cta,
      });
    }
    setPopups(Array.isArray(layoutObj?.popups) ? layoutObj.popups : []);
    if (layoutObj?.footer) {
      setFooter({
        ...DEFAULT_FOOTER,
        ...layoutObj.footer,
        custom_code: {
          ...DEFAULT_FOOTER.custom_code,
          ...(layoutObj.footer.custom_code || {}),
        },
        social_links: { ...DEFAULT_FOOTER.social_links, ...(layoutObj.footer.social_links || {}) },
        columns: Array.isArray(layoutObj.footer.columns) ? layoutObj.footer.columns : [],
        bottom_links: Array.isArray(layoutObj.footer.bottom_links) ? layoutObj.footer.bottom_links : [],
      });
    }
    setUpdatedAt(layoutObj?.updated_at || null);
    setUpdatedBy(layoutObj?.updated_by || null);
  }, []);

  const fetchLayout = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.cms.landingLayout.get();
      const payload = res?.data;
      applyServerLayout(payload?.layout);
      setAvailablePages(Array.isArray(payload?.available_pages) ? payload.available_pages : []);
      setReservedRoutes(Array.isArray(payload?.reserved_routes) ? payload.reserved_routes : []);
      setIsDirty(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat pengaturan Layout Page.'));
    } finally {
      setIsLoading(false);
    }
  }, [applyServerLayout]);

  useEffect(() => {
    void fetchLayout();
  }, [fetchLayout]);

  const updateSection = (id: string, updater: (sec: SectionConfig) => SectionConfig) => {
    setSections((prev) => prev.map((sec) => (sec.id === id ? updater(sec) : sec)));
    setIsDirty(true);
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    setSections((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, moved);
      return copy.map((sec, idx) => ({ ...sec, order: idx + 1 }));
    });
    setIsDirty(true);
  };

  const handleAddSection = (nextSec: SectionConfig) => {
    if (sections.length >= MAX_SECTIONS) {
      alertActions.error('Batas seksi tercapai', `Maksimal ${MAX_SECTIONS} seksi per halaman beranda.`);
      return;
    }
    setSections((prev) => [...prev, { ...nextSec, order: prev.length + 1 }]);
    setExpandedId(nextSec.id);
    setActiveTab('sections');
    setAddModalOpen(false);
    setIsDirty(true);
  };

  const handleDuplicateSection = (index: number) => {
    if (sections.length >= MAX_SECTIONS) {
      alertActions.error('Batas seksi tercapai', `Maksimal ${MAX_SECTIONS} seksi per halaman beranda.`);
      return;
    }
    const target = sections[index];
    const clone: SectionConfig = {
      ...JSON.parse(JSON.stringify(target)),
      id: `${target.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${target.name} (Salinan)`,
    };
    setSections((prev) => {
      const copy = [...prev];
      copy.splice(index + 1, 0, clone);
      return copy.map((s, idx) => ({ ...s, order: idx + 1 }));
    });
    setExpandedId(clone.id);
    setIsDirty(true);
  };

  const handleDeleteSection = (id: string) => {
    if (sections.length <= 1) {
      alertActions.error('Tidak dapat menghapus', 'Minimal harus ada 1 seksi pada beranda.');
      return;
    }
    setSections((prev) => prev.filter((s) => s.id !== id).map((s, idx) => ({ ...s, order: idx + 1 })));
    if (expandedId === id) setExpandedId('');
    setIsDirty(true);
  };

  const handleSaveLayout = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const res = await apiClient.cms.landingLayout.update({
        sections,
        branding,
        announcement_bar: announcementBar,
        popups,
        footer,
      });
      applyServerLayout(res?.data);
      setIsDirty(false);
      alertActions.success('Layout beranda disimpan', 'Seksi, pengumuman, pop-up, identitas, dan footer langsung diterapkan ke situs.');
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal menyimpan layout beranda.');
      setError(msg);
      alertActions.error('Gagal menyimpan layout', msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetLayout = async () => {
    setIsResetting(true);
    try {
      const res = await apiClient.cms.landingLayout.reset();
      applyServerLayout(res?.data);
      setIsDirty(false);
      setResetDialogOpen(false);
      alertActions.success('Layout direset', 'Susunan beranda, identitas, dan footer dikembalikan ke default.');
    } catch (err) {
      alertActions.error('Gagal reset layout', getErrorMessage(err));
    } finally {
      setIsResetting(false);
    }
  };

  const activeSectionsCount = useMemo(() => sections.filter((s) => s.enabled).length, [sections]);

  const linkedContentPageCount = useMemo(() => {
    let total = 0;
    for (const sec of sections) {
      const d = sec.data || {};
      if (sec.type === 'hero') {
        if (d.primary_cta?.source_type === 'content_page') total++;
        if (d.secondary_cta?.source_type === 'content_page') total++;
        if (d.secondary_cta_auth?.source_type === 'content_page') total++;
      } else if (sec.type === 'features' && Array.isArray(d.items)) {
        d.items.forEach((it: any) => {
          if (it.link?.source_type === 'content_page') total++;
        });
      } else if (sec.type === 'featured_programs' || sec.type === 'exam_cta') {
        if (d.cta?.source_type === 'content_page') total++;
      } else if (sec.type === 'content_showcase' && Array.isArray(d.page_ids)) {
        total += d.page_ids.length;
      }
    }
    if (announcementBar.cta?.source_type === 'content_page') total++;
    popups.forEach((pop) => {
      if (pop.cta?.source_type === 'content_page') total++;
    });
    if (footer.cta_primary?.source_type === 'content_page') total++;
    if (footer.cta_secondary?.source_type === 'content_page') total++;
    footer.columns.forEach((col) => {
      col.links.forEach((lnk) => {
        if (lnk.source_type === 'content_page') total++;
      });
    });
    footer.bottom_links.forEach((lnk) => {
      if (lnk.source_type === 'content_page') total++;
    });
    return total;
  }, [sections, announcementBar, popups, footer]);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (SECTION_DESCRIPTIONS[s.type] || '').toLowerCase().includes(q)
    );
  }, [sections, searchQuery]);

  const formattedUpdated = updatedAt
    ? new Date(updatedAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '-';

  const safeLogoPreview = sanitizeSafeUrl(branding.logo_url, '/logo/arkanin-logo.png');
  const safeFaviconPreview = sanitizeSafeUrl(branding.favicon_url, '/favicon.ico');

  const tabItems: Array<{ id: typeof activeTab; label: string }> = [
    { id: 'sections', label: `Seksi (${sections.length})` },
    { id: 'announcement', label: announcementBar.enabled ? 'Pengumuman ●' : 'Pengumuman' },
    { id: 'popups', label: `Pop-up (${popups.length})` },
    { id: 'branding', label: 'Identitas & Ikon' },
    { id: 'footer', label: 'Footer' },
    { id: 'preview', label: 'Simulasi' },
  ];

  return (
    <div className="space-y-5 pb-20">
      {/* Clean Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Layout Page (Beranda, Gadget &amp; Footer)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Atur grid adaptif 1/2/3 kolom, seksi kustom HTML/CSS/JS, pita pengumuman, pop-up promosi, dan footer. Identitas ikon di header atas tetap terkunci.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setResetDialogOpen(true)}
            disabled={isLoading || isSaving}
            className="h-9 text-xs"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset Default
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 border-chart-4/40 text-xs text-chart-4 hover:bg-chart-4/10"
            asChild
          >
            <a href="/" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1.5 size-3.5" />
              Lihat Beranda
            </a>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSaving || isLoading}
            onClick={() => void handleSaveLayout()}
            className="h-9 bg-chart-4 text-xs font-semibold text-white hover:bg-chart-4/90 dark:text-slate-950"
          >
            {isSaving ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Save className="mr-1.5 size-3.5" />}
            Simpan Layout
            {isDirty && <span className="ml-1.5 inline-block size-2 rounded-full bg-white dark:bg-slate-950" />}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Main Card Container (chart-4 Warm Amber/Ochre Palette) */}
      <Card className="overflow-hidden border-chart-4/35 bg-card shadow-sm">
        {/* Solid chart-4 Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-chart-4/30 bg-chart-4 px-4 py-3 text-white dark:text-slate-950 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/15 dark:bg-slate-950/15">
              <LayoutTemplate className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold uppercase tracking-wider sm:text-[13px]">
                {activeTab === 'sections'
                  ? 'Penyusun Seksi Beranda (Grid 1/2/3 Kolom)'
                  : activeTab === 'announcement'
                    ? 'Pita Pengumuman Atas (Announcement Bar)'
                    : activeTab === 'popups'
                      ? 'Gadget Pop-up & Modal Promosi'
                      : activeTab === 'branding'
                        ? 'Identitas Tab Browser & Footer'
                        : activeTab === 'footer'
                          ? 'Pengaturan Footer Situs'
                          : 'Simulasi Tampilan Lengkap'}
              </p>
              <p className="truncate text-[11px] opacity-85">
                {activeSectionsCount}/{sections.length} seksi aktif · {popups.filter((p) => p.enabled).length} pop-up aktif · {linkedContentPageCount} tautan Content Page
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/20 p-0.5 dark:bg-slate-950/15">
            {tabItems.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-amber-200'
                    : 'text-white/90 hover:bg-white/10 dark:text-slate-950/80'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="flex min-h-64 items-center justify-center p-8">
            <Spinner className="mr-2 size-5 text-chart-4" />
            <span className="text-sm text-muted-foreground">Memuat konfigurasi beranda...</span>
          </div>
        ) : activeTab === 'sections' ? (
          <div className="space-y-3 p-4 sm:p-5">
            {/* Quick Add Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-chart-4/45 bg-chart-4/5 px-4 py-2.5">
              <p className="text-xs text-muted-foreground">
                Tambah seksi baru (maks. {MAX_SECTIONS} blok): blok kustom <strong>HTML + CSS + JS</strong> atau seksi bawaan.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => setAddModalOpen(true)}
                className="h-8 bg-chart-4 text-xs font-semibold text-white hover:bg-chart-4/90 dark:text-slate-950"
              >
                <Plus className="mr-1.5 size-3.5" />
                Tambah Seksi
              </Button>
            </div>

            {filteredSections.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
                Tidak ada seksi yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              filteredSections.map((sec) => {
                const realIdx = sections.findIndex((s) => s.id === sec.id);
                const isExpanded = expandedId === sec.id;
                const d = sec.data || {};
                const activeCodeTab = codeTabs[sec.id] || 'html';

                return (
                  <div
                    key={sec.id}
                    className={cn(
                      'overflow-hidden rounded-2xl border transition-colors',
                      sec.enabled ? 'border-chart-4/35 bg-card' : 'border-border bg-muted/30 opacity-75'
                    )}
                  >
                    {/* Section Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? '' : sec.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-chart-4/35 bg-chart-4/10 text-xs font-bold tabular-nums text-chart-4">
                          {realIdx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-bold text-foreground">{sec.name}</span>
                            {sec.type === 'custom_code' && (
                              <Badge variant="outline" className="border-chart-2/45 bg-chart-2/10 px-1.5 py-0 text-[10px] font-semibold text-chart-2">
                                <Code2 className="mr-1 size-3" /> HTML/CSS/JS
                              </Badge>
                            )}
                            <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-medium text-muted-foreground">
                              {sec.column_span === 'half' ? '1/2 Lebar' : sec.column_span === 'third' ? '1/3 Lebar' : 'Penuh'}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={cn(
                                'px-1.5 py-0 text-[10px] font-semibold',
                                sec.enabled
                                  ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                                  : 'border-border bg-background text-muted-foreground'
                              )}
                            >
                              {sec.enabled ? 'Tampil' : 'Disembunyikan'}
                            </Badge>
                          </div>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {SECTION_DESCRIPTIONS[sec.type]}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg"
                          disabled={realIdx <= 0}
                          onClick={() => moveSection(realIdx, -1)}
                          title="Geser ke atas"
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg"
                          disabled={realIdx >= sections.length - 1}
                          onClick={() => moveSection(realIdx, 1)}
                          title="Geser ke bawah"
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg"
                          onClick={() => handleDuplicateSection(realIdx)}
                          title="Duplikat seksi"
                        >
                          <Copy className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className={cn(
                            'size-8 rounded-lg',
                            sec.enabled ? 'border-chart-3/40 text-chart-3 hover:bg-chart-3/10' : 'text-muted-foreground'
                          )}
                          onClick={() => updateSection(sec.id, (s) => ({ ...s, enabled: !s.enabled }))}
                          title={sec.enabled ? 'Sembunyikan seksi' : 'Tampilkan seksi'}
                        >
                          {sec.enabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg text-destructive hover:border-destructive/50 hover:bg-destructive/10"
                          onClick={() => handleDeleteSection(sec.id)}
                          title="Hapus seksi"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-lg"
                          onClick={() => setExpandedId(isExpanded ? '' : sec.id)}
                          aria-label={isExpanded ? 'Tutup editor seksi' : 'Buka editor seksi'}
                        >
                          {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                        </Button>
                      </div>
                    </div>

                    {/* Section Form Body */}
                    {isExpanded && (
                      <div className="space-y-4 p-4 sm:p-5">
                        {/* Editable section label & adaptive column span */}
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="space-y-1 sm:col-span-2">
                            <Label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              Nama Seksi (Internal Admin)
                            </Label>
                            <Input
                              value={sec.name}
                              onChange={(e) => updateSection(sec.id, (s) => ({ ...s, name: e.target.value }))}
                              className="h-8 text-xs font-medium"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              Lebar Kolom (Grid Adaptif)
                            </Label>
                            <Select
                              value={sec.column_span === 'half' || sec.column_span === 'third' ? sec.column_span : 'full'}
                              onValueChange={(v) =>
                                updateSection(sec.id, (s) => ({ ...s, column_span: v as ColumnSpan }))
                              }
                            >
                              <SelectTrigger className="h-8 bg-background text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="full">Penuh (1 Kolom)</SelectItem>
                                <SelectItem value="half">1/2 Lebar (2 Kolom)</SelectItem>
                                <SelectItem value="third">1/3 Lebar (3 Kolom)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {sec.type === 'custom_code' && (
                          <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-chart-2/30 bg-chart-2/5 px-3.5 py-2.5 text-xs">
                              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-chart-2/30 bg-background p-0.5">
                                {(['html', 'css', 'js'] as const).map((lang) => (
                                  <button
                                    key={lang}
                                    type="button"
                                    onClick={() => setCodeTabs((prev) => ({ ...prev, [sec.id]: lang }))}
                                    className={cn(
                                      'rounded-md px-3 py-1 font-mono text-[11px] font-bold uppercase transition-colors',
                                      activeCodeTab === lang
                                        ? 'bg-chart-2 text-white shadow-sm dark:text-slate-950'
                                        : 'text-muted-foreground hover:text-foreground'
                                    )}
                                  >
                                    {lang}
                                  </button>
                                ))}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <Select
                                  value={d.height_mode === 'fixed' ? 'fixed' : 'auto'}
                                  onValueChange={(v) =>
                                    updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, height_mode: v } }))
                                  }
                                >
                                  <SelectTrigger className="h-8 w-36 bg-background text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="auto">Tinggi Otomatis</SelectItem>
                                    <SelectItem value="fixed">Tinggi Tetap</SelectItem>
                                  </SelectContent>
                                </Select>
                                <div className="flex items-center gap-1.5">
                                  <Label className="text-[11px] text-muted-foreground">Min (px)</Label>
                                  <Input
                                    type="number"
                                    min={80}
                                    max={2000}
                                    value={Number(d.min_height || 220)}
                                    onChange={(e) =>
                                      updateSection(sec.id, (s) => ({
                                        ...s,
                                        data: { ...s.data, min_height: Math.min(2000, Math.max(80, Number(e.target.value || 220))) },
                                      }))
                                    }
                                    className="h-8 w-20 bg-background text-xs tabular-nums"
                                  />
                                </div>
                              </div>
                            </div>

                            <SyntaxCodeEditor
                              value={String(d[activeCodeTab] || '')}
                              onChange={(val) =>
                                updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, [activeCodeTab]: val } }))
                              }
                              language={activeCodeTab}
                              minHeightClass="min-h-[260px]"
                              placeholder={
                                activeCodeTab === 'html'
                                  ? '<section class="box">Halo Arkanin</section>'
                                  : activeCodeTab === 'css'
                                    ? '.box { padding: 24px; color: var(--fg); }'
                                    : '// Script interaktif (berjalan aman dalam sandbox)'
                              }
                            />

                            <p className="text-[11px] text-muted-foreground">
                              Seksi dijalankan di dalam bingkai sandbox terisolasi sehingga aman untuk halaman utama.
                              Variabel warna tema tersedia: <code className="rounded bg-muted px-1">--bg</code>,{' '}
                              <code className="rounded bg-muted px-1">--fg</code>,{' '}
                              <code className="rounded bg-muted px-1">--muted</code>,{' '}
                              <code className="rounded bg-muted px-1">--border</code>,{' '}
                              <code className="rounded bg-muted px-1">--accent</code>,{' '}
                              <code className="rounded bg-muted px-1">--accent-blue</code>,{' '}
                              <code className="rounded bg-muted px-1">--accent-green</code>.
                            </p>

                            <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-chart-4">
                                <span>Pratinjau Langsung (Sandbox)</span>
                                <span className="font-mono font-normal lowercase text-muted-foreground">
                                  {d.height_mode === 'fixed' ? `fixed ${d.min_height || 220}px` : 'auto-height'}
                                </span>
                              </div>
                              <div className="overflow-hidden rounded-lg border border-border bg-background p-2">
                                <CustomCodeSection
                                  id={`preview-${sec.id}`}
                                  html={d.html}
                                  css={d.css}
                                  js={d.js}
                                  heightMode={d.height_mode === 'fixed' ? 'fixed' : 'auto'}
                                  minHeight={Number(d.min_height || 180)}
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {sec.type === 'hero' && (
                          <>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="space-y-1">
                                <Label className="text-xs">Teks Badge Atas</Label>
                                <Input
                                  value={d.badge_text || ''}
                                  onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, badge_text: e.target.value } }))}
                                  className="h-9 text-xs"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Kata Sorotan (Warna Aksen)</Label>
                                <Input
                                  value={d.highlight_word || ''}
                                  onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, highlight_word: e.target.value } }))}
                                  className="h-9 text-xs"
                                />
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Judul Utama (Headline)</Label>
                              <Input
                                value={d.headline || ''}
                                onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, headline: e.target.value } }))}
                                className="h-9 text-sm font-semibold"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Subjudul</Label>
                              <textarea
                                rows={2}
                                value={d.subheadline || ''}
                                onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, subheadline: e.target.value } }))}
                                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-chart-4/40"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Teks Bukti Sosial (Social Proof)</Label>
                              <Input
                                value={d.social_proof_text || ''}
                                onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, social_proof_text: e.target.value } }))}
                                className="h-9 text-xs"
                              />
                            </div>
                            <LinkSourcePicker
                              title="Tombol Utama (Primary CTA)"
                              value={d.primary_cta}
                              pages={availablePages}
                              routes={reservedRoutes}
                              onChange={(primary_cta) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, primary_cta } }))}
                            />
                            <LinkSourcePicker
                              title="Tombol Sekunder (Tamu / Belum Login)"
                              value={d.secondary_cta}
                              pages={availablePages}
                              routes={reservedRoutes}
                              onChange={(secondary_cta) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, secondary_cta } }))}
                            />
                            <LinkSourcePicker
                              title="Tombol Sekunder (Sudah Login)"
                              value={d.secondary_cta_auth}
                              pages={availablePages}
                              routes={reservedRoutes}
                              onChange={(secondary_cta_auth) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, secondary_cta_auth } }))}
                            />
                          </>
                        )}

                        {sec.type === 'features' && (
                          <div className="space-y-3">
                            {(Array.isArray(d.items) ? d.items : []).map((feat: any, idx: number) => (
                              <div key={feat.id || idx} className="space-y-3 rounded-xl border border-border bg-muted/20 p-3.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-foreground">Kartu Keunggulan #{idx + 1}</span>
                                  <Select
                                    value={feat.icon || 'BookOpen'}
                                    onValueChange={(icon) =>
                                      updateSection(sec.id, (s) => {
                                        const items = [...s.data.items];
                                        items[idx] = { ...items[idx], icon };
                                        return { ...s, data: { ...s.data, items } };
                                      })
                                    }
                                  >
                                    <SelectTrigger className="h-7 w-32 bg-background text-[11px]">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="BookOpen">Buku</SelectItem>
                                      <SelectItem value="Users">Mentor / Tim</SelectItem>
                                      <SelectItem value="Trophy">Piala / Sertifikat</SelectItem>
                                      <SelectItem value="Sparkles">Sorotan</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="grid gap-2.5 sm:grid-cols-2">
                                  <div className="space-y-1">
                                    <Label className="text-[11px]">Judul Kartu</Label>
                                    <Input
                                      value={feat.title || ''}
                                      onChange={(e) =>
                                        updateSection(sec.id, (s) => {
                                          const items = [...s.data.items];
                                          items[idx] = { ...items[idx], title: e.target.value };
                                          return { ...s, data: { ...s.data, items } };
                                        })
                                      }
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[11px]">Deskripsi</Label>
                                    <Input
                                      value={feat.desc || ''}
                                      onChange={(e) =>
                                        updateSection(sec.id, (s) => {
                                          const items = [...s.data.items];
                                          items[idx] = { ...items[idx], desc: e.target.value };
                                          return { ...s, data: { ...s.data, items } };
                                        })
                                      }
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                </div>
                                <LinkSourcePicker
                                  title={`Tautan Kartu #${idx + 1} (Opsional)`}
                                  value={feat.link}
                                  pages={availablePages}
                                  routes={reservedRoutes}
                                  allowEmptyLabel
                                  onChange={(link) =>
                                    updateSection(sec.id, (s) => {
                                      const items = [...s.data.items];
                                      items[idx] = { ...items[idx], link };
                                      return { ...s, data: { ...s.data, items } };
                                    })
                                  }
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        {sec.type === 'featured_programs' && (
                          <>
                            <div className="grid gap-3 sm:grid-cols-3">
                              <div className="space-y-1 sm:col-span-2">
                                <Label className="text-xs">Judul Seksi</Label>
                                <Input
                                  value={d.title || ''}
                                  onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, title: e.target.value } }))}
                                  className="h-9 text-xs"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Jumlah Program</Label>
                                <Select
                                  value={String(d.limit || 4)}
                                  onValueChange={(v) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, limit: Number(v) } }))}
                                >
                                  <SelectTrigger className="h-9 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="2">2 Program</SelectItem>
                                    <SelectItem value="4">4 Program</SelectItem>
                                    <SelectItem value="6">6 Program</SelectItem>
                                    <SelectItem value="8">8 Program</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Subjudul Seksi</Label>
                              <Input
                                value={d.subtitle || ''}
                                onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, subtitle: e.target.value } }))}
                                className="h-9 text-xs"
                              />
                            </div>
                            <LinkSourcePicker
                              title="Tombol Lihat Semua"
                              value={d.cta}
                              pages={availablePages}
                              routes={reservedRoutes}
                              onChange={(cta) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, cta } }))}
                            />
                          </>
                        )}

                        {sec.type === 'exam_cta' && (
                          <>
                            <div className="space-y-1">
                              <Label className="text-xs">Judul Banner</Label>
                              <Input
                                value={d.title || ''}
                                onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, title: e.target.value } }))}
                                className="h-9 text-xs font-semibold"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Deskripsi Banner</Label>
                              <textarea
                                rows={2}
                                value={d.description || ''}
                                onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, description: e.target.value } }))}
                                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-chart-4/40"
                              />
                            </div>
                            <LinkSourcePicker
                              title="Tombol Aksi Banner"
                              value={d.cta}
                              pages={availablePages}
                              routes={reservedRoutes}
                              onChange={(cta) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, cta } }))}
                            />
                          </>
                        )}

                        {sec.type === 'benefits' && (
                          <>
                            <div className="space-y-1">
                              <Label className="text-xs">Judul Seksi</Label>
                              <Input
                                value={d.title || ''}
                                onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, title: e.target.value } }))}
                                className="h-9 text-xs font-semibold"
                              />
                            </div>

                            <div className="space-y-2">
                              <Label className="text-xs">Daftar Poin Keunggulan</Label>
                              <div className="space-y-1.5">
                                {(Array.isArray(d.items) ? d.items : []).map((text: string, idx: number) => (
                                  <div key={idx} className="flex items-center gap-2">
                                    <CheckCircle2 className="size-4 shrink-0 text-chart-3" />
                                    <Input
                                      value={text}
                                      onChange={(e) =>
                                        updateSection(sec.id, (s) => {
                                          const items = [...s.data.items];
                                          items[idx] = e.target.value;
                                          return { ...s, data: { ...s.data, items } };
                                        })
                                      }
                                      className="h-8 text-xs"
                                    />
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="size-8 shrink-0 text-destructive hover:bg-destructive/10"
                                      onClick={() =>
                                        updateSection(sec.id, (s) => ({
                                          ...s,
                                          data: { ...s.data, items: s.data.items.filter((_: any, i: number) => i !== idx) },
                                        }))
                                      }
                                    >
                                      <Trash2 className="size-3.5" />
                                    </Button>
                                  </div>
                                ))}
                              </div>
                              <div className="flex gap-2">
                                <Input
                                  value={newBenefitText}
                                  onChange={(e) => setNewBenefitText(e.target.value)}
                                  placeholder="Tambah poin keunggulan baru..."
                                  className="h-8 text-xs"
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 shrink-0 text-xs"
                                  onClick={() => {
                                    const txt = newBenefitText.trim();
                                    if (!txt) return;
                                    updateSection(sec.id, (s) => ({
                                      ...s,
                                      data: { ...s.data, items: [...(s.data.items || []), txt] },
                                    }));
                                    setNewBenefitText('');
                                  }}
                                >
                                  <Plus className="mr-1 size-3.5" /> Tambah
                                </Button>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <Label className="text-xs">4 Kartu Angka Statistik</Label>
                              <div className="grid gap-2.5 sm:grid-cols-2">
                                {(Array.isArray(d.stats) ? d.stats : []).map((st: any, idx: number) => (
                                  <div key={st.id || idx} className="flex gap-2 rounded-lg border border-border bg-muted/20 p-2.5">
                                    <Input
                                      value={st.value || ''}
                                      onChange={(e) =>
                                        updateSection(sec.id, (s) => {
                                          const stats = [...s.data.stats];
                                          stats[idx] = { ...stats[idx], value: e.target.value };
                                          return { ...s, data: { ...s.data, stats } };
                                        })
                                      }
                                      placeholder="50+"
                                      className="h-8 w-24 text-xs font-bold"
                                    />
                                    <Input
                                      value={st.label || ''}
                                      onChange={(e) =>
                                        updateSection(sec.id, (s) => {
                                          const stats = [...s.data.stats];
                                          stats[idx] = { ...stats[idx], label: e.target.value };
                                          return { ...s, data: { ...s.data, stats } };
                                        })
                                      }
                                      placeholder="Label statistik"
                                      className="h-8 flex-1 text-xs"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          </>
                        )}

                        {sec.type === 'content_showcase' && (
                          <>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="space-y-1">
                                <Label className="text-xs">Judul Daftar Post / Blok Informasi</Label>
                                <Input
                                  value={d.title || ''}
                                  onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, title: e.target.value } }))}
                                  className="h-9 text-xs font-semibold"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Subjudul</Label>
                                <Input
                                  value={d.subtitle || ''}
                                  onChange={(e) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, subtitle: e.target.value } }))}
                                  className="h-9 text-xs"
                                />
                              </div>
                            </div>

                            <div className="grid gap-3 rounded-xl border border-chart-3/30 bg-chart-3/5 p-3 sm:grid-cols-3">
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold">Sumber Post</Label>
                                <Select
                                  value={d.source_mode === 'latest' ? 'latest' : 'manual'}
                                  onValueChange={(v) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, source_mode: v } }))}
                                >
                                  <SelectTrigger className="h-8 bg-background text-xs"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="latest">Otomatis Terbaru</SelectItem>
                                    <SelectItem value="manual">Pilih Manual</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold">Gaya Tampilan</Label>
                                <Select
                                  value={d.display_style === 'list' ? 'list' : 'cards'}
                                  onValueChange={(v) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, display_style: v } }))}
                                >
                                  <SelectTrigger className="h-8 bg-background text-xs"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="cards">Grid Kartu (Blogger Cards)</SelectItem>
                                    <SelectItem value="list">Daftar Artikel (Blogger List)</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold">Jumlah Maksimal</Label>
                                <Select
                                  value={String(d.limit || 6)}
                                  onValueChange={(v) => updateSection(sec.id, (s) => ({ ...s, data: { ...s.data, limit: Number(v) } }))}
                                >
                                  <SelectTrigger className="h-8 bg-background text-xs"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="3">3 Post</SelectItem>
                                    <SelectItem value="4">4 Post</SelectItem>
                                    <SelectItem value="6">6 Post</SelectItem>
                                    <SelectItem value="9">9 Post</SelectItem>
                                    <SelectItem value="12">12 Post</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            {d.source_mode === 'latest' ? (
                              <p className="rounded-lg border border-chart-3/30 bg-background px-3.5 py-2.5 text-xs text-muted-foreground">
                                Otomatis menampilkan <strong>{d.limit || 6}</strong> halaman Content Page berstatus <strong>Published</strong> terbaru (berdasarkan tanggal pembaruan). Halaman Draft tidak akan pernah tampil di publik.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                <Label className="text-xs">Pilih Content Page yang Ditampilkan di Beranda</Label>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  {availablePages.map((pg) => {
                                    const selectedIds: number[] = Array.isArray(d.page_ids) ? d.page_ids.map(Number) : [];
                                    const checked = selectedIds.includes(Number(pg.id));
                                    return (
                                      <label
                                        key={pg.id}
                                        className={cn(
                                          'flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors',
                                          checked
                                            ? 'border-chart-3/50 bg-chart-3/10'
                                            : 'border-border bg-background hover:bg-muted/40'
                                        )}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() =>
                                            updateSection(sec.id, (s) => {
                                              const current: number[] = Array.isArray(s.data.page_ids)
                                                ? s.data.page_ids.map(Number)
                                                : [];
                                              const nextIds = checked
                                                ? current.filter((x) => x !== Number(pg.id))
                                                : [...current, Number(pg.id)];
                                              return { ...s, data: { ...s.data, page_ids: nextIds } };
                                            })
                                          }
                                          className="mt-0.5 size-4 accent-emerald-700"
                                        />
                                        <div className="min-w-0 flex-1">
                                          <p className="truncate font-semibold text-foreground">{pg.title}</p>
                                          <p className="truncate font-mono text-[11px] text-chart-3">/{pg.slug}</p>
                                          {pg.status !== 'published' && (
                                            <Badge variant="outline" className="mt-1 border-chart-4/40 bg-chart-4/10 text-[10px] text-chart-4">
                                              Draft (Belum tampil di publik)
                                            </Badge>
                                          )}
                                        </div>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : activeTab === 'announcement' ? (
          <AnnouncementBarPanel
            value={announcementBar}
            onChange={(next) => {
              setAnnouncementBar(next);
              setIsDirty(true);
            }}
            renderLinkPicker={({ title, value, onChange, allowEmptyLabel, compact }) => (
              <LinkSourcePicker
                title={title}
                value={value}
                pages={availablePages}
                routes={reservedRoutes}
                onChange={onChange}
                allowEmptyLabel={allowEmptyLabel}
                compact={compact}
              />
            )}
          />
        ) : activeTab === 'popups' ? (
          <PopupsManagerPanel
            popups={popups}
            onChange={(next) => {
              setPopups(next);
              setIsDirty(true);
            }}
            onLimitReached={() =>
              alertActions.error('Batas pop-up tercapai', 'Maksimal 10 pop-up promosi dapat disimpan.')
            }
            renderLinkPicker={({ title, value, onChange, allowEmptyLabel, compact }) => (
              <LinkSourcePicker
                title={title}
                value={value}
                pages={availablePages}
                routes={reservedRoutes}
                onChange={onChange}
                allowEmptyLabel={allowEmptyLabel}
                compact={compact}
              />
            )}
          />
        ) : activeTab === 'branding' ? (
          /* Branding & Icon Editor (note: header TopBar remains hardcoded) */
          <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-5">
            <div className="rounded-xl border border-chart-4/35 bg-chart-4/10 px-4 py-3 text-xs text-foreground lg:col-span-5">
              <strong>Catatan Penting:</strong> Identitas logo dan nama <strong>Arkanin</strong> pada bilah header atas tetap dikunci (hardcode) agar konsisten di seluruh aplikasi. Pengaturan di tab ini hanya mengubah judul tab browser, favicon, dan identitas di Footer.
            </div>
            <div className="space-y-4 lg:col-span-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Nama Situs / Brand</Label>
                  <Input
                    value={branding.site_name}
                    onChange={(e) => {
                      setBranding((b) => ({ ...b, site_name: e.target.value }));
                      setIsDirty(true);
                    }}
                    placeholder="Arkanin"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Tagline Situs</Label>
                  <Input
                    value={branding.tagline}
                    onChange={(e) => {
                      setBranding((b) => ({ ...b, tagline: e.target.value }));
                      setIsDirty(true);
                    }}
                    placeholder="Platform Belajar Masa Depan"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">URL Logo Utama</Label>
                <Input
                  value={branding.logo_url}
                  onChange={(e) => {
                    setBranding((b) => ({ ...b, logo_url: e.target.value }));
                    setIsDirty(true);
                  }}
                  placeholder="/logo/arkanin-logo.png atau https://..."
                  className="h-9 font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Gunakan path lokal (contoh: <code>/logo/arkanin-logo.png</code>) atau URL gambar publik <code>https://</code>.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">URL Favicon (Ikon Tab Browser)</Label>
                <Input
                  value={branding.favicon_url}
                  onChange={(e) => {
                    setBranding((b) => ({ ...b, favicon_url: e.target.value }));
                    setIsDirty(true);
                  }}
                  placeholder="/favicon.ico atau https://..."
                  className="h-9 font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Disarankan berformat <code>.ico</code>, <code>.png</code>, atau <code>.svg</code> ukuran persegi (32×32 atau 64×64).
                </p>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs">
                <div>
                  <p className="font-semibold text-foreground">Tampilkan Kotak Latar di Belakang Logo</p>
                  <p className="text-[11px] text-muted-foreground">Memberi bingkai lembut di belakang ikon logo pada footer.</p>
                </div>
                <input
                  type="checkbox"
                  checked={branding.show_icon_bg}
                  onChange={(e) => {
                    setBranding((b) => ({ ...b, show_icon_bg: e.target.checked }));
                    setIsDirty(true);
                  }}
                  className="size-4 accent-amber-600"
                />
              </label>
            </div>

            <div className="space-y-4 lg:col-span-2">
              {/* Mock Browser Tab Preview */}
              <div className="rounded-2xl border border-chart-4/35 bg-muted/30 p-4">
                <p className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-chart-4">
                  <Globe className="size-3.5" /> Pratinjau Tab Browser
                </p>
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                  <div className="flex items-center gap-2 border-b border-border bg-muted/60 px-3 py-2">
                    <div className="flex gap-1">
                      <span className="size-2.5 rounded-full bg-rose-400/70" />
                      <span className="size-2.5 rounded-full bg-amber-400/70" />
                      <span className="size-2.5 rounded-full bg-emerald-400/70" />
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground">
                      <img
                        src={safeFaviconPreview}
                        alt="Favicon"
                        className="size-3.5 shrink-0 object-contain"
                      />
                      <span className="truncate">{branding.site_name || 'Arkanin'} — {branding.tagline || 'Beranda'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-5">
                    <div
                      className={cn(
                        'flex size-12 shrink-0 items-center justify-center rounded-xl',
                        branding.show_icon_bg && 'border border-border bg-muted'
                      )}
                    >
                      <img src={safeLogoPreview} alt={branding.site_name} className="size-8 object-contain" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-serif text-lg font-bold text-foreground">{branding.site_name || 'Arkanin'}</p>
                      <p className="truncate text-xs text-muted-foreground">{branding.tagline || 'Platform Belajar Masa Depan'}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/20 p-3.5 text-xs text-muted-foreground">
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-foreground">
                  <ImageIcon className="size-3.5 text-chart-4" /> Sinkronisasi Otomatis
                </p>
                Perubahan nama situs, logo, dan favicon otomatis diterapkan pada halaman beranda publik serta footer situs setelah Anda menekan <strong>Simpan Layout</strong>.
              </div>
            </div>
          </div>
        ) : activeTab === 'footer' ? (
          /* Footer Editor */
          <div className="space-y-6 p-4 sm:p-6">
            {/* CTA Banner */}
            <div className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                  <PanelBottom className="size-4 text-chart-4" /> Banner Ajakan (CTA) Di Atas Footer
                </p>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={footer.show_cta_banner}
                    onChange={(e) => {
                      setFooter((f) => ({ ...f, show_cta_banner: e.target.checked }));
                      setIsDirty(true);
                    }}
                    className="size-4 accent-amber-600"
                  />
                  Tampilkan Banner CTA
                </label>
              </div>
              {footer.show_cta_banner && (
                <div className="space-y-3 pt-1">
                  <Input
                    value={footer.cta_title}
                    onChange={(e) => {
                      setFooter((f) => ({ ...f, cta_title: e.target.value }));
                      setIsDirty(true);
                    }}
                    placeholder="Judul banner ajakan..."
                    className="h-9 text-xs font-semibold"
                  />
                  <textarea
                    rows={2}
                    value={footer.cta_description}
                    onChange={(e) => {
                      setFooter((f) => ({ ...f, cta_description: e.target.value }));
                      setIsDirty(true);
                    }}
                    placeholder="Deskripsi singkat banner ajakan..."
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-chart-4/40"
                  />
                  <div className="grid gap-3 md:grid-cols-2">
                    <LinkSourcePicker
                      title="Tombol Utama Banner"
                      value={footer.cta_primary}
                      pages={availablePages}
                      routes={reservedRoutes}
                      compact
                      onChange={(cta_primary) => {
                        setFooter((f) => ({ ...f, cta_primary }));
                        setIsDirty(true);
                      }}
                    />
                    <LinkSourcePicker
                      title="Tombol Kedua Banner"
                      value={footer.cta_secondary}
                      pages={availablePages}
                      routes={reservedRoutes}
                      compact
                      onChange={(cta_secondary) => {
                        setFooter((f) => ({ ...f, cta_secondary }));
                        setIsDirty(true);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Brand Bio, Contact, Copyright */}
            <div className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-foreground">Deskripsi, Kontak &amp; Hak Cipta</p>
              <textarea
                rows={2}
                value={footer.description}
                onChange={(e) => {
                  setFooter((f) => ({ ...f, description: e.target.value }));
                  setIsDirty(true);
                }}
                placeholder="Deskripsi singkat platform di kolom kiri footer..."
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-chart-4/40"
              />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <Label className="text-[11px]">Telepon / WhatsApp</Label>
                  <Input
                    value={footer.phone}
                    onChange={(e) => { setFooter((f) => ({ ...f, phone: e.target.value })); setIsDirty(true); }}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Email Dukungan</Label>
                  <Input
                    value={footer.email}
                    onChange={(e) => { setFooter((f) => ({ ...f, email: e.target.value })); setIsDirty(true); }}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Alamat / Lokasi</Label>
                  <Input
                    value={footer.address}
                    onChange={(e) => { setFooter((f) => ({ ...f, address: e.target.value })); setIsDirty(true); }}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Teks Hak Cipta</Label>
                  <Input
                    value={footer.copyright_text}
                    onChange={(e) => { setFooter((f) => ({ ...f, copyright_text: e.target.value })); setIsDirty(true); }}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-foreground">Otomatis sertakan Content Page bertanda &ldquo;Tampilkan di Footer&rdquo;</p>
                  <p className="text-[11px] text-muted-foreground">Halaman statis yang dicentang &ldquo;Tampilkan di Footer&rdquo; akan otomatis ditambahkan ke baris bawah.</p>
                </div>
                <input
                  type="checkbox"
                  checked={footer.auto_include_footer_pages}
                  onChange={(e) => {
                    setFooter((f) => ({ ...f, auto_include_footer_pages: e.target.checked }));
                    setIsDirty(true);
                  }}
                  className="size-4 accent-amber-600"
                />
              </label>
            </div>

            {/* Social Media */}
            <div className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-foreground">Tautan Media Sosial (Kosongkan untuk Menyembunyikan)</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    ['facebook', 'Facebook'],
                    ['instagram', 'Instagram'],
                    ['twitter', 'X / Twitter'],
                    ['linkedin', 'LinkedIn'],
                    ['youtube', 'YouTube'],
                    ['whatsapp', 'WhatsApp (wa.me)'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-[11px]">{label}</Label>
                    <Input
                      value={footer.social_links[key] || ''}
                      onChange={(e) => {
                        setFooter((f) => ({
                          ...f,
                          social_links: { ...f.social_links, [key]: e.target.value },
                        }));
                        setIsDirty(true);
                      }}
                      placeholder={`https://${key === 'whatsapp' ? 'wa.me/628...' : `${key}.com/...`}`}
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Link Columns */}
            <div className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Kolom Tautan Footer ({footer.columns.length}/4)
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={footer.columns.length >= 4}
                  className="h-8 text-xs"
                  onClick={() => {
                    setFooter((f) => ({
                      ...f,
                      columns: [
                        ...f.columns,
                        { id: `col-${Date.now().toString(36)}`, title: 'Kolom Baru', links: [] },
                      ],
                    }));
                    setIsDirty(true);
                  }}
                >
                  <Plus className="mr-1 size-3.5" /> Tambah Kolom
                </Button>
              </div>

              <div className="space-y-4">
                {footer.columns.map((col, colIdx) => (
                  <div key={col.id} className="space-y-3 rounded-xl border border-border bg-background p-3.5">
                    <div className="flex items-center gap-2">
                      <Input
                        value={col.title}
                        onChange={(e) => {
                          setFooter((f) => {
                            const next = [...f.columns];
                            next[colIdx] = { ...next[colIdx], title: e.target.value };
                            return { ...f, columns: next };
                          });
                          setIsDirty(true);
                        }}
                        placeholder="Judul Kolom"
                        className="h-8 max-w-xs text-xs font-bold"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => {
                          setFooter((f) => {
                            const next = [...f.columns];
                            next[colIdx] = {
                              ...next[colIdx],
                              links: [
                                ...next[colIdx].links,
                                { label: 'Tautan Baru', source_type: 'route', page_id: null, url: '/' },
                              ],
                            };
                            return { ...f, columns: next };
                          });
                          setIsDirty(true);
                        }}
                      >
                        <Plus className="mr-1 size-3" /> Tambah Link
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="ml-auto size-8 text-destructive hover:bg-destructive/10"
                        onClick={() => {
                          setFooter((f) => ({ ...f, columns: f.columns.filter((_, i) => i !== colIdx) }));
                          setIsDirty(true);
                        }}
                        title="Hapus kolom"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>

                    <div className="space-y-2">
                      {col.links.map((lnk, lnkIdx) => (
                        <div key={lnkIdx} className="flex items-start gap-2">
                          <div className="flex-1">
                            <LinkSourcePicker
                              title=""
                              compact
                              value={lnk}
                              pages={availablePages}
                              routes={reservedRoutes}
                              onChange={(updated) => {
                                setFooter((f) => {
                                  const next = [...f.columns];
                                  const links = [...next[colIdx].links];
                                  links[lnkIdx] = updated;
                                  next[colIdx] = { ...next[colIdx], links };
                                  return { ...f, columns: next };
                                });
                                setIsDirty(true);
                              }}
                            />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="mt-1 size-8 shrink-0 text-destructive hover:bg-destructive/10"
                            onClick={() => {
                              setFooter((f) => {
                                const next = [...f.columns];
                                next[colIdx] = {
                                  ...next[colIdx],
                                  links: next[colIdx].links.filter((_, i) => i !== lnkIdx),
                                };
                                return { ...f, columns: next };
                              });
                              setIsDirty(true);
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Legal Links */}
            <div className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Tautan Baris Bawah ({footer.bottom_links.length}/8)
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={footer.bottom_links.length >= 8}
                  className="h-8 text-xs"
                  onClick={() => {
                    setFooter((f) => ({
                      ...f,
                      bottom_links: [
                        ...f.bottom_links,
                        { label: 'Kebijakan', source_type: 'route', page_id: null, url: '/tentang-kami' },
                      ],
                    }));
                    setIsDirty(true);
                  }}
                >
                  <Plus className="mr-1 size-3.5" /> Tambah Tautan Bawah
                </Button>
              </div>
              <div className="space-y-2">
                {footer.bottom_links.map((lnk, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <div className="flex-1">
                      <LinkSourcePicker
                        title=""
                        compact
                        value={lnk}
                        pages={availablePages}
                        routes={reservedRoutes}
                        onChange={(updated) => {
                          setFooter((f) => {
                            const next = [...f.bottom_links];
                            next[idx] = updated;
                            return { ...f, bottom_links: next };
                          });
                          setIsDirty(true);
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="mt-1 size-8 shrink-0 text-destructive hover:bg-destructive/10"
                      onClick={() => {
                        setFooter((f) => ({
                          ...f,
                          bottom_links: f.bottom_links.filter((_, i) => i !== idx),
                        }));
                        setIsDirty(true);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
            {/* Footer Section Visibility Toggles */}
            <div className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-foreground">Tampilkan / Sembunyikan Bagian Footer</p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-foreground">Kolom Kontak</span>
                  <input
                    type="checkbox"
                    checked={footer.show_contact !== false}
                    onChange={(e) => {
                      setFooter((f) => ({ ...f, show_contact: e.target.checked }));
                      setIsDirty(true);
                    }}
                    className="size-4 accent-amber-600"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-foreground">Ikon Media Sosial</span>
                  <input
                    type="checkbox"
                    checked={footer.show_social !== false}
                    onChange={(e) => {
                      setFooter((f) => ({ ...f, show_social: e.target.checked }));
                      setIsDirty(true);
                    }}
                    className="size-4 accent-amber-600"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-foreground">Baris Hak Cipta &amp; Legal</span>
                  <input
                    type="checkbox"
                    checked={footer.show_bottom_bar !== false}
                    onChange={(e) => {
                      setFooter((f) => ({ ...f, show_bottom_bar: e.target.checked }));
                      setIsDirty(true);
                    }}
                    className="size-4 accent-amber-600"
                  />
                </label>
              </div>
            </div>

            {/* Optional Custom HTML/CSS/JS Footer Slot */}
            <div className="space-y-3 rounded-2xl border border-chart-2/35 bg-chart-2/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-chart-2">
                  <Code2 className="size-4" /> Slot Kode Kustom Footer (HTML / CSS / JS Sandbox)
                </p>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(footer.custom_code?.enabled)}
                    onChange={(e) => {
                      setFooter((f) => ({
                        ...f,
                        custom_code: { ...f.custom_code, enabled: e.target.checked },
                      }));
                      setIsDirty(true);
                    }}
                    className="size-4 accent-sky-600"
                  />
                  Aktifkan Slot Kustom
                </label>
              </div>

              {footer.custom_code?.enabled && (
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-lg border border-chart-2/30 bg-background p-0.5">
                      {(['html', 'css', 'js'] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setFooterCodeTab(lang)}
                          className={cn(
                            'rounded-md px-3 py-1 font-mono text-[11px] font-bold uppercase',
                            footerCodeTab === lang ? 'bg-chart-2 text-white dark:text-slate-950' : 'text-muted-foreground'
                          )}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Label className="text-[11px] text-muted-foreground">Min Tinggi (px)</Label>
                      <Input
                        type="number"
                        min={80}
                        max={1200}
                        value={footer.custom_code.min_height || 120}
                        onChange={(e) => {
                          const val = Math.min(1200, Math.max(80, Number(e.target.value || 120)));
                          setFooter((f) => ({
                            ...f,
                            custom_code: { ...f.custom_code, min_height: val },
                          }));
                          setIsDirty(true);
                        }}
                        className="h-8 w-20 bg-background text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <SyntaxCodeEditor
                    value={String(footer.custom_code[footerCodeTab] || '')}
                    onChange={(val) => {
                      setFooter((f) => ({
                        ...f,
                        custom_code: { ...f.custom_code, [footerCodeTab]: val },
                      }));
                      setIsDirty(true);
                    }}
                    language={footerCodeTab}
                    minHeightClass="min-h-[160px]"
                    placeholder={
                      footerCodeTab === 'html'
                        ? '<div style="text-align:center;padding:12px;">Mitra Resmi / Widget Footer</div>'
                        : footerCodeTab === 'css'
                          ? '/* CSS aman dalam sandbox footer */'
                          : '// Script ringan dalam sandbox footer'
                    }
                  />

                  <div className="overflow-hidden rounded-lg border border-border bg-background p-2">
                    <CustomCodeSection
                      id="admin-footer-custom-preview"
                      html={footer.custom_code.html}
                      css={footer.custom_code.css}
                      js={footer.custom_code.js}
                      heightMode="auto"
                      minHeight={Math.min(400, Math.max(80, Number(footer.custom_code.min_height || 120)))}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Visual Wireframe Simulation of Announcement + Adaptive 6-col Grid + Footer */
          <div className="space-y-4 bg-muted/20 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-chart-4/30 bg-chart-4/10 px-4 py-2 text-xs text-foreground">
              <span>Simulasi pita pengumuman, grid adaptif 1/2/3 kolom, pop-up aktif, dan footer berdasarkan draf saat ini.</span>
              <span className="font-semibold text-chart-4">
                {activeSectionsCount} Seksi · {popups.filter((p) => p.enabled).length} Pop-up
              </span>
            </div>

            {announcementBar.enabled && (
              <div className="rounded-xl bg-chart-4 px-4 py-2 text-center text-xs font-medium text-white dark:text-slate-950">
                {announcementBar.text} {announcementBar.cta?.label ? ` · [${announcementBar.cta.label}]` : ''}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
            {sections
              .filter((s) => s.enabled)
              .map((sec) => {
                const d = sec.data || {};
                const spanCls =
                  sec.column_span === 'third'
                    ? 'md:col-span-2'
                    : sec.column_span === 'half'
                      ? 'md:col-span-3'
                      : 'md:col-span-6';
                if (sec.type === 'custom_code') {
                  return (
                    <div key={sec.id} className={cn('overflow-hidden rounded-2xl border border-chart-2/40 bg-background p-2', spanCls)}>
                      <p className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-wider text-chart-2">
                        Custom Code · {sec.name}
                      </p>
                      <CustomCodeSection
                        id={`sim-${sec.id}`}
                        html={d.html}
                        css={d.css}
                        js={d.js}
                        heightMode={d.height_mode === 'fixed' ? 'fixed' : 'auto'}
                        minHeight={Number(d.min_height || 180)}
                      />
                    </div>
                  );
                }
                if (sec.type === 'hero') {
                  return (
                    <div key={sec.id} className={cn('rounded-2xl border border-border bg-card px-6 py-10 text-center shadow-sm', spanCls)}>
                      <span className="inline-flex items-center gap-1 rounded-full border border-chart-4/40 bg-chart-4/10 px-3 py-0.5 text-[11px] font-semibold text-chart-4">
                        <Sparkles className="size-3" /> {d.badge_text}
                      </span>
                      <h2 className="mt-3 text-2xl font-bold text-foreground sm:text-3xl">
                        {d.headline} <span className="text-chart-2">{d.highlight_word}</span>
                      </h2>
                      <p className="mx-auto mt-2 max-w-xl text-xs text-muted-foreground sm:text-sm">{d.subheadline}</p>
                      <div className="mt-5 flex flex-wrap justify-center gap-2">
                        <span className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground">
                          {d.primary_cta?.label || 'Mulai Belajar'} → {d.primary_cta?.url}
                        </span>
                        {d.secondary_cta?.label && (
                          <span className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold">
                            {d.secondary_cta.label} → {d.secondary_cta.url}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                }
                if (sec.type === 'features') {
                  return (
                    <div key={sec.id} className={cn('grid gap-3 sm:grid-cols-3', spanCls)}>
                      {(d.items || []).map((it: any, i: number) => (
                        <div key={i} className="rounded-xl border border-border bg-card p-4 text-center">
                          <div className="mx-auto mb-2 flex size-9 items-center justify-center rounded-lg bg-chart-4/10 text-chart-4">
                            {it.icon === 'Users' ? <Users className="size-4" /> : it.icon === 'Trophy' ? <Trophy className="size-4" /> : <BookOpen className="size-4" />}
                          </div>
                          <p className="text-sm font-bold text-foreground">{it.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{it.desc}</p>
                        </div>
                      ))}
                    </div>
                  );
                }
                if (sec.type === 'featured_programs') {
                  return (
                    <div key={sec.id} className={cn('rounded-2xl border border-dashed border-chart-2/40 bg-card p-5', spanCls)}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-base font-bold text-foreground">{d.title}</p>
                          <p className="text-xs text-muted-foreground">{d.subtitle}</p>
                        </div>
                        <span className="text-xs font-semibold text-chart-2">
                          {d.cta?.label} ({d.limit || 4} program)
                        </span>
                      </div>
                    </div>
                  );
                }
                if (sec.type === 'exam_cta') {
                  return (
                    <div key={sec.id} className={cn('flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6', spanCls)}>
                      <div className="max-w-lg">
                        <p className="text-lg font-bold text-foreground">{d.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{d.description}</p>
                      </div>
                      <span className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
                        {d.cta?.label} → {d.cta?.url}
                      </span>
                    </div>
                  );
                }
                if (sec.type === 'benefits') {
                  return (
                    <div key={sec.id} className={cn('grid gap-4 rounded-2xl border border-border bg-card p-6 md:grid-cols-2', spanCls)}>
                      <div>
                        <p className="text-base font-bold text-foreground">{d.title}</p>
                        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                          {(d.items || []).map((txt: string, i: number) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <CheckCircle2 className="size-3.5 text-chart-3" /> {txt}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(d.stats || []).map((st: any, i: number) => (
                          <div key={i} className="rounded-xl border border-border bg-muted/30 p-3 text-center">
                            <p className="text-lg font-bold text-foreground">{st.value}</p>
                            <p className="text-[11px] text-muted-foreground">{st.label}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }
                const pickedPages =
                  d.source_mode === 'latest'
                    ? availablePages.filter((p) => p.status === 'published').slice(0, Number(d.limit || 6))
                    : ((d.page_ids || [])
                        .map((pid: number) => availablePages.find((p) => Number(p.id) === Number(pid)))
                        .filter(Boolean) as AvailablePage[]);
                return (
                  <div key={sec.id} className={cn('rounded-2xl border border-chart-3/35 bg-chart-3/5 p-5', spanCls)}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-base font-bold text-foreground">{d.title}</p>
                        <p className="text-xs text-muted-foreground">{d.subtitle}</p>
                      </div>
                      <Badge variant="outline" className="border-chart-3/40 text-[10px] text-chart-3">
                        {d.source_mode === 'latest' ? 'Auto Terbaru' : 'Manual'} · {d.display_style === 'list' ? 'List' : 'Cards'}
                      </Badge>
                    </div>
                    <div className={cn('mt-3 gap-2', d.display_style === 'list' ? 'flex flex-col' : 'grid sm:grid-cols-3')}>
                      {pickedPages.map((pg) => (
                        <div key={pg.id} className="rounded-xl border border-border bg-card p-3">
                          <FileText className="mb-1.5 size-4 text-chart-3" />
                          <p className="text-xs font-semibold text-foreground">{pg.title}</p>
                          <p className="font-mono text-[10px] text-chart-3">/{pg.slug}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mini Footer Simulation */}
            <div className="rounded-2xl border border-border bg-card p-5 text-xs">
              <div className="grid gap-4 md:grid-cols-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <img src={safeLogoPreview} alt={branding.site_name} className="size-6 object-contain" />
                    <span className="font-serif text-base font-bold text-foreground">{branding.site_name}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{footer.description}</p>
                </div>
                {footer.columns.map((col) => (
                  <div key={col.id} className="space-y-1.5">
                    <p className="font-bold text-foreground">{col.title}</p>
                    <ul className="space-y-1 text-[11px] text-muted-foreground">
                      {col.links.map((lnk, i) => (
                        <li key={i}>{lnk.label || lnk.url}</li>
                      ))}
                    </ul>
                  </div>
                ))}
                {footer.show_contact !== false && (
                  <div className="space-y-1.5 text-[11px] text-muted-foreground">
                    <p className="font-bold text-foreground">Kontak</p>
                    {footer.phone && <p className="flex items-center gap-1.5"><Phone className="size-3" /> {footer.phone}</p>}
                    {footer.email && <p className="flex items-center gap-1.5"><Mail className="size-3" /> {footer.email}</p>}
                    {footer.address && <p className="flex items-center gap-1.5"><MapPin className="size-3" /> {footer.address}</p>}
                  </div>
                )}
              </div>
              {footer.custom_code?.enabled && (
                <p className="mt-3 rounded-lg border border-chart-2/35 bg-chart-2/5 px-3 py-1.5 text-[11px] text-chart-2">
                  Slot Kode Kustom Footer aktif (HTML/CSS/JS sandbox).
                </p>
              )}
              {footer.show_bottom_bar !== false && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
                  <span>© {new Date().getFullYear()} {footer.copyright_text}</span>
                  <span>{footer.bottom_links.map((l) => l.label).join(' · ')}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Unified chart-4 Footer Status Bar */}
        <div className="flex flex-col gap-2 border-t-2 border-chart-4/30 bg-chart-4/10 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-3 text-foreground/80">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Layers className="size-3.5 text-chart-4" />
              Terakhir disimpan: <strong>{formattedUpdated}</strong>
            </span>
            {updatedBy && <span className="text-muted-foreground">oleh {updatedBy}</span>}
          </div>

          <div className="flex items-center gap-2">
            {isDirty ? (
              <Badge variant="outline" className="border-chart-4/50 bg-background text-[11px] font-semibold text-chart-4">
                Ada perubahan belum disimpan
              </Badge>
            ) : (
              <Badge variant="outline" className="border-chart-3/40 bg-background text-[11px] font-semibold text-chart-3">
                Tersinkron ke Situs Publik
              </Badge>
            )}
          </div>
        </div>
      </Card>

      {/* Floating Bottom-Right Side Panel (chart-4 accent) */}
      <div ref={floatingRef} className="fixed bottom-4 right-4 z-40 flex items-end gap-2.5 sm:bottom-6 sm:right-6">
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              key="layout-jump-panel"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-[calc(100vw-6.5rem)] max-w-xs overflow-hidden rounded-2xl border border-chart-4/40 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-chart-4/25 bg-chart-4/10 px-3.5 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <Search className="size-3.5 text-chart-4" /> Cari / Lompat Seksi
                </span>
                <button type="button" onClick={() => setSearchOpen(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="space-y-2.5 p-3.5">
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama seksi..."
                  className="h-8 text-xs"
                  autoFocus
                />
                <div className="max-h-48 space-y-1 overflow-y-auto">
                  {sections.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setActiveTab('sections');
                        setExpandedId(s.id);
                        setSearchOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-chart-4/10',
                        expandedId === s.id && 'bg-chart-4/15 font-semibold text-foreground'
                      )}
                    >
                      <span className="truncate">
                        {idx + 1}. {s.name}
                      </span>
                      <span className={cn('text-[10px]', s.enabled ? 'text-chart-3' : 'text-muted-foreground')}>
                        {s.enabled ? 'On' : 'Off'}
                      </span>
                    </button>
                  ))}
                </div>
                {searchQuery && (
                  <Button type="button" variant="ghost" size="sm" className="h-7 w-full text-xs" onClick={() => setSearchQuery('')}>
                    Bersihkan Pencarian
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setAddModalOpen(true)}
            title="Tambah seksi baru"
            className="size-10 rounded-full border-chart-4/45 bg-card text-chart-4 shadow-md hover:bg-chart-4/10"
          >
            <Plus className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setActiveTab((t) => (t === 'preview' ? 'sections' : 'preview'))}
            title={activeTab === 'preview' ? 'Kembali ke editor' : 'Lihat simulasi'}
            className={cn(
              'size-10 rounded-full shadow-md',
              activeTab === 'preview'
                ? 'border-chart-4 bg-chart-4 text-white hover:bg-chart-4/90 dark:text-slate-950'
                : 'border-chart-4/45 bg-card text-chart-4 hover:bg-chart-4/10'
            )}
          >
            <Eye className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setSearchOpen((o) => !o)}
            title="Cari & lompat ke seksi"
            className="size-10 rounded-full border-chart-4/45 bg-card text-chart-4 shadow-md hover:bg-chart-4/10"
          >
            <Search className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            disabled={isSaving}
            onClick={() => void handleSaveLayout()}
            title="Simpan layout beranda"
            className="relative size-11 rounded-full bg-chart-4 text-white shadow-lg hover:bg-chart-4/90 dark:text-slate-950"
          >
            {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {isDirty && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-card bg-chart-5" />}
          </Button>
        </div>
      </div>

      {/* Add Section Picker Modal */}
      <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tambah Seksi Beranda</DialogTitle>
            <DialogDescription>
              Pilih template kode kustom (HTML + CSS + JS) yang berjalan aman di sandbox, atau tambahkan seksi bawaan.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <div className="space-y-2.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-chart-2">
                <Code2 className="size-3.5" /> Seksi Kustom (HTML + CSS + JS)
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {CUSTOM_CODE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => handleAddSection(createPresetSection('custom_code', sections.length + 1, tpl))}
                    className="rounded-xl border border-chart-2/35 bg-chart-2/5 p-3.5 text-left transition-colors hover:border-chart-2 hover:bg-chart-2/10"
                  >
                    <p className="text-xs font-bold text-foreground">{tpl.title}</p>
                    <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{tpl.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-border pt-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-chart-4">
                <LayoutTemplate className="size-3.5" /> Seksi Bawaan (Preset)
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {PRESET_SECTION_OPTIONS.map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => handleAddSection(createPresetSection(opt.type, sections.length + 1))}
                    className="rounded-xl border border-border bg-card p-3.5 text-left transition-colors hover:border-chart-4/60 hover:bg-chart-4/5"
                  >
                    <p className="text-xs font-bold text-foreground">{opt.label}</p>
                    <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setAddModalOpen(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Confirmation Dialog */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset Layout Beranda?</DialogTitle>
            <DialogDescription>
              Seluruh perubahan seksi, kode kustom, identitas ikon, dan footer akan dikembalikan ke susunan awal Arkanin.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setResetDialogOpen(false)} disabled={isResetting}>
              Batal
            </Button>
            <Button variant="destructive" size="sm" onClick={() => void handleResetLayout()} disabled={isResetting}>
              {isResetting ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
              Reset Default
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
