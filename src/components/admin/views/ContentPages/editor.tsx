'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Code2,
  ExternalLink,
  Eye,
  FileCode2,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Underline,
  Wand2,
} from 'lucide-react';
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
import {
  type ContentFormat,
  SafeHtmlRenderer,
  detectContentFormat,
  normalizeToRenderableHtml,
  sanitizeSafeUrl,
  stripDangerousHtml,
} from '@/lib/safe-html';
import { SyntaxCodeEditor } from '@/components/ui/syntax-code-editor';
import { cn } from '@/lib/utils';

export type ContentPageRecord = {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  content: string;
  status: 'published' | 'draft';
  editor_mode: 'visual' | 'code';
  content_format?: ContentFormat;
  template: 'default' | 'centered' | 'full-width';
  show_in_footer: boolean;
  meta_title?: string | null;
  meta_description?: string | null;
  public_url?: string;
  author?: { id: number; name: string };
  layout_usages?: string[];
  used_in_layout_count?: number;
  created_at?: string;
  updated_at?: string;
};

export type ContentPagePayload = {
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  status: 'published' | 'draft';
  editor_mode: 'visual' | 'code';
  content_format: ContentFormat;
  template: 'default' | 'centered' | 'full-width';
  show_in_footer: boolean;
  meta_title?: string;
  meta_description?: string;
};

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const FORMAT_OPTIONS: Array<{ value: ContentFormat; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'html', label: 'HTML' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'latex', label: 'LaTeX' },
  { value: 'xml', label: 'XML' },
  { value: 'svg', label: 'SVG' },
  { value: 'yaml', label: 'YAML' },
  { value: 'json', label: 'JSON' },
  { value: 'css', label: 'CSS' },
  { value: 'js', label: 'JS' },
];

const PLAIN_CODE_FORMATS = new Set<ContentFormat>(['xml', 'svg', 'yaml', 'json', 'css', 'js']);

const HTML_SNIPPETS: Array<{ label: string; text: string }> = [
  { label: '+ Subjudul (H2)', text: '\n<h2>Judul Bagian Baru</h2>\n' },
  { label: '+ Paragraf', text: '\n<p>Tuliskan penjelasan lengkap di sini.</p>\n' },
  { label: '+ Daftar Poin', text: '\n<ul>\n  <li>Poin pertama</li>\n  <li>Poin kedua</li>\n</ul>\n' },
  { label: '+ Kutipan', text: '\n<blockquote>"Tuliskan kutipan atau sorotan penting di sini."</blockquote>\n' },
  { label: '+ Tautan', text: '<a href="/programs">Lihat Program</a>' },
  { label: '+ Garis Pemisah', text: '\n<hr />\n' },
  {
    label: '+ Tabel Ringkas',
    text: '\n<table>\n  <thead>\n    <tr><th>Kolom 1</th><th>Kolom 2</th></tr>\n  </thead>\n  <tbody>\n    <tr><td>Isi 1</td><td>Isi 2</td></tr>\n  </tbody>\n</table>\n',
  },
];

const MARKDOWN_SNIPPETS: Array<{ label: string; text: string }> = [
  { label: '+ Heading (##)', text: '\n## Judul Bagian Baru\n' },
  { label: '+ Tebal (**)', text: '**teks tebal**' },
  { label: '+ Daftar Poin', text: '\n- Poin pertama\n- Poin kedua\n' },
  { label: '+ Kutipan (>)', text: '\n> Kutipan atau catatan penting.\n' },
  { label: '+ Tautan', text: '[Lihat Program](/programs)' },
  { label: '+ Blok Kode', text: '\n```js\nconsole.log("Halo Arkanin");\n```\n' },
  { label: '+ Rumus Inline ($)', text: '$\\sigma = \\sqrt{\\frac{1}{n} \\sum (x_i - \\mu)^2}$' },
  { label: '+ Rumus Blok ($$)', text: '\n$$\\bar{x} = \\frac{\\sum_{i=1}^{n} x_i}{n}$$\n' },
];

