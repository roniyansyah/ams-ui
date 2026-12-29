'use client';

import React from 'react';

export type ContentFormat =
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

const PLAIN_CODE_FORMATS = new Set<ContentFormat>(['xml', 'svg', 'yaml', 'json', 'css', 'js']);

const ALLOWED_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr',
  'strong', 'b', 'em', 'i', 'u', 's', 'mark', 'small', 'sub', 'sup',
  'a', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre',
  'img', 'div', 'span', 'section',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);
const DROP_WITH_CONTENT_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'noscript']);

export function sanitizeSafeUrl(raw: string | null | undefined, fallback = '#'): string {
  const val = String(raw || '').trim();
  if (!val) return fallback;
  const lower = val.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
    return fallback;
  }
  if (val.startsWith('/') && !val.startsWith('//')) return val;
  if (val.startsWith('#')) return val;
  if (/^https?:\/\//i.test(val) || /^mailto:/i.test(val) || /^tel:/i.test(val)) return val;
  return fallback;
}

export function stripDangerousHtml(raw: string): string {
  let html = String(raw || '');
  html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  html = html.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  html = html.replace(/<(iframe|object|embed|form|svg|math|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  html = html.replace(/<(iframe|object|embed|form|svg|math|noscript|input|button|meta|link|base)\b[^>]*\/?>/gi, '');
  html = html.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  html = html.replace(/\b(href|src)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, (_match, attr, _full, q1, q2, unq) => {
    const val = String(q1 ?? q2 ?? unq ?? '');
    return `${attr}="${sanitizeSafeUrl(val, '#').replace(/"/g, '&quot;')}"`;
  });
  return html;
}

export function detectContentFormat(raw: string): Exclude<ContentFormat, 'auto'> {
  const s = String(raw || '').trim();
  if (!s) return 'html';
  if (/<\/(h[1-6]|p|div|section|ul|ol|li|blockquote|table)>/i.test(s) || /^<(h[1-6]|p|div|section|ul|ol|hr|img)\b/i.test(s)) {
    return 'html';
  }
  if (/\\(section|subsection|begin\{document\}|textbf|textit|frac|sqrt|sum|int)\b/.test(s) && !/^#{1,6}\s/m.test(s)) {
    return 'latex';
  }
  if (/^(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|```|---)/m.test(s) || /\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\$\$[\s\S]+?\$\$|\$[^$\n]+\$/.test(s)) {
    return 'markdown';
  }
  return 'html';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function markdownToSafeHtml(raw: string): string {
  let src = String(raw || '').replace(/\r\n/g, '\n');

  // Protect fenced code blocks first
  const codeBlocks: string[] = [];
  src = src.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, (_m, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${escapeHtml(String(code || '').trimEnd())}</code></pre>`);
    return `\n@@CODEBLOCK_${idx}@@\n`;
  });

  // Protect display math $$...$$ so markdown rules don't scramble underscores/asterisks
  const mathBlocks: string[] = [];
  src = src.replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr) => {
    const idx = mathBlocks.length;
    mathBlocks.push(`$$${expr}$$`);
    return `\n@@MATHBLOCK_${idx}@@\n`;
  });

  const formatInline = (line: string): string => {
    // Protect inline math $...$
    const inlineMath: string[] = [];
    let out = line.replace(/\$([^$\n]+)\$/g, (_m, expr) => {
      const idx = inlineMath.length;
      inlineMath.push(`$${expr}$`);
      return `@@IMATH_${idx}@@`;
    });

    out = escapeHtml(out);
    out = out.replace(/`([^`\n]+)`/g, (_m, c) => `<code>${c}</code>`);
    out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt, url) => {
      const safe = sanitizeSafeUrl(url, '');
      return safe && safe !== '#' ? `<img src="${safe}" alt="${alt}" />` : '';
    });
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, url) => {
      const safe = sanitizeSafeUrl(url, '#');
      return `<a href="${safe}">${label}</a>`;
    });
    out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    out = out.replace(/~~([^~\n]+)~~/g, '<s>$1</s>');

    out = out.replace(/@@IMATH_(\d+)@@/g, (_m, i) => inlineMath[Number(i)] || '');
    return out;
  };

  const lines = src.split('\n');
  const htmlOut: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      htmlOut.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      htmlOut.push('</ol>');
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }
    if (/^@@CODEBLOCK_\d+@@$/.test(trimmed)) {
      closeLists();
      const idx = Number(trimmed.match(/\d+/)?.[0] ?? 0);
      htmlOut.push(codeBlocks[idx] || '');
      continue;
    }
    if (/^@@MATHBLOCK_\d+@@$/.test(trimmed)) {
      closeLists();
      const idx = Number(trimmed.match(/\d+/)?.[0] ?? 0);
      htmlOut.push(`<p>${mathBlocks[idx] || ''}</p>`);
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      closeLists();
      htmlOut.push('<hr />');
      continue;
    }
    const hMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (hMatch) {
      closeLists();
      const level = hMatch[1].length;
      htmlOut.push(`<h${level}>${formatInline(hMatch[2])}</h${level}>`);
      continue;
    }
    if (/^>\s+/.test(trimmed)) {
      closeLists();
      htmlOut.push(`<blockquote>${formatInline(trimmed.replace(/^>\s+/, ''))}</blockquote>`);
      continue;
    }
    const ulMatch = trimmed.match(/^[-*+]\s+(.*)$/);
    if (ulMatch) {
      if (inOl) {
        htmlOut.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        htmlOut.push('<ul>');
        inUl = true;
      }
      htmlOut.push(`<li>${formatInline(ulMatch[1])}</li>`);
      continue;
    }
    const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) {
        htmlOut.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        htmlOut.push('<ol>');
        inOl = true;
      }
      htmlOut.push(`<li>${formatInline(olMatch[1])}</li>`);
      continue;
    }
    closeLists();
    htmlOut.push(`<p>${formatInline(trimmed)}</p>`);
  }
  closeLists();

  return stripDangerousHtml(htmlOut.join('\n'));
}

export function latexDocToSafeHtml(raw: string): string {
  let s = String(raw || '').replace(/\r\n/g, '\n');
  s = s.replace(/%[^\n]*/g, '');
  s = s.replace(/\\section\*?\{([^}]*)\}/g, '\n<h2>$1</h2>\n');
  s = s.replace(/\\subsection\*?\{([^}]*)\}/g, '\n<h3>$1</h3>\n');
  s = s.replace(/\\subsubsection\*?\{([^}]*)\}/g, '\n<h4>$1</h4>\n');
  s = s.replace(/\\textbf\{([^}]*)\}/g, '<strong>$1</strong>');
  s = s.replace(/\\textit\{([^}]*)\}/g, '<em>$1</em>');
  s = s.replace(/\\emph\{([^}]*)\}/g, '<em>$1</em>');
  s = s.replace(/\\underline\{([^}]*)\}/g, '<u>$1</u>');
  s = s.replace(/\\begin\{itemize\}/g, '<ul>');
  s = s.replace(/\\end\{itemize\}/g, '</ul>');
  s = s.replace(/\\begin\{enumerate\}/g, '<ol>');
  s = s.replace(/\\end\{enumerate\}/g, '</ol>');
  s = s.replace(/\\item\s+([^\n]+)/g, '<li>$1</li>');
  s = s.replace(/\\begin\{quote\}([\s\S]*?)\\end\{quote\}/g, '<blockquote>$1</blockquote>');
  s = s.replace(/\\begin\{equation\*?\}([\s\S]*?)\\end\{equation\*?\}/g, '\n<p>$$$1$$</p>\n');
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, '\n<p>$$$1$$</p>\n');
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$');

  // Wrap bare paragraphs
  const blocks = s
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => (/^<(h[1-6]|ul|ol|blockquote|p|hr|div)/i.test(b) ? b : `<p>${b}</p>`));
  return stripDangerousHtml(blocks.join('\n'));
}

// ---- Lightweight Zero-Dependency Safe LaTeX Math Renderer ----
const LATEX_SYMBOLS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ',
  lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Sigma: 'Σ', Phi: 'Φ', Omega: 'Ω',
  sum: '∑', prod: '∏', int: '∫', infty: '∞', partial: '∂', nabla: '∇',
  times: '×', div: '÷', cdot: '·', pm: '±', mp: '∓',
  le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡',
  to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', leftrightarrow: '↔',
  in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩', forall: '∀', exists: '∃',
  lim: 'lim', sin: 'sin', cos: 'cos', tan: 'tan', log: 'log', ln: 'ln',
  quad: '  ', qquad: '    ',
};

function readBalancedBrace(src: string, startIdx: number): [string, number] {
  if (src[startIdx] !== '{') {
    return [src[startIdx] || '', startIdx + 1];
  }
  let depth = 0;
  let i = startIdx;
  while (i < src.length) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return [src.slice(startIdx + 1, i), i + 1];
    }
    i++;
  }
  return [src.slice(startIdx + 1), src.length];
}

function renderLatexNodes(expr: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let idx = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (ch === '\\') {
      const cmdMatch = expr.slice(i + 1).match(/^([a-zA-Z]+|[{}$%&#_ ])/);
      if (!cmdMatch) {
        nodes.push(ch);
        i++;
        continue;
      }
      const cmd = cmdMatch[1];
      i += 1 + cmd.length;

      if (cmd === 'frac') {
        while (expr[i] === ' ') i++;
        const [num, afterNum] = readBalancedBrace(expr, i);
        i = afterNum;
        while (expr[i] === ' ') i++;
        const [den, afterDen] = readBalancedBrace(expr, i);
        i = afterDen;
        nodes.push(
          <span key={`${keyPrefix}-f-${idx++}`} className="mx-1 inline-flex flex-col items-center align-middle leading-tight">
            <span className="border-b border-current px-1 pb-0.5 text-[0.85em]">
              {renderLatexNodes(num, `${keyPrefix}-fn-${idx}`)}
            </span>
            <span className="px-1 pt-0.5 text-[0.85em]">
              {renderLatexNodes(den, `${keyPrefix}-fd-${idx}`)}
            </span>
          </span>
        );
        continue;
      }

      if (cmd === 'sqrt') {
        while (expr[i] === ' ') i++;
        const [inner, afterInner] = readBalancedBrace(expr, i);
        i = afterInner;
        nodes.push(
          <span key={`${keyPrefix}-sq-${idx++}`} className="inline-flex items-baseline">
            <span className="mr-0.5 text-[1.05em] font-light">√</span>
            <span className="border-t border-current px-0.5">{renderLatexNodes(inner, `${keyPrefix}-sqi-${idx}`)}</span>
          </span>
        );
        continue;
      }

      if (cmd === 'bar') {
        while (expr[i] === ' ') i++;
        const [inner, afterInner] = readBalancedBrace(expr, i);
        i = afterInner;
        nodes.push(
          <span key={`${keyPrefix}-bar-${idx++}`} className="border-t border-current px-[1px]">
            {renderLatexNodes(inner, `${keyPrefix}-bi-${idx}`)}
          </span>
        );
        continue;
      }

      if (cmd === 'text' || cmd === 'textrm' || cmd === 'mathrm') {
        while (expr[i] === ' ') i++;
        const [inner, afterInner] = readBalancedBrace(expr, i);
        i = afterInner;
        nodes.push(
          <span key={`${keyPrefix}-txt-${idx++}`} className="font-sans not-italic">
            {inner}
          </span>
        );
        continue;
      }

      if (cmd === 'textbf') {
        while (expr[i] === ' ') i++;
        const [inner, afterInner] = readBalancedBrace(expr, i);
        i = afterInner;
        nodes.push(
          <strong key={`${keyPrefix}-bf-${idx++}`} className="font-bold not-italic">
            {renderLatexNodes(inner, `${keyPrefix}-bfi-${idx}`)}
          </strong>
        );
        continue;
      }

      if (LATEX_SYMBOLS[cmd]) {
        const sym = LATEX_SYMBOLS[cmd];
        const isBigOp = cmd === 'sum' || cmd === 'prod' || cmd === 'int';
        nodes.push(
          <span key={`${keyPrefix}-sym-${idx++}`} className={isBigOp ? 'mx-0.5 text-[1.25em] not-italic' : 'not-italic'}>
            {sym}
          </span>
        );
        continue;
      }

      nodes.push(cmd);
      continue;
    }

    if (ch === '^' || ch === '_') {
      i++;
      const [sub, afterSub] = readBalancedBrace(expr, i);
      i = afterSub;
      if (ch === '^') {
        nodes.push(
          <sup key={`${keyPrefix}-sup-${idx++}`} className="ml-[1px] text-[0.72em]">
            {renderLatexNodes(sub, `${keyPrefix}-supi-${idx}`)}
          </sup>
        );
      } else {
        nodes.push(
          <sub key={`${keyPrefix}-sub-${idx++}`} className="ml-[1px] text-[0.72em]">
            {renderLatexNodes(sub, `${keyPrefix}-subi-${idx}`)}
          </sub>
        );
      }
      continue;
    }

    if (ch === '{' || ch === '}') {
      i++;
      continue;
    }

    nodes.push(ch);
    i++;
  }

  return nodes;
}

export function LatexFormula({ expr, display = false }: { expr: string; display?: boolean }) {
  const rendered = React.useMemo(() => renderLatexNodes(expr.trim(), display ? 'd' : 'i'), [expr, display]);
  if (display) {
    return (
      <span className="my-4 block overflow-x-auto rounded-xl border border-chart-4/30 bg-chart-4/5 px-5 py-3.5 text-center font-serif text-lg italic tracking-wide text-foreground">
        {rendered}
      </span>
    );
  }
  return (
    <span className="mx-0.5 inline-block rounded bg-chart-4/10 px-1.5 py-0.5 font-serif text-[0.98em] italic text-foreground">
      {rendered}
    </span>
  );
}

function renderTextWithMath(text: string, keyPrefix: string): React.ReactNode {
  if (!text.includes('$') && !text.includes('\\(') && !text.includes('\\[')) {
    return text;
  }
  const parts: React.ReactNode[] = [];
  const mathRegex = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = mathRegex.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(text.slice(last, m.index));
    }
    if (m[1] !== undefined || m[2] !== undefined) {
      parts.push(<LatexFormula key={`${keyPrefix}-md-${idx++}`} expr={m[1] ?? m[2] ?? ''} display />);
    } else {
      parts.push(<LatexFormula key={`${keyPrefix}-mi-${idx++}`} expr={m[3] ?? m[4] ?? ''} />);
    }
    last = mathRegex.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// ---- Safe HTML-to-React Tree Renderer ----
function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'");
}

function parseAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(attrString)) !== null) {
    const name = m[1].toLowerCase();
    if (name.startsWith('on')) continue;
    const value = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
    attrs[name] = value;
  }
  return attrs;
}

type HtmlNode =
  | { kind: 'text'; value: string }
  | { kind: 'element'; tag: string; attrs: Record<string, string>; children: HtmlNode[] };

function parseHtmlToTree(input: string): HtmlNode[] {
  const cleaned = stripDangerousHtml(input);
  const root: HtmlNode = { kind: 'element', tag: 'div', attrs: {}, children: [] };
  const stack: Array<Extract<HtmlNode, { kind: 'element' }>> = [root];

  const tokenRegex = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9-]*)([^>]*?)(\/?)>|([^<]+)/g;
  let match: RegExpExecArray | null;
  let dropDepth = 0;
  let dropTag = '';

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    const full = match[0];
    if (full.startsWith('<!--')) continue;

    if (match[4] !== undefined) {
      if (dropDepth === 0) {
        const text = decodeEntities(match[4]);
        if (text) stack[stack.length - 1].children.push({ kind: 'text', value: text });
      }
      continue;
    }

    const isClosing = full.startsWith('</');
    const tag = (match[1] || '').toLowerCase();
    const rawAttrs = match[2] || '';
    const isSelfClosing = Boolean(match[3]) || VOID_TAGS.has(tag);

    if (dropDepth > 0) {
      if (tag === dropTag) {
        if (isClosing) dropDepth--;
        else if (!isSelfClosing) dropDepth++;
      }
      continue;
    }

    if (DROP_WITH_CONTENT_TAGS.has(tag)) {
      if (!isClosing && !isSelfClosing) {
        dropDepth = 1;
        dropTag = tag;
      }
      continue;
    }

    if (!ALLOWED_TAGS.has(tag)) continue;

    if (isClosing) {
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const node: Extract<HtmlNode, { kind: 'element' }> = {
      kind: 'element',
      tag,
      attrs: parseAttributes(rawAttrs),
      children: [],
    };
    stack[stack.length - 1].children.push(node);
    if (!isSelfClosing) stack.push(node);
  }

  return root.children;
}

const TAG_CLASS_MAP: Record<string, string> = {
  h1: 'text-3xl font-bold tracking-tight text-foreground mt-6 mb-3',
  h2: 'text-2xl font-bold tracking-tight text-foreground mt-7 mb-3 pb-2 border-b border-border/70',
  h3: 'text-xl font-semibold text-foreground mt-6 mb-2',
  h4: 'text-lg font-semibold text-foreground mt-4 mb-2',
  p: 'text-[15px] leading-relaxed text-foreground/90 my-3',
  ul: 'list-disc pl-6 space-y-1.5 my-3 text-[15px] text-foreground/90',
  ol: 'list-decimal pl-6 space-y-1.5 my-3 text-[15px] text-foreground/90',
  li: 'leading-relaxed',
  blockquote: 'my-4 border-l-4 border-chart-3 bg-chart-3/10 px-4 py-3 italic text-foreground/90 rounded-r-xl',
  code: 'rounded bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground',
  pre: 'my-4 overflow-x-auto rounded-xl border border-border bg-muted/70 p-4 font-mono text-xs leading-relaxed text-foreground',
  hr: 'my-6 border-border',
  a: 'font-medium text-chart-2 underline underline-offset-4 hover:opacity-80',
  img: 'my-4 max-h-[480px] w-auto rounded-xl border border-border object-cover',
  table: 'my-4 w-full border-collapse overflow-hidden rounded-xl border border-border text-sm',
  thead: 'bg-muted/70 font-semibold',
  th: 'border border-border px-3 py-2 text-left text-foreground',
  td: 'border border-border px-3 py-2 text-foreground/90',
};

function renderNode(node: HtmlNode, key: string, insideCode = false): React.ReactNode {
  if (node.kind === 'text') {
    return insideCode ? node.value : renderTextWithMath(node.value, key);
  }

  const { tag, attrs, children } = node;
  const props: Record<string, any> = { key };
  if (TAG_CLASS_MAP[tag]) props.className = TAG_CLASS_MAP[tag];

  if (tag === 'a') {
    const safeHref = sanitizeSafeUrl(attrs.href, '#');
    props.href = safeHref;
    if (/^https?:\/\//i.test(safeHref)) {
      props.target = '_blank';
      props.rel = 'noopener noreferrer';
    }
  } else if (tag === 'img') {
    const safeSrc = sanitizeSafeUrl(attrs.src, '');
    if (!safeSrc || safeSrc === '#') return null;
    props.src = safeSrc;
    props.alt = attrs.alt || 'Gambar halaman';
    props.loading = 'lazy';
  }

  if (VOID_TAGS.has(tag)) return React.createElement(tag, props);

  const nextInsideCode = insideCode || tag === 'code' || tag === 'pre';
  return React.createElement(
    tag,
    props,
    children.map((child, idx) => renderNode(child, `${key}-${idx}`, nextInsideCode))
  );
}

export function normalizeToRenderableHtml(raw: string, format: ContentFormat = 'auto'): string {
  const detected = format === 'auto' ? detectContentFormat(raw) : format;
  if (PLAIN_CODE_FORMATS.has(detected)) {
    return `<pre><code>${escapeHtml(raw || '')}</code></pre>`;
  }
  if (detected === 'markdown') return markdownToSafeHtml(raw);
  if (detected === 'latex') return latexDocToSafeHtml(raw);
  return stripDangerousHtml(raw);
}

export function SafeHtmlRenderer({
  html,
  format = 'auto',
  className,
}: {
  html: string;
  format?: ContentFormat;
  className?: string;
}) {
  const isPlainCode = PLAIN_CODE_FORMATS.has(format);
  const nodes = React.useMemo(() => {
    if (isPlainCode) return [];
    const normalized = normalizeToRenderableHtml(html || '', format);
    return parseHtmlToTree(normalized);
  }, [html, format, isPlainCode]);

  if (!html || !html.trim()) {
    return <p className="text-sm italic text-muted-foreground">Konten halaman belum diisi.</p>;
  }

  if (isPlainCode) {
    return (
      <div className={className}>
        <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-950 text-slate-100 shadow-inner">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 py-2 text-[11px] font-mono uppercase tracking-wider text-slate-400">
            <span>{format}</span>
            <span>Kode Terformat (Aman)</span>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{html}</code>
          </pre>
        </div>
      </div>
    );
  }

  return <div className={className}>{nodes.map((node, idx) => renderNode(node, `n-${idx}`))}</div>;
}
