'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Eye, EyeOff, RotateCcw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { SafeHtmlRenderer, type ContentFormat } from '@/lib/safe-html';
import { cn } from '@/lib/utils';
import { type ContextMediaType, QUESTION_TYPE_MAP, type QuestionTypeKey } from './types';

interface QuestionInteractivePreviewProps {
  contextBody?: string | null;
  contextFormat?: ContentFormat | null;
  contextMediaUrl?: string | null;
  contextMediaType?: ContextMediaType | null;
  type: QuestionTypeKey;
  stem: string;
  stemFormat?: ContentFormat;
  payload: Record<string, any>;
  answerKey: any;
  explanation?: string | null;
  explanationFormat?: ContentFormat;
}

export function QuestionInteractivePreview({
  contextBody,
  contextFormat = 'markdown',
  contextMediaUrl,
  contextMediaType = 'text',
  type,
  stem,
  stemFormat = 'markdown',
  payload,
  answerKey,
  explanation,
  explanationFormat = 'markdown',
}: QuestionInteractivePreviewProps) {
  const [singlePick, setSinglePick] = useState<string>('');
  const [multiPick, setMultiPick] = useState<string[]>([]);
  const [catPick, setCatPick] = useState<Record<string, string>>({});
  const [shortInput, setShortInput] = useState('');
  const [pairPick, setPairPick] = useState<Record<string, string>>({});
  const [orderPick, setOrderPick] = useState<string[]>(() =>
    Array.isArray(payload?.items) ? [...payload.items.map((i: any) => i.id)].reverse() : []
  );
  const [tokenPick, setTokenPick] = useState<string[]>([]);
  const [markerPick, setMarkerPick] = useState<string[]>([]);
  const [essayInput, setEssayInput] = useState('');
  const [checked, setChecked] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  const resetAttempt = () => {
    setSinglePick('');
    setMultiPick([]);
    setCatPick({});
    setShortInput('');
    setPairPick({});
    setOrderPick(Array.isArray(payload?.items) ? [...payload.items.map((i: any) => i.id)].reverse() : []);
    setTokenPick([]);
    setMarkerPick([]);
    setEssayInput('');
    setChecked(false);
  };

  const evaluate = (): boolean | null => {
    if (type === 'single_choice') return singlePick === String(answerKey || '');
    if (type === 'mcma') {
      const target = [...(Array.isArray(answerKey) ? answerKey : [])].sort().join(',');
      return [...multiPick].sort().join(',') === target;
    }
    if (type === 'true_false') {
      if (payload.mode === 'categorize') {
        const map = answerKey?.map || {};
        return Object.keys(map).every((k) => catPick[k] === map[k]);
      }
      return singlePick === String(answerKey?.value || 'TRUE');
    }
    if (type === 'short_answer') {
      const accepted: string[] = Array.isArray(answerKey?.accepted) ? answerKey.accepted.filter(Boolean) : [];
      const cs = Boolean(payload.case_sensitive);
      const userVal = cs ? shortInput.trim() : shortInput.trim().toLowerCase();
      return accepted.some((a) => (cs ? a.trim() : a.trim().toLowerCase()) === userVal);
    }
    if (type === 'matching') {
      if (payload.mode === 'reorder') {
        const target = (Array.isArray(answerKey?.order) ? answerKey.order : []).join(',');
        return orderPick.join(',') === target;
      }
      const pairs = answerKey?.pairs || {};
      return Object.keys(pairs).every((k) => pairPick[k] === pairs[k]);
    }
    if (type === 'hotspot') {
      if (payload.mode === 'hotspot') {
        const target = [...(Array.isArray(answerKey?.marker_ids) ? answerKey.marker_ids : [])].sort().join(',');
        return [...markerPick].sort().join(',') === target;
      }
      const target = [...(Array.isArray(answerKey?.token_ids) ? answerKey.token_ids : [])].sort().join(',');
      return [...tokenPick].sort().join(',') === target;
    }
    return null; // Essay is manually graded
  };

  const result = checked ? evaluate() : null;
  const wordCount = essayInput.trim() ? essayInput.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-4">
      {/* Dynamic Context — BODY & MEDIA ONLY (never shows title) */}
      {(contextBody || contextMediaUrl) && (
        <div className="space-y-3 rounded-lg border border-chart-2/30 bg-chart-2/5 p-4">
          {contextMediaUrl && (
            <div>
              {contextMediaType === 'audio' ? (
                <audio src={contextMediaUrl} controls className="w-full" />
              ) : contextMediaType === 'video' ? (
                <video src={contextMediaUrl} controls className="max-h-56 w-full rounded bg-black/80" />
              ) : (
                <img
                  src={contextMediaUrl}
                  alt="Media wacana"
                  referrerPolicy="no-referrer"
                  className="max-h-56 w-auto rounded-md object-contain"
                />
              )}
            </div>
          )}
          {contextBody && (
            <div className="text-sm leading-relaxed text-foreground">
              <SafeHtmlRenderer html={contextBody} format={contextFormat || 'markdown'} />
            </div>
          )}
        </div>
      )}

      {/* Question Stem */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <p className="text-xs text-muted-foreground">{QUESTION_TYPE_MAP[type]?.label || type}</p>
        <div className="text-sm font-medium leading-relaxed text-foreground">
          {stem?.trim() ? (
            <SafeHtmlRenderer html={stem} format={stemFormat} />
          ) : (
            <span className="italic text-muted-foreground">(Teks pertanyaan belum diisi)</span>
          )}
        </div>

        {/* Interactive answer widget */}
        <div className="pt-2">
          {(type === 'single_choice' || type === 'mcma') && (
            <div className="space-y-2">
              {(Array.isArray(payload.options) ? payload.options : []).map((opt: any) => {
                const picked = type === 'mcma' ? multiPick.includes(opt.key) : singlePick === opt.key;
                const isKey = type === 'mcma'
                  ? (Array.isArray(answerKey) && answerKey.includes(opt.key))
                  : answerKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      if (type === 'mcma') {
                        setMultiPick((prev) =>
                          prev.includes(opt.key) ? prev.filter((x) => x !== opt.key) : [...prev, opt.key]
                        );
                      } else {
                        setSinglePick(opt.key);
                      }
                    }}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors',
                      checked && isKey
                        ? 'border-chart-3 bg-chart-3/10 text-foreground'
                        : checked && picked && !isKey
                          ? 'border-destructive bg-destructive/10 text-foreground'
                          : picked
                            ? 'border-chart-2 bg-chart-2/10 text-foreground'
                            : 'border-border bg-background hover:bg-muted/40'
                    )}
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded border border-border text-xs font-bold">
                      {opt.key}
                    </span>
                    <span className="flex-1">{opt.text || `(Opsi ${opt.key})`}</span>
                  </button>
                );
              })}
            </div>
          )}

          {type === 'true_false' && payload.mode !== 'categorize' && (
            <div className="grid max-w-sm grid-cols-2 gap-3">
              {[
                { val: 'TRUE', label: 'Benar' },
                { val: 'FALSE', label: 'Salah' },
              ].map((o) => (
                <button
                  key={o.val}
                  type="button"
                  onClick={() => setSinglePick(o.val)}
                  className={cn(
                    'rounded-lg border py-2.5 text-sm font-medium transition-colors',
                    singlePick === o.val
                      ? 'border-chart-2 bg-chart-2/10 text-chart-2'
                      : 'border-border bg-background hover:bg-muted/40'
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}

          {type === 'true_false' && payload.mode === 'categorize' && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Pernyataan</th>
                    {(payload.categories || ['Benar', 'Salah']).map((c: string) => (
                      <th key={c} className="w-24 px-2 py-2 text-center font-semibold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(payload.statements || []).map((st: any) => (
                    <tr key={st.id}>
                      <td className="px-3 py-2">{st.text}</td>
                      {(payload.categories || ['Benar', 'Salah']).map((c: string) => (
                        <td key={c} className="px-2 py-2 text-center">
                          <input
                            type="radio"
                            name={`prev-cat-${st.id}`}
                            checked={catPick[st.id] === c}
                            onChange={() => setCatPick((prev) => ({ ...prev, [st.id]: c }))}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {type === 'short_answer' && (
            <Input
              value={shortInput}
              onChange={(e) => setShortInput(e.target.value)}
              placeholder={payload.placeholder || 'Ketik jawaban Anda...'}
              className="max-w-md text-sm"
            />
          )}

          {type === 'matching' && payload.mode !== 'reorder' && (
            <div className="space-y-2">
              {(payload.left || []).map((l: any, idx: number) => (
                <div key={l.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="min-w-[140px] flex-1 font-medium">
                    {idx + 1}. {l.text}
                  </span>
                  <span className="text-muted-foreground">→</span>
                  <select
                    value={pairPick[l.id] || ''}
                    onChange={(e) => setPairPick((prev) => ({ ...prev, [l.id]: e.target.value }))}
                    className="h-9 min-w-[180px] flex-1 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="">-- Pilih pasangan --</option>
                    {(payload.right || []).map((r: any, rIdx: number) => (
                      <option key={r.id} value={r.id}>
                        {String.fromCharCode(65 + rIdx)}. {r.text}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {type === 'matching' && payload.mode === 'reorder' && (
            <div className="space-y-2">
              {(orderPick.length > 0 ? orderPick : (payload.items || []).map((i: any) => i.id)).map((id: string, idx: number) => {
                const found = (payload.items || []).find((x: any) => x.id === id);
                if (!found) return null;
                return (
                  <div key={id} className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm">
                    <span className="w-6 font-mono text-xs font-bold text-muted-foreground tabular-nums">{idx + 1}.</span>
                    <span className="flex-1">{found.text}</span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      disabled={idx === 0}
                      onClick={() => {
                        const copy = [...orderPick];
                        [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                        setOrderPick(copy);
                      }}
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      disabled={idx === orderPick.length - 1}
                      onClick={() => {
                        const copy = [...orderPick];
                        [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                        setOrderPick(copy);
                      }}
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {type === 'hotspot' && payload.mode !== 'hotspot' && (
            <div className="flex flex-wrap gap-2">
              {(payload.text_tokens || []).map((tok: any) => {
                const active = tokenPick.includes(tok.id);
                const isKey = Array.isArray(answerKey?.token_ids) && answerKey.token_ids.includes(tok.id);
                return (
                  <button
                    key={tok.id}
                    type="button"
                    onClick={() =>
                      setTokenPick((prev) =>
                        prev.includes(tok.id) ? prev.filter((id) => id !== tok.id) : [...prev, tok.id]
                      )
                    }
                    className={cn(
                      'rounded-md border px-2.5 py-1.5 text-sm font-medium transition-colors',
                      checked && isKey
                        ? 'border-chart-3 bg-chart-3 text-white'
                        : active
                          ? 'border-chart-2 bg-chart-2 text-white'
                          : 'border-border bg-background hover:bg-muted/40'
                    )}
                  >
                    {tok.text}
                  </button>
                );
              })}
            </div>
          )}

          {type === 'hotspot' && payload.mode === 'hotspot' && payload.image_url && (
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const cx = ((e.clientX - rect.left) / rect.width) * 100;
                const cy = ((e.clientY - rect.top) / rect.height) * 100;
                const hit = (payload.markers || []).find(
                  (m: any) => Math.hypot(cx - m.x, cy - m.y) <= (m.radius || 8)
                );
                if (hit) {
                  setMarkerPick((prev) =>
                    prev.includes(hit.id) ? prev.filter((id) => id !== hit.id) : [...prev, hit.id]
                  );
                }
              }}
              className="relative inline-block max-w-full cursor-pointer overflow-hidden rounded-lg border border-border"
            >
              <img
                src={payload.image_url}
                alt="Area soal Hotspot"
                referrerPolicy="no-referrer"
                className="block max-h-72 w-auto select-none"
                draggable={false}
              />
              {(payload.markers || []).map((m: any) => {
                const active = markerPick.includes(m.id);
                const isKey = Array.isArray(answerKey?.marker_ids) && answerKey.marker_ids.includes(m.id);
                return (
                  <div
                    key={m.id}
                    style={{
                      left: `${m.x}%`,
                      top: `${m.y}%`,
                      width: `${(m.radius || 8) * 2}%`,
                      height: `${(m.radius || 8) * 2}%`,
                    }}
                    className={cn(
                      'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2',
                      checked && isKey
                        ? 'border-chart-3 bg-chart-3/30'
                        : active
                          ? 'border-chart-2 bg-chart-2/30'
                          : 'border-transparent'
                    )}
                  />
                );
              })}
            </div>
          )}

          {type === 'essay' && (
            <div className="space-y-2">
              <Textarea
                value={essayInput}
                onChange={(e) => setEssayInput(e.target.value)}
                rows={4}
                placeholder="Tulis jawaban uraian simulasi di sini..."
                className="text-sm"
              />
              <p className="text-[11px] tabular-nums text-muted-foreground">
                {wordCount} kata
                {payload.min_words ? ` · minimal ${payload.min_words}` : ''}
                {payload.max_words ? ` · maksimal ${payload.max_words}` : ''}
              </p>
              {Array.isArray(payload.rubric) && payload.rubric.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs">
                  <p className="mb-1.5 font-semibold text-foreground">Rubrik Penilaian</p>
                  <ul className="space-y-1">
                    {payload.rubric.map((r: any) => (
                      <li key={r.id} className="flex justify-between gap-2 text-muted-foreground">
                        <span>{r.criterion}</span>
                        <span className="font-mono tabular-nums text-foreground">{r.max_points} poin</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Simulation Controls */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {type !== 'essay' && (
            <Button type="button" size="sm" variant="default" className="h-8 text-xs" onClick={() => setChecked(true)}>
              Uji Jawaban
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={resetAttempt}>
            <RotateCcw className="size-3.5" /> Reset Simulasi
          </Button>
          {explanation?.trim() && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 gap-1 text-xs"
              onClick={() => setShowExplanation((s) => !s)}
            >
              {showExplanation ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              {showExplanation ? 'Sembunyikan Pembahasan' : 'Lihat Pembahasan'}
            </Button>
          )}
          {result === true && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-chart-3">
              <CheckCircle2 className="size-4" /> Jawaban Benar
            </span>
          )}
          {result === false && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-destructive">
              <XCircle className="size-4" /> Belum Tepat
            </span>
          )}
        </div>

        {showExplanation && explanation?.trim() && (
          <div className="rounded-lg border border-chart-3/30 bg-chart-3/5 p-3 text-xs leading-relaxed text-foreground">
            <p className="mb-1 font-semibold text-chart-3">Pembahasan</p>
            <SafeHtmlRenderer html={explanation} format={explanationFormat} />
          </div>
        )}
      </div>
    </div>
  );
}