const LATEX_SNIPPETS: Array<{ label: string; text: string }> = [
  { label: '+ \\section', text: '\n\\section{Judul Bagian}\n' },
  { label: '+ \\subsection', text: '\n\\subsection{Sub Bagian}\n' },
  { label: '+ \\textbf', text: '\\textbf{teks tebal}' },
  { label: '+ Daftar (itemize)', text: '\n\\begin{itemize}\n  \\item Poin pertama\n  \\item Poin kedua\n\\end{itemize}\n' },
  { label: '+ Pecahan (\\frac)', text: '$$\\frac{a + b}{c}$$' },
  { label: '+ Akar (\\sqrt)', text: '$$\\sqrt{b^2 - 4ac}$$' },
  { label: '+ Sigma (\\sum)', text: '$$\\sum_{i=1}^{n} x_i$$' },
  { label: '+ Integral (\\int)', text: '$$\\int_{a}^{b} f(x) dx$$' },
];

const STRUCTURED_SNIPPETS: Partial<Record<ContentFormat, Array<{ label: string; text: string }>>> = {
  xml: [
    { label: '+ Header XML', text: '<?xml version="1.0" encoding="UTF-8"?>\n' },
    { label: '+ Item', text: '<item id="1">\n  <title>Judul</title>\n</item>\n' },
  ],
  svg: [
    { label: '+ Kanvas SVG', text: '<svg viewBox="0 0 120 60" width="120" height="60" xmlns="http://www.w3.org/2000/svg">\n  <rect x="4" y="4" width="112" height="52" rx="10" fill="#1f6c9f" />\n  <text x="60" y="35" text-anchor="middle" fill="#fff" font-size="14">Arkanin</text>\n</svg>\n' },
  ],
  yaml: [
    { label: '+ Blok Konfigurasi', text: 'program:\n  name: Arkanin\n  active: true\n  tags:\n    - snbt\n    - cpns\n' },
  ],
  json: [
    { label: '+ Objek JSON', text: '{\n  "title": "Contoh Data",\n  "active": true,\n  "items": [1, 2, 3]\n}\n' },
  ],
  css: [
    { label: '+ Rule CSS', text: '.card {\n  padding: 16px;\n  border-radius: 12px;\n}\n' },
  ],
  js: [
    { label: '+ Fungsi JS', text: 'function greet(name) {\n  return `Halo, ${name}`;\n}\n' },
  ],
};

interface ContentPageEditorProps {
  initialData?: ContentPageRecord | null;
  onCancel: () => void;
  onSave: (payload: ContentPagePayload) => Promise<void>;
}

