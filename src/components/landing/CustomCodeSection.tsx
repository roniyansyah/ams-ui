'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';

interface CustomCodeSectionProps {
  id: string;
  html?: string;
  css?: string;
  js?: string;
  heightMode?: 'auto' | 'fixed';
  minHeight?: number;
  className?: string;
}

/**
 * Renders user-authored HTML + CSS + JS inside a strictly isolated sandboxed iframe
 * (allow-scripts WITHOUT allow-same-origin) so interactive widgets work while preventing
 * any access to parent cookies, storage, DOM, or authenticated APIs.
 */
export function CustomCodeSection({
  id,
  html = '',
  css = '',
  js = '',
  heightMode = 'auto',
  minHeight = 220,
  className,
}: CustomCodeSectionProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const clampedMin = Math.min(2000, Math.max(80, Number(minHeight || 220)));
  const [measuredHeight, setMeasuredHeight] = useState<number>(clampedMin);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data;
      if (!data || data.type !== 'arkanin-embed-height' || data.id !== id) return;
      const nextH = Number(data.height);
      if (Number.isFinite(nextH) && nextH > 0) {
        setMeasuredHeight(Math.min(2400, Math.max(clampedMin, Math.ceil(nextH))));
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [id, clampedMin]);

  const srcDoc = useMemo(() => {
    const safeCss = String(css || '').replace(/<\/style/gi, '<\\/style');
    const safeJs = String(js || '').replace(/<\/script/gi, '<\\/script');
    const safeId = JSON.stringify(String(id));

    return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  :root {
    color-scheme: ${isDark ? 'dark' : 'light'};
    --bg: ${isDark ? '#111114' : '#ffffff'};
    --fg: ${isDark ? '#f4f4f1' : '#121212'};
    --muted: ${isDark ? '#a1a1aa' : '#5f5e5b'};
    --border: ${isDark ? '#27272c' : '#e8e8e6'};
    --accent: ${isDark ? '#d9a441' : '#946200'};
    --accent-blue: ${isDark ? '#6cb4e8' : '#1f6c9f'};
    --accent-green: ${isDark ? '#70c47a' : '#346538'};
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: transparent;
    color: var(--fg);
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.5;
  }
  a { color: var(--accent-blue); }
  ${safeCss}
</style>
</head>
<body>
${html || ''}
<script>
(function () {
  var id = ${safeId};
  function report() {
    try {
      var h = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      parent.postMessage({ type: 'arkanin-embed-height', id: id, height: h }, '*');
    } catch (e) {}
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(report).observe(document.documentElement);
  }
  window.addEventListener('load', report);
  setTimeout(report, 120);
  setTimeout(report, 500);
})();
</script>
${safeJs ? `<script>\ntry {\n${safeJs}\n} catch (e) { console.warn('[CustomSection]', e.message); }\n</script>` : ''}
</body>
</html>`;
  }, [id, html, css, js, isDark]);

  const frameHeight = heightMode === 'fixed' ? clampedMin : measuredHeight;

  return (
    <section className={className}>
      <iframe
        ref={iframeRef}
        title={`Custom Section ${id}`}
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
        srcDoc={srcDoc}
        style={{ height: `${frameHeight}px` }}
        className="block w-full overflow-hidden border-0 bg-transparent transition-[height] duration-150"
      />
    </section>
  );
}
