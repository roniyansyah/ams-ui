'use client';

import React, { useMemo, useRef } from 'react';
import { cn } from '@/lib/utils';

export type CodeHighlightLang =
  | 'auto'
  | 'html'
  | 'markdown'
  | 'latex'
  | 'xml'
  | 'svg'
  | 'yaml'
  | 'json'
  | 'css'
  | 'js';

export function detectCodeLanguage(raw: string): Exclude<CodeHighlightLang, 'auto'> {
  const s = String(raw || '').trim();
  if (!s) return 'html';
  // Strong SVG / XML signals
  if (/^\s*<svg\b/i.test(s) || /<\/svg>/i.test(s)) return 'svg';
  if (/^\s*<\?xml\b/i.test(s)) return 'xml';
  // Strong JSON signals
  if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
    try {
      JSON.parse(s);
      return 'json';
    } catch {
      if (/"[^"]+"\s*:/.test(s)) return 'json';
    }
  }
  // Strong LaTeX signals
  if (/\$\$[\s\S]+?\$\$|\\(frac|sqrt|sum|int|prod|lim|begin|end|section|subsection|textbf|textit|alpha|beta|gamma|sigma|theta|pi|bar|hat)\b/.test(s)) {
    // Mixed Markdown + LaTeX: if markdown headings/bold are dominant, prefer markdown highlighting (which also highlights math!)
    if (/^#{1,6}\s+\S/m.test(s) || /\*\*[^*]+\*\*/.test(s)) {
      return 'markdown';
    }
    return 'latex';
  }
  // Strong HTML signals
  if (/^\s*<(h[1-6]|p|div|section|ul|ol|li|blockquote|table|hr|img|a|article|header|footer|span|strong|em)\b/i.test(s) || /<\/[a-z][a-z0-9-]*>/i.test(s)) {
    return 'html';
  }
  // Markdown signals
  if (/^(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|```|---)/m.test(s) || /\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\$[^$\n]+\$/.test(s)) {
    return 'markdown';
  }
  // YAML signals
  if (/^[a-zA-Z_][a-zA-Z0-9_-]*\s*:\s+/m.test(s) && !/[{};]/.test(s)) {
    return 'yaml';
  }
  return 'html';
}

type TokenPart = { text: string; cls?: string };

function tokenizeHtml(src: string): TokenPart[] {
  const parts: TokenPart[] = [];
  const regex = /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][a-zA-Z0-9-]*)|(\s+[a-zA-Z_:][a-zA-Z0-9_.:-]*)(=)("[^"]*"|'[^']*')?|(\/?>)|(&[a-zA-Z0-9#]+;)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(src)) !== null) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index) });
    if (m[1]) parts.push({ text: m[1], cls: 'text-slate-500 italic' });
    else if (m[2]) parts.push({ text: m[2], cls: 'text-sky-400 font-semibold' });
    else if (m[3]) {
      parts.push({ text: m[3], cls: 'text-amber-300' });
      if (m[4]) parts.push({ text: m[4], cls: 'text-slate-400' });
      if (m[5]) parts.push({ text: m[5], cls: 'text-emerald-300' });
    } else if (m[6]) parts.push({ text: m[6], cls: 'text-sky-400' });
    else if (m[7]) parts.push({ text: m[7], cls: 'text-fuchsia-300' });
    last = regex.lastIndex;
  }
  if (last < src.length) parts.push({ text: src.slice(last) });
  return parts;
}

function tokenizeLatexOrMath(src: string): TokenPart[] {
  const parts: TokenPart[] = [];
  const regex = /(%[^\n]*)|(\\[a-zA-Z@]+|\\[{}$%&#_])|([{}])|([\^_])|(\b\d+(?:\.\d+)?\b)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(src)) !== null) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index) });
    if (m[1]) parts.push({ text: m[1], cls: 'text-slate-500 italic' });
    else if (m[2]) parts.push({ text: m[2], cls: 'text-amber-300 font-semibold' });
    else if (m[3]) parts.push({ text: m[3], cls: 'text-sky-300' });
    else if (m[4]) parts.push({ text: m[4], cls: 'text-pink-400 font-bold' });
    else if (m[5]) parts.push({ text: m[5], cls: 'text-emerald-300' });
    last = regex.lastIndex;
  }
  if (last < src.length) parts.push({ text: src.slice(last) });
  return parts;
}

function tokenizeMarkdown(src: string): TokenPart[] {
  const parts: TokenPart[] = [];
  const regex = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)|(```[\s\S]*?```|`[^`\n]+`)|(^#{1,6}[^\n]*)|(^>\s[^\n]*)|(\*\*[^*\n]+\*\*|__[^_\n]+__)|(\*[^*\n]+\*)|(!?\[[^\]]+\]\([^)]+\))|(^[-*+]\s|^\d+\.\s)/gm;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(src)) !== null) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index) });
    if (m[1]) {
      // Embedded LaTeX math inside Markdown!
      parts.push({ text: m[1], cls: 'text-amber-300 font-semibold bg-amber-500/10 rounded px-0.5' });
    } else if (m[2]) parts.push({ text: m[2], cls: 'text-emerald-300 bg-emerald-500/10 rounded px-0.5' });
    else if (m[3]) parts.push({ text: m[3], cls: 'text-sky-300 font-bold' });
    else if (m[4]) parts.push({ text: m[4], cls: 'text-teal-300 italic' });
    else if (m[5]) parts.push({ text: m[5], cls: 'text-slate-100 font-bold' });
    else if (m[6]) parts.push({ text: m[6], cls: 'text-purple-300 italic' });
    else if (m[7]) parts.push({ text: m[7], cls: 'text-cyan-300 underline' });
    else if (m[8]) parts.push({ text: m[8], cls: 'text-pink-400 font-bold' });
    last = regex.lastIndex;
  }
  if (last < src.length) parts.push({ text: src.slice(last) });
  return parts;
}

function tokenizeCss(src: string): TokenPart[] {
  const parts: TokenPart[] = [];
  const regex = /(\/\*[\s\S]*?\*\/)|([.#]?[a-zA-Z_-][a-zA-Z0-9_.,:\s>+~#()-]*)(?=\s*\{)|([a-z-]+)(?=\s*:)|(#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms)?\b)|([{};:])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(src)) !== null) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index) });
    if (m[1]) parts.push({ text: m[1], cls: 'text-slate-500 italic' });
    else if (m[2]) parts.push({ text: m[2], cls: 'text-amber-300 font-semibold' });
    else if (m[3]) parts.push({ text: m[3], cls: 'text-sky-300' });
    else if (m[4]) parts.push({ text: m[4], cls: 'text-emerald-300' });
    else if (m[5]) parts.push({ text: m[5], cls: 'text-slate-400' });
    last = regex.lastIndex;
  }
  if (last < src.length) parts.push({ text: src.slice(last) });
  return parts;
}

function tokenizeJs(src: string): TokenPart[] {
  const parts: TokenPart[] = [];
  const regex = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b(?:const|let|var|function|return|if|else|for|while|switch|case|break|continue|new|try|catch|true|false|null|undefined|async|await|document|window|Math|Array|Object)\b)|(\b\d+(?:\.\d+)?\b)|(\b[a-zA-Z_$][a-zA-Z0-9_$]*(?=\())/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(src)) !== null) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index) });
    if (m[1]) parts.push({ text: m[1], cls: 'text-slate-500 italic' });
    else if (m[2]) parts.push({ text: m[2], cls: 'text-emerald-300' });
    else if (m[3]) parts.push({ text: m[3], cls: 'text-fuchsia-300 font-semibold' });
    else if (m[4]) parts.push({ text: m[4], cls: 'text-amber-300' });
    else if (m[5]) parts.push({ text: m[5], cls: 'text-sky-300' });
    last = regex.lastIndex;
  }
  if (last < src.length) parts.push({ text: src.slice(last) });
  return parts;
}