export function ContentPageEditor({ initialData, onCancel, onSave }: ContentPageEditorProps) {
  const [title, setTitle] = useState(initialData?.title ?? '');
  const [slug, setSlug] = useState(initialData?.slug ?? '');
  const [slugLockedManual, setSlugLockedManual] = useState(Boolean(initialData?.slug));
  const [excerpt, setExcerpt] = useState(initialData?.excerpt ?? '');
  const [content, setContent] = useState(initialData?.content ?? '<p></p>');
  const [status, setStatus] = useState<'published' | 'draft'>(initialData?.status ?? 'draft');
  const [editorMode, setEditorMode] = useState<'visual' | 'code'>(initialData?.editor_mode ?? 'visual');
  const [contentFormat, setContentFormat] = useState<ContentFormat>(initialData?.content_format ?? 'auto');
  const [showPreview, setShowPreview] = useState(false);
  const [template, setTemplate] = useState<'default' | 'centered' | 'full-width'>(initialData?.template ?? 'centered');
  const [showInFooter, setShowInFooter] = useState(Boolean(initialData?.show_in_footer));
  const [metaTitle, setMetaTitle] = useState(initialData?.meta_title ?? '');
  const [metaDescription, setMetaDescription] = useState(initialData?.meta_description ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoConvertedFrom, setAutoConvertedFrom] = useState<'markdown' | 'latex' | null>(null);

  // Clean inline dialog for inserting Link / Image (no window.prompt)
  const [insertDialog, setInsertDialog] = useState<'link' | 'image' | null>(null);
  const [insertUrl, setInsertUrl] = useState('');
  const [insertLabel, setInsertLabel] = useState('');

  const visualRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLTextAreaElement | null>(null);
  const rawSourceBackupRef = useRef<string | null>(null);
  const visualDirtyRef = useRef<boolean>(false);

  const detectedFormat = contentFormat === 'auto' ? detectContentFormat(content) : contentFormat;

  // Hydrate contentEditable canvas whenever switching INTO visual mode
  useEffect(() => {
    if (editorMode === 'visual' && visualRef.current) {
      const converted = normalizeToRenderableHtml(content || '', contentFormat);
      if (visualRef.current.innerHTML !== converted) {
        visualRef.current.innerHTML = converted;
      }
      visualDirtyRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorMode]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugLockedManual) {
      setSlug(toSlug(val));
    }
  };

  const handleModeSwitch = (next: 'visual' | 'code') => {
    if (next === editorMode) return;
    if (editorMode === 'visual' && visualRef.current) {
      if (!visualDirtyRef.current && rawSourceBackupRef.current !== null) {
        // User only previewed in Visual mode without editing; restore original Markdown/LaTeX source
        setContent(rawSourceBackupRef.current);
      } else {
        setContent(stripDangerousHtml(visualRef.current.innerHTML));
        if (autoConvertedFrom) {
          setContentFormat('html');
        }
      }
      rawSourceBackupRef.current = null;
      visualDirtyRef.current = false;
      setAutoConvertedFrom(null);
    } else if (editorMode === 'code') {
      if (PLAIN_CODE_FORMATS.has(contentFormat)) {
        rawSourceBackupRef.current = content;
        setAutoConvertedFrom(null);
        setShowPreview(true);
        return;
      }
      const eff = contentFormat === 'auto' ? detectContentFormat(content) : contentFormat;
      if (eff === 'markdown' || eff === 'latex') {
        rawSourceBackupRef.current = content;
        setAutoConvertedFrom(eff);
      } else {
        rawSourceBackupRef.current = null;
        setAutoConvertedFrom(null);
        setContent(stripDangerousHtml(content));
      }
    }
    setEditorMode(next);
  };

  const execVisualCommand = (command: string, value?: string) => {
    if (!visualRef.current) return;
    visualRef.current.focus();
    document.execCommand(command, false, value);
    visualDirtyRef.current = true;
    setContent(stripDangerousHtml(visualRef.current.innerHTML));
  };

  const insertHtmlAtCursor = (snippet: string) => {
    if (editorMode === 'code' && codeRef.current) {
      const el = codeRef.current;
      const start = el.selectionStart ?? content.length;
      const end = el.selectionEnd ?? content.length;
      const next = content.slice(0, start) + snippet + content.slice(end);
      setContent(next);
      requestAnimationFrame(() => {
        el.focus();
        const pos = start + snippet.length;
        el.setSelectionRange(pos, pos);
      });
    } else if (visualRef.current) {
      visualRef.current.focus();
      document.execCommand('insertHTML', false, stripDangerousHtml(snippet));
      visualDirtyRef.current = true;
      setContent(stripDangerousHtml(visualRef.current.innerHTML));
    }
  };

  const handleConfirmInsert = () => {
    const safeUrl = sanitizeSafeUrl(insertUrl, '');
    if (!safeUrl || safeUrl === '#') {
      setErrorMsg('URL tidak valid. Gunakan /path, https://, atau mailto:.');
      return;
    }
    setErrorMsg(null);
    if (insertDialog === 'link') {
      const text = (insertLabel || safeUrl).replace(/[<>]/g, '');
      insertHtmlAtCursor(`<a href="${safeUrl.replace(/"/g, '&quot;')}">${text}</a>`);
    } else if (insertDialog === 'image') {
      const alt = (insertLabel || 'Gambar konten').replace(/[<>"]/g, '');
      insertHtmlAtCursor(`<img src="${safeUrl.replace(/"/g, '&quot;')}" alt="${alt}" />`);
    }
    setInsertDialog(null);
    setInsertUrl('');
    setInsertLabel('');
  };

  const handleSaveAction = async (targetStatus: 'published' | 'draft') => {
    if (isSaving) return;
    const finalTitle = title.trim();
    const finalSlug = toSlug(slug || finalTitle);

    let finalFormat: ContentFormat = contentFormat;
    let finalContent = PLAIN_CODE_FORMATS.has(finalFormat) ? content : stripDangerousHtml(content);

    if (editorMode === 'visual' && visualRef.current) {
      if (!visualDirtyRef.current && rawSourceBackupRef.current !== null) {
        finalContent = PLAIN_CODE_FORMATS.has(finalFormat)
          ? rawSourceBackupRef.current
          : stripDangerousHtml(rawSourceBackupRef.current);
      } else {
        finalContent = stripDangerousHtml(visualRef.current.innerHTML);
        if (autoConvertedFrom) finalFormat = 'html';
      }
    }

    if (!finalTitle) {
      setErrorMsg('Judul halaman wajib diisi.');
      return;
    }
    if (!finalSlug) {
      setErrorMsg('Slug URL wajib diisi.');
      return;
    }

    setErrorMsg(null);
    setStatus(targetStatus);
    setIsSaving(true);
    try {
      await onSave({
        title: finalTitle,
        slug: finalSlug,
        excerpt: excerpt.trim() || undefined,
        content: finalContent,
        status: targetStatus,
        editor_mode: editorMode,
        content_format: finalFormat,
        template,
        show_in_footer: showInFooter,
        meta_title: metaTitle.trim() || undefined,
        meta_description: metaDescription.trim() || undefined,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan halaman.');
    } finally {
      setIsSaving(false);
    }
  };

  const activeSnippets =
    STRUCTURED_SNIPPETS[detectedFormat] ||
    (detectedFormat === 'latex'
      ? LATEX_SNIPPETS
      : detectedFormat === 'markdown'
        ? MARKDOWN_SNIPPETS
        : HTML_SNIPPETS);

  const liveSlug = toSlug(slug || title) || 'slug-halaman';

  return (
    <div className="space-y-5">
      {/* Top Action Bar (chart-3 accent) */}
      <div className="flex flex-col gap-3 rounded-2xl border border-chart-3/35 bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onCancel}
            className="size-9 shrink-0 rounded-xl border-chart-3/35 hover:bg-chart-3/10"
            aria-label="Kembali ke daftar halaman"
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {initialData ? 'Edit Content Page' : 'Buat Content Page Baru'}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="truncate font-mono text-chart-3">/{liveSlug}</span>
              <Badge
                variant="outline"
                className={cn(
                  'h-5 px-1.5 text-[10px] font-semibold',
                  status === 'published'
                    ? 'border-chart-3/40 bg-chart-3/10 text-chart-3'
                    : 'border-chart-4/40 bg-chart-4/10 text-chart-4'
                )}
              >
                {status === 'published' ? 'Published' : 'Draft'}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {initialData?.status === 'published' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 border-chart-3/35 text-xs text-chart-3 hover:bg-chart-3/10"
              asChild
            >
              <a href={`/${initialData.slug}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 size-3.5" />
                Lihat Laman
              </a>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSaving}
            onClick={() => void handleSaveAction('draft')}
            className="h-9 text-xs font-medium"
          >
            {isSaving ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            Simpan Draft
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={() => void handleSaveAction('published')}
            className="h-9 bg-chart-3 text-xs font-semibold text-white hover:bg-chart-3/90 dark:text-slate-950"
          >
            {isSaving ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Save className="mr-1.5 size-3.5" />}
            Publikasikan
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive">
          {errorMsg}
        </div>
      )}

      {/* Main Editor Grid (WordPress/Blogger style: Main Canvas + Inspector Sidebar) */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Left Main Editor (2 cols) */}
        <div className="space-y-4 lg:col-span-2">
          <Card className="overflow-hidden border-chart-3/35 bg-card shadow-sm">
            {/* Title & Slug Block */}
            <div className="space-y-3 border-b border-border bg-chart-3/5 p-4 sm:p-5">
              <div className="space-y-1.5">
                <Label htmlFor="cp-title" className="text-xs font-semibold text-foreground">
                  Judul Halaman
                </Label>
                <Input
                  id="cp-title"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Contoh: Tentang Arkanin Education"
                  className="h-11 bg-background text-base font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="cp-slug" className="text-xs font-semibold text-foreground">
                    URL / Slug Halaman
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      setSlug(toSlug(title));
                      setSlugLockedManual(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-chart-3 hover:underline"
                  >
                    <RefreshCw className="size-3" />
                    Ikuti Judul
                  </button>
                </div>
                <div className="flex items-center overflow-hidden rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-chart-3/40">
                  <span className="shrink-0 border-r border-border bg-muted/60 px-3 py-2 font-mono text-xs text-muted-foreground">
                    domain.id/
                  </span>
                  <input
                    id="cp-slug"
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
                      setSlugLockedManual(true);
                    }}
                    placeholder="tentang-kami"
                    className="w-full bg-transparent px-3 py-2 font-mono text-xs text-foreground outline-none"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Halaman terbit otomatis dapat diakses di <strong className="font-mono text-foreground">/{liveSlug}</strong>.
                  Gunakan huruf kecil, angka, dan tanda hubung (-).
                </p>
              </div>
            </div>

            {/* Mode Switcher Strip (Visual Editor vs Code Editor + Format + Live Preview) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-chart-3/25 bg-chart-3/10 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-xl border border-chart-3/30 bg-background p-0.5">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('visual')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                      editorMode === 'visual'
                        ? 'bg-chart-3 text-white shadow-sm dark:text-slate-950'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Wand2 className="size-3.5" />
                    Visual (WYSIWYG)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('code')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                      editorMode === 'code'
                        ? 'bg-chart-3 text-white shadow-sm dark:text-slate-950'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Code2 className="size-3.5" />
                    Code
                  </button>
                </div>

                {editorMode === 'code' && (
                  <div className="flex flex-wrap items-center gap-0.5 rounded-xl border border-chart-3/30 bg-background p-0.5">
                    {FORMAT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setContentFormat(opt.value)}
                        className={cn(
                          'rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors',
                          contentFormat === opt.value
                            ? 'bg-chart-2 text-white shadow-sm dark:text-slate-950'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (editorMode === 'visual' && visualRef.current) {
                    if (visualDirtyRef.current || rawSourceBackupRef.current === null) {
                      setContent(stripDangerousHtml(visualRef.current.innerHTML));
                    }
                  }
                  setShowPreview((v) => !v);
                }}
                className={cn(
                  'h-8 rounded-lg border-chart-3/35 bg-background text-xs font-semibold',
                  showPreview && 'bg-chart-3/15 text-chart-3'
                )}
              >
                <Eye className="mr-1.5 size-3.5" />
                {showPreview ? 'Tutup Pratinjau' : 'Pratinjau'}
              </Button>
            </div>

            {/* Formatting Toolbar */}
            {editorMode === 'visual' ? (
              <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/40 px-3 py-2">
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Subjudul H2" onClick={() => execVisualCommand('formatBlock', 'h2')}>
                  <Heading2 className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Subjudul H3" onClick={() => execVisualCommand('formatBlock', 'h3')}>
                  <Heading3 className="size-4" />
                </Button>
                <span className="mx-1 h-5 w-px bg-border" />
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Tebal" onClick={() => execVisualCommand('bold')}>
                  <Bold className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Miring" onClick={() => execVisualCommand('italic')}>
                  <Italic className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Garis bawah" onClick={() => execVisualCommand('underline')}>
                  <Underline className="size-4" />
                </Button>
                <span className="mx-1 h-5 w-px bg-border" />
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Daftar poin" onClick={() => execVisualCommand('insertUnorderedList')}>
                  <List className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Daftar bernomor" onClick={() => execVisualCommand('insertOrderedList')}>
                  <ListOrdered className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Kutipan" onClick={() => execVisualCommand('formatBlock', 'blockquote')}>
                  <Quote className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" title="Garis pemisah" onClick={() => execVisualCommand('insertHorizontalRule')}>
                  <Minus className="size-4" />
                </Button>
                <span className="mx-1 h-5 w-px bg-border" />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  title="Sisipkan tautan"
                  onClick={() => {
                    setInsertDialog('link');
                    setInsertUrl('/programs');
                    setInsertLabel('Lihat Program');
                  }}
                >
                  <Link2 className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  title="Sisipkan gambar URL"
                  onClick={() => {
                    setInsertDialog('image');
                    setInsertUrl('');
                    setInsertLabel('');
                  }}
                >
                  <ImageIcon className="size-4" />
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-muted/40 px-3 py-2">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                  <FileCode2 className="size-3.5 text-chart-3" />
                  Snippet {detectedFormat.toUpperCase()}:
                </span>
                {activeSnippets.map((sn) => (
                  <button
                    key={sn.label}
                    type="button"
                    onClick={() => insertHtmlAtCursor(sn.text)}
                    className="rounded-md border border-chart-3/30 bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-chart-3/10 hover:text-chart-3"
                  >
                    {sn.label}
                  </button>
                ))}
              </div>
            )}

            {/* Editor Surface (+ Optional Split Preview) */}
            <div className={cn('grid', showPreview ? 'md:grid-cols-2' : 'grid-cols-1')}>
              <div className={cn('p-4 sm:p-5', showPreview && 'border-b border-border md:border-b-0 md:border-r')}>
                {editorMode === 'visual' ? (
                  <>
                    {autoConvertedFrom && (
                      <div className="mb-3 rounded-lg border border-chart-4/40 bg-chart-4/10 px-3 py-2 text-[11px] text-foreground">
                        Dikonversi otomatis dari sintaks <strong className="uppercase">{autoConvertedFrom}</strong> ke tampilan visual.
                        Jika Anda kembali ke tab <strong>Code</strong> tanpa menyunting di sini, sumber asli tetap utuh.
                      </div>
                    )}
                    <div
                      ref={visualRef}
                      contentEditable
                      suppressContentEditableWarning
                      onInput={(e) => {
                        visualDirtyRef.current = true;
                        setContent(stripDangerousHtml(e.currentTarget.innerHTML));
                      }}
                      className={cn(
                        'min-h-[380px] rounded-xl border border-input bg-background p-4 text-[15px] leading-relaxed text-foreground outline-none focus:ring-2 focus:ring-chart-3/40',
                        '[&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-bold',
                        '[&_h3]:mb-1.5 [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold',
                        '[&_p]:my-2.5 [&_ul]:my-2.5 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2.5 [&_ol]:list-decimal [&_ol]:pl-6',
                        '[&_blockquote]:my-3 [&_blockquote]:rounded-r-lg [&_blockquote]:border-l-4 [&_blockquote]:border-chart-3 [&_blockquote]:bg-chart-3/10 [&_blockquote]:px-3 [&_blockquote]:py-2 [&_blockquote]:italic',
                        '[&_a]:text-chart-2 [&_a]:underline',
                        '[&_hr]:my-4 [&_hr]:border-border'
                      )}
                    />
                  </>
                ) : (
                  <SyntaxCodeEditor
                    textareaRef={codeRef}
                    value={content}
                    onChange={(val) => setContent(val)}
                    language={contentFormat}
                    minHeightClass="min-h-[380px]"
                    placeholder={
                      detectedFormat === 'latex'
                        ? '\\section{Judul}\nTuliskan teks dan rumus $$\\frac{a}{b}$$ di sini...'
                        : detectedFormat === 'markdown'
                          ? '## Judul Bagian\nTuliskan **Markdown** dan rumus $x_1 + x_2$ di sini...'
                          : '<h2>Judul Bagian</h2>\n<p>Tulis kode HTML aman di sini...</p>'
                    }
                  />
                )}
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {editorMode === 'visual'
                    ? 'Mode Visual (WYSIWYG): cocok untuk penyuntingan cepat tanpa menulis tag atau sintaks.'
                    : `Mode Code (${contentFormat === 'auto' ? `Auto · ${detectedFormat.toUpperCase()}` : contentFormat.toUpperCase()}): sorotan warna sintaksis otomatis untuk HTML, Markdown, LaTeX ($...$ / $$...$$), XML, SVG, YAML, JSON, CSS, dan JS. Klik Pratinjau untuk melihat hasil render (atau Visual khusus format markup).`}
                </p>
              </div>

              {showPreview && (
                <div className="bg-muted/20 p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-chart-3">
                      <Eye className="size-3.5" />
                      Pratinjau Laman Publik
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">/{liveSlug}</span>
                  </div>
                  <div className="max-h-[420px] overflow-y-auto rounded-xl border border-border bg-card p-5">
                    <h1 className="text-xl font-bold text-foreground">{title || 'Judul Halaman'}</h1>
                    {excerpt && <p className="mt-1 text-xs text-muted-foreground">{excerpt}</p>}
                    <hr className="my-3 border-border" />
                    <SafeHtmlRenderer html={content} format={editorMode === 'visual' ? 'html' : contentFormat} />
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right Inspector Sidebar */}
        <div className="space-y-4">
          {/* Layout Usage Info */}
          <Card className="overflow-hidden border-chart-3/30 bg-card">
            <div className="border-b border-chart-3/20 bg-chart-3/10 px-4 py-2.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <Sparkles className="size-3.5 text-chart-3" />
                Keterkaitan Beranda
              </p>
            </div>
            <div className="p-4 text-xs">
              {initialData?.layout_usages && initialData.layout_usages.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-muted-foreground">Halaman ini sedang dipakai di Layout Page:</p>
                  <ul className="space-y-1 pt-1">
                    {initialData.layout_usages.map((u, idx) => (
                      <li key={idx} className="rounded-lg border border-chart-4/35 bg-chart-4/10 px-2.5 py-1.5 font-medium text-foreground">
                        {u}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  Belum ditautkan ke tombol atau blok di menu <strong>Layout Page</strong>. Setelah dipublikasikan,
                  halaman ini bisa langsung dipilih sebagai target tombol di beranda.
                </p>
              )}
            </div>
          </Card>

          {/* Template & Visibility */}
          <Card className="overflow-hidden border-border bg-card">
            <div className="border-b border-border bg-muted/40 px-4 py-2.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <LayoutTemplate className="size-3.5 text-chart-3" />
                Template &amp; Tampilan
              </p>
            </div>
            <div className="space-y-3.5 p-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Lebar Halaman</Label>
                <Select value={template} onValueChange={(v) => setTemplate(v as any)}>
                  <SelectTrigger className="h-9 bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="centered">Centered (Artikel · max-w-3xl)</SelectItem>
                    <SelectItem value="default">Default (Standar · max-w-4xl)</SelectItem>
                    <SelectItem value="full-width">Full Width (Lebar · max-w-6xl)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-foreground">Tampilkan di Footer</p>
                  <p className="text-[11px] text-muted-foreground">Sertakan di daftar tautan informasi footer.</p>
                </div>
                <input
                  type="checkbox"
                  checked={showInFooter}
                  onChange={(e) => setShowInFooter(e.target.checked)}
                  className="size-4 accent-emerald-700"
                />
              </label>

              <div className="space-y-1.5">
                <Label htmlFor="cp-excerpt" className="text-xs font-medium text-foreground">
                  Ringkasan Singkat (Excerpt)
                </Label>
                <textarea
                  id="cp-excerpt"
                  rows={2}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="Ringkasan pendek yang tampil di kartu Layout Page..."
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-chart-3/40"
                />
              </div>
            </div>
          </Card>

          {/* SEO & Google Snippet Preview */}
          <Card className="overflow-hidden border-border bg-card">
            <div className="border-b border-border bg-muted/40 px-4 py-2.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <Search className="size-3.5 text-chart-3" />
                SEO &amp; Metadata
              </p>
            </div>
            <div className="space-y-3 p-4">
              <div className="space-y-1.5">
                <Label htmlFor="cp-meta-title" className="text-xs font-medium text-foreground">
                  Meta Title
                </Label>
                <Input
                  id="cp-meta-title"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder={title || 'Judul SEO'}
                  className="h-9 bg-background text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-meta-desc" className="text-xs font-medium text-foreground">
                  Meta Description
                </Label>
                <textarea
                  id="cp-meta-desc"
                  rows={3}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder="Deskripsi singkat halaman untuk mesin pencari..."
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-chart-3/40"
                />
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Simulasi Hasil Pencarian
                </p>
                <p className="truncate text-[11px] text-chart-3">domain.id/{liveSlug}</p>
                <p className="truncate text-xs font-semibold text-chart-2">
                  {metaTitle || title || 'Judul Halaman Arkanin'}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                  {metaDescription || excerpt || 'Ringkasan halaman akan muncul di sini saat diindeks mesin pencari.'}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Insert Link / Image Dialog */}
      <Dialog open={insertDialog !== null} onOpenChange={(open) => !open && setInsertDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{insertDialog === 'link' ? 'Sisipkan Tautan' : 'Sisipkan Gambar (URL)'}</DialogTitle>
            <DialogDescription>
              {insertDialog === 'link'
                ? 'Masukkan URL tujuan (contoh: /programs atau https://...) dan teks tautan.'
                : 'Masukkan URL gambar publik (https:// atau /images/...) dan teks alternatif.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">{insertDialog === 'link' ? 'URL Tujuan' : 'URL Gambar'}</Label>
              <Input
                value={insertUrl}
                onChange={(e) => setInsertUrl(e.target.value)}
                placeholder={insertDialog === 'link' ? '/programs' : 'https://...'}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{insertDialog === 'link' ? 'Teks Tautan' : 'Alt Text (Deskripsi)'}</Label>
              <Input
                value={insertLabel}
                onChange={(e) => setInsertLabel(e.target.value)}
                placeholder={insertDialog === 'link' ? 'Lihat Program' : 'Ilustrasi halaman'}
                className="h-9 text-xs"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setInsertDialog(null)}>
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmInsert}
              className="bg-chart-3 text-white hover:bg-chart-3/90 dark:text-slate-950"
            >
              Sisipkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
