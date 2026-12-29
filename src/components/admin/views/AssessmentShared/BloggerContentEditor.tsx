'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Code2,
  Eye,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Sigma,
  Underline,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SyntaxCodeEditor } from '@/components/ui/syntax-code-editor';
import { SafeHtmlRenderer, type ContentFormat } from '@/lib/safe-html';
import { cn } from '@/lib/utils';

interface BloggerContentEditorProps {
  value: string;
  onChange: (value: string) => void;
  format: ContentFormat;
  onFormatChange: (format: ContentFormat) => void;
  label?: string;
  placeholder?: string;
  minHeightClass?: string;
  accent?: 'chart-2' | 'chart-3';
  defaultShowPreview?: boolean;
}

const SNIPPETS = [
  { label: 'Subjudul', text: '\n## Subjudul\n' },
  { label: 'Tebal', text: '**teks tebal**' },
  { label: 'Miring', text: '*teks miring*' },
  { label: 'Daftar', text: '\n- Poin 1\n- Poin 2\n' },
  { label: 'Rumus Sebaris', text: '$a^2 + b^2 = c^2$' },
  { label: 'Rumus Blok', text: '\n$$\n\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$\n' },
  { label: 'Kutipan', text: '\n> Catatan penting atau kutipan...\n' },
];