function tokenizeYaml(src: string): TokenPart[] {
  const parts: TokenPart[] = [];
  const regex = /(#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(^[ \t]*- )|([a-zA-Z_][a-zA-Z0-9_.-]*(?=\s*:))|(\b(?:true|false|null|yes|no)\b)|(\b\d+(?:\.\d+)?\b)|(:)/gm;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(src)) !== null) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index) });
    if (m[1]) parts.push({ text: m[1], cls: 'text-slate-500 italic' });
    else if (m[2]) parts.push({ text: m[2], cls: 'text-emerald-300' });
    else if (m[3]) parts.push({ text: m[3], cls: 'text-pink-400 font-bold' });
    else if (m[4]) parts.push({ text: m[4], cls: 'text-sky-300 font-semibold' });
    else if (m[5]) parts.push({ text: m[5], cls: 'text-fuchsia-300 font-semibold' });
    else if (m[6]) parts.push({ text: m[6], cls: 'text-amber-300' });
    else if (m[7]) parts.push({ text: m[7], cls: 'text-slate-400' });
    last = regex.lastIndex;
  }
  if (last < src.length) parts.push({ text: src.slice(last) });
  return parts;
}

function tokenizeJson(src: string): TokenPart[] {
  const parts: TokenPart[] = [];
  const regex = /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|([{}[\],:])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(src)) !== null) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index) });
    if (m[1]) parts.push({ text: m[1], cls: 'text-sky-300 font-semibold' });
    else if (m[2]) parts.push({ text: m[2], cls: 'text-emerald-300' });
    else if (m[3]) parts.push({ text: m[3], cls: 'text-fuchsia-300 font-semibold' });
    else if (m[4]) parts.push({ text: m[4], cls: 'text-amber-300' });
    else if (m[5]) parts.push({ text: m[5], cls: 'text-slate-400' });
    last = regex.lastIndex;
  }
  if (last < src.length) parts.push({ text: src.slice(last) });
  return parts;
}