export function BloggerContentEditor({
  value,
  onChange,
  format,
  onFormatChange,
  label,
  placeholder = 'Tulis teks, format Markdown, atau rumus LaTeX ($...$ / $$...$$)...',
  minHeightClass = 'min-h-[180px]',
  accent = 'chart-2',
  defaultShowPreview = false,
}: BloggerContentEditorProps) {
  const [mode, setMode] = useState<'code' | 'visual'>('code');
  const [showPreview, setShowPreview] = useState(defaultShowPreview);
  const visualRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLTextAreaElement | null>(null);
  const isUpdatingVisual = useRef(false);

  const safeFormat: ContentFormat =
    format === 'html' || format === 'markdown' || format === 'latex' || format === 'auto'
      ? format
      : 'markdown';

  useEffect(() => {
    if (mode === 'visual' && visualRef.current && !isUpdatingVisual.current) {
      if (visualRef.current.innerHTML !== value) {
        visualRef.current.innerHTML = value || '';
      }
    }
    isUpdatingVisual.current = false;
  }, [mode, value]);

  const insertSnippetAtCursor = (snippet: string) => {
    const el = codeRef.current;
    if (!el) {
      onChange(`${value}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = `${value.slice(0, start)}${snippet}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const execVisual = (command: string, val?: string) => {
    if (!visualRef.current) return;
    visualRef.current.focus();
    document.execCommand(command, false, val);
    isUpdatingVisual.current = true;
    onChange(visualRef.current.innerHTML);
  };

  const handleVisualSwitch = () => {
    if (mode === 'visual') return;
    setMode('visual');
    // Only auto-switch format to HTML if user actively edits inside visual mode
  };

  const accentActiveBtn =
    accent === 'chart-2'
      ? 'bg-chart-2 text-white shadow-sm'
      : 'bg-chart-3 text-white shadow-sm';
  const accentText = accent === 'chart-2' ? 'text-chart-2' : 'text-chart-3';

  return (
    <div className="space-y-1.5">
      {label && <p className="text-xs font-semibold text-foreground">{label}</p>}

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {/* Top Editor Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-2.5 py-2">
          <div className="flex items-center gap-1 rounded-md bg-background p-0.5 border border-border">
            <button
              type="button"
              onClick={handleVisualSwitch}
              className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors',
                mode === 'visual' ? accentActiveBtn : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Visual
            </button>
            <button
              type="button"
              onClick={() => setMode('code')}
              className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors',
                mode === 'code' ? accentActiveBtn : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Code2 className="size-3.5" />
              Code
            </button>
          </div>

          <div className="flex items-center gap-2">
            {mode === 'code' && (
              <Select
                value={safeFormat}
                onValueChange={(v) => onFormatChange(v as ContentFormat)}
              >
                <SelectTrigger className="h-7 w-[122px] bg-background text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto Deteksi</SelectItem>
                  <SelectItem value="markdown">Markdown</SelectItem>
                  <SelectItem value="latex">LaTeX (TeX)</SelectItem>
                  <SelectItem value="html">HTML</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Button
              type="button"
              variant={showPreview ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setShowPreview((p) => !p)}
              className="h-7 gap-1 px-2.5 text-xs"
            >
              <Eye className="size-3.5" />
              Pratinjau
            </Button>
          </div>
        </div>

        {/* Contextual Toolbar */}
        {mode === 'visual' ? (
          <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-background px-2 py-1.5">
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('formatBlock', 'h2')} title="Heading 2">
              <Heading2 className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('formatBlock', 'h3')} title="Heading 3">
              <Heading3 className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('bold')} title="Tebal">
              <Bold className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('italic')} title="Miring">
              <Italic className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('underline')} title="Garis Bawah">
              <Underline className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('insertUnorderedList')} title="Daftar Poin">
              <List className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('insertOrderedList')} title="Daftar Angka">
              <ListOrdered className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('formatBlock', 'blockquote')} title="Kutipan">
              <Quote className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => execVisual('insertHorizontalRule')} title="Garis Pemisah">
              <Minus className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-7"
              onClick={() => execVisual('insertText', ' $$\\frac{a}{b}$$ ')}
              title="Sisip Rumus LaTeX"
            >
              <Sigma className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-7"
              onClick={() => {
                const url = typeof window !== 'undefined' ? window.prompt('Masukkan URL tautan (https:// atau /):') : null;
                if (url && (/^https?:\/\//i.test(url) || url.startsWith('/'))) execVisual('createLink', url);
              }}
              title="Sisip Tautan"
            >
              <Link2 className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-7"
              onClick={() => {
                const url = typeof window !== 'undefined' ? window.prompt('Masukkan URL gambar (https:// atau /):') : null;
                if (url && (/^https?:\/\//i.test(url) || url.startsWith('/'))) execVisual('insertImage', url);
              }}
              title="Sisip Gambar"
            >
              <ImageIcon className="size-3.5" />
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1 border-b border-border bg-background px-2.5 py-1.5">
            {SNIPPETS.map((sn) => (
              <button
                key={sn.label}
                type="button"
                onClick={() => insertSnippetAtCursor(sn.text)}
                className={cn(
                  'whitespace-nowrap rounded border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted',
                  sn.label.includes('Rumus') && accentText
                )}
              >
                {sn.label}
              </button>
            ))}
          </div>
        )}

        {/* Editor Surface & Optional Preview */}
        <div className={cn('grid', showPreview ? 'md:grid-cols-2' : 'grid-cols-1')}>
          <div className={cn('p-2.5', showPreview && 'border-b border-border md:border-b-0 md:border-r')}>
            {mode === 'visual' ? (
              <div
                ref={visualRef}
                contentEditable
                suppressContentEditableWarning
                onInput={(e) => {
                  isUpdatingVisual.current = true;
                  const html = e.currentTarget.innerHTML;
                  onChange(html);
                  if (safeFormat !== 'html') onFormatChange('html');
                }}
                data-placeholder={placeholder}
                className={cn(
                  minHeightClass,
                  'overflow-y-auto rounded-md border border-input bg-background p-3 text-sm leading-relaxed text-foreground outline-none focus:ring-2 focus:ring-ring/40',
                  '[&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-bold',
                  '[&_h3]:mb-1.5 [&_h3]:mt-2.5 [&_h3]:text-base [&_h3]:font-semibold',
                  '[&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5',
                  '[&_blockquote]:my-2 [&_blockquote]:rounded [&_blockquote]:bg-muted/60 [&_blockquote]:px-3 [&_blockquote]:py-1.5 [&_blockquote]:italic'
                )}
              />
            ) : (
              <SyntaxCodeEditor
                textareaRef={codeRef}
                value={value}
                onChange={onChange}
                language={safeFormat}
                minHeightClass={minHeightClass}
                placeholder={placeholder}
              />
            )}
          </div>

          {showPreview && (
            <div className="bg-muted/20 p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Pratinjau Aman
              </p>
              <div className={cn(minHeightClass, 'overflow-y-auto rounded-md border border-border bg-background p-3 text-sm')}>
                {value.trim() ? (
                  <SafeHtmlRenderer html={value} format={mode === 'visual' ? 'html' : safeFormat} />
                ) : (
                  <p className="text-xs italic text-muted-foreground">Belum ada konten untuk dipratinjau.</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