function highlightCode(src: string, lang: Exclude<CodeHighlightLang, 'auto'>): TokenPart[] {
  if (lang === 'markdown') return tokenizeMarkdown(src);
  if (lang === 'latex') return tokenizeLatexOrMath(src);
  if (lang === 'yaml') return tokenizeYaml(src);
  if (lang === 'json') return tokenizeJson(src);
  if (lang === 'css') return tokenizeCss(src);
  if (lang === 'js') return tokenizeJs(src);
  return tokenizeHtml(src);
}

interface SyntaxCodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language?: CodeHighlightLang;
  placeholder?: string;
  minHeightClass?: string;
  className?: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export function SyntaxCodeEditor({
  value,
  onChange,
  language = 'auto',
  placeholder,
  minHeightClass = 'min-h-[340px]',
  className,
  textareaRef,
}: SyntaxCodeEditorProps) {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const ref = textareaRef || internalRef;

  const resolvedLang = useMemo(
    () => (language === 'auto' ? detectCodeLanguage(value) : language),
    [language, value]
  );

  const tokens = useMemo(() => highlightCode(value || '', resolvedLang), [value, resolvedLang]);

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (preRef.current) {
      preRef.current.scrollTop = e.currentTarget.scrollTop;
      preRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  };

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 font-mono text-xs leading-relaxed shadow-inner',
        minHeightClass,
        className
      )}
    >
      {/* Highlighted Code Layer */}
      <pre
        ref={preRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none m-0 h-full w-full overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-slate-200',
          minHeightClass
        )}
      >
        {value ? (
          tokens.map((tok, i) => (
            <span key={i} className={tok.cls}>
              {tok.text}
            </span>
          ))
        ) : (
          <span className="text-slate-600">{placeholder || ''}</span>
        )}
        {/* Keep trailing newline visible */}
        {value.endsWith('\n') ? '\n' : ''}
      </pre>

      {/* Transparent Input Layer */}
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={handleScroll}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        placeholder=""
        className={cn(
          'absolute inset-0 h-full w-full resize-none overflow-auto bg-transparent p-4 font-mono text-xs leading-relaxed text-transparent caret-emerald-300 outline-none selection:bg-sky-500/35 selection:text-transparent',
          minHeightClass
        )}
      />

      {/* Subtle Language Badge */}
      <span className="pointer-events-none absolute bottom-2 right-2.5 rounded-md border border-slate-700 bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {language === 'auto' ? `auto · ${resolvedLang}` : resolvedLang}
      </span>
    </div>
  );
}
