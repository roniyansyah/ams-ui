'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Crosshair, GripVertical, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { MediaUploadField } from './MediaUploadField';
import { type QuestionTypeKey, makeShortId } from './types';

interface QuestionTypeBuilderProps {
  type: QuestionTypeKey;
  payload: Record<string, any>;
  answerKey: any;
  onChange: (nextPayload: Record<string, any>, nextAnswerKey: any) => void;
}

export function QuestionTypeBuilder({
  type,
  payload,
  answerKey,
  onChange,
}: QuestionTypeBuilderProps) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [newKeyword, setNewKeyword] = useState('');
  const [newAccepted, setNewAccepted] = useState('');
  const [newCategory, setNewCategory] = useState('');

  // ---- 1. Single Choice & 2. MCMA ----
  if (type === 'single_choice' || type === 'mcma') {
    const isMulti = type === 'mcma';
    const options: Array<{ key: string; text: string; score?: number }> = Array.isArray(payload.options)
      ? payload.options
      : [];
    const selectedMulti: string[] = Array.isArray(answerKey) ? answerKey : [];
    const selectedSingle = typeof answerKey === 'string' ? answerKey : options[0]?.key || 'A';

    const updateOptionText = (idx: number, text: string) => {
      const next = options.map((o, i) => (i === idx ? { ...o, text } : o));
      onChange({ ...payload, options: next }, answerKey);
    };

    const addOption = () => {
      if (options.length >= 8) return;
      const nextKey = String.fromCharCode(65 + options.length);
      onChange({ ...payload, options: [...options, { key: nextKey, text: '', score: 0 }] }, answerKey);
    };

    const removeOption = (idx: number) => {
      if (options.length <= 2) return;
      const removedKey = options[idx].key;
      const reindexed = options
        .filter((_, i) => i !== idx)
        .map((o, i) => ({ ...o, key: String.fromCharCode(65 + i) }));
      let nextKeyVal: any = answerKey;
      if (isMulti) {
        nextKeyVal = selectedMulti.filter((k) => k !== removedKey);
      } else if (selectedSingle === removedKey) {
        nextKeyVal = reindexed[0]?.key || 'A';
      }
      onChange({ ...payload, options: reindexed }, nextKeyVal);
    };

    const toggleCorrect = (key: string) => {
      if (isMulti) {
        const next = selectedMulti.includes(key)
          ? selectedMulti.filter((k) => k !== key)
          : [...selectedMulti, key].sort();
        onChange(payload, next);
      } else {
        const nextOpts = options.map((o) => ({ ...o, score: o.key === key ? 1 : 0 }));
        onChange({ ...payload, options: nextOpts }, key);
      }
    };

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-xs font-semibold text-foreground">
            Opsi Jawaban ({isMulti ? 'centang semua jawaban benar' : 'pilih satu kunci benar'})
          </Label>
          {isMulti && (
            <div className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-0.5 text-[11px]">
              {(['exact', 'partial'] as const).map((sm) => (
                <button
                  key={sm}
                  type="button"
                  onClick={() => onChange({ ...payload, scoring_mode: sm }, answerKey)}
                  className={cn(
                    'rounded px-2 py-0.5 font-medium transition-colors',
                    (payload.scoring_mode || 'partial') === sm
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {sm === 'exact' ? 'Semua Benar' : 'Skor Parsial'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          {options.map((opt, idx) => {
            const isCorrect = isMulti ? selectedMulti.includes(opt.key) : selectedSingle === opt.key;
            return (
              <div
                key={opt.key}
                className={cn(
                  'flex items-center gap-2 rounded-lg border p-2 transition-colors',
                  isCorrect ? 'border-chart-3/60 bg-chart-3/5' : 'border-border bg-background'
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleCorrect(opt.key)}
                  title={isCorrect ? 'Kunci benar aktif' : 'Jadikan kunci benar'}
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition-colors',
                    isCorrect
                      ? 'border-chart-3 bg-chart-3 text-white'
                      : 'border-border bg-muted/40 text-muted-foreground hover:border-chart-3/60'
                  )}
                >
                  {isCorrect ? <Check className="size-4" /> : opt.key}
                </button>
                <Input
                  value={opt.text}
                  onChange={(e) => updateOptionText(idx, e.target.value)}
                  placeholder={`Teks opsi ${opt.key}...`}
                  className="h-8 flex-1 text-sm"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={options.length <= 2}
                  onClick={() => removeOption(idx)}
                  className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                  title="Hapus opsi"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={options.length >= 8}
          onClick={addOption}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="size-3.5" />
          Tambah Opsi
        </Button>
      </div>
    );
  }

  // ---- 3. True/False or Categorize ----
  if (type === 'true_false') {
    const mode: 'single' | 'categorize' = payload.mode === 'categorize' ? 'categorize' : 'single';
    const categories: string[] = Array.isArray(payload.categories) && payload.categories.length >= 2
      ? payload.categories
      : ['Benar', 'Salah'];
    const statements: Array<{ id: string; text: string }> = Array.isArray(payload.statements)
      ? payload.statements
      : [];
    const currentSingle = answerKey?.value || 'TRUE';
    const currentMap: Record<string, string> = answerKey?.map || {};

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1 w-fit">
          {(['single', 'categorize'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() =>
                onChange(
                  { ...payload, mode: m, categories, statements },
                  { ...(answerKey || {}), mode: m, value: currentSingle, map: currentMap }
                )
              }
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                mode === m ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {m === 'single' ? 'Benar / Salah Tunggal' : 'Kategorisasi Multi-Pernyataan'}
            </button>
          ))}
        </div>

        {mode === 'single' ? (
          <div className="grid grid-cols-2 gap-3 max-w-sm">
            {[
              { val: 'TRUE', label: 'Benar (True)' },
              { val: 'FALSE', label: 'Salah (False)' },
            ].map((opt) => {
              const active = String(currentSingle).toUpperCase() === opt.val;
              return (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() =>
                    onChange(
                      { ...payload, mode: 'single' },
                      { ...(answerKey || {}), mode: 'single', value: opt.val }
                    )
                  }
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-lg border py-3 text-sm font-medium transition-colors',
                    active
                      ? 'border-chart-3 bg-chart-3/10 text-chart-3'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {active && <Check className="size-4" />}
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Kolom Kategori</Label>
              <div className="flex flex-wrap items-center gap-2">
                {categories.map((cat, idx) => (
                  <span
                    key={`${cat}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium"
                  >
                    {cat}
                    {categories.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextCats = categories.filter((_, i) => i !== idx);
                          onChange({ ...payload, categories: nextCats }, answerKey);
                        }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    )}
                  </span>
                ))}
                <div className="flex items-center gap-1">
                  <Input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Tambah kategori..."
                    className="h-7 w-36 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => {
                      const c = newCategory.trim();
                      if (!c || categories.includes(c)) return;
                      onChange({ ...payload, categories: [...categories, c] }, answerKey);
                      setNewCategory('');
                    }}
                  >
                    <Plus className="size-3" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Pernyataan</th>
                    {categories.map((cat) => (
                      <th key={cat} className="w-24 px-2 py-2 text-center font-semibold">
                        {cat}
                      </th>
                    ))}
                    <th className="w-10 px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {statements.map((st, idx) => (
                    <tr key={st.id}>
                      <td className="px-3 py-2">
                        <Input
                          value={st.text}
                          onChange={(e) => {
                            const next = statements.map((item, i) =>
                              i === idx ? { ...item, text: e.target.value } : item
                            );
                            onChange({ ...payload, statements: next }, answerKey);
                          }}
                          className="h-8 text-xs"
                        />
                      </td>
                      {categories.map((cat) => {
                        const checked = currentMap[st.id] === cat;
                        return (
                          <td key={cat} className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                onChange(payload, {
                                  ...(answerKey || {}),
                                  mode: 'categorize',
                                  map: { ...currentMap, [st.id]: cat },
                                })
                              }
                              className={cn(
                                'mx-auto flex size-6 items-center justify-center rounded-full border transition-colors',
                                checked
                                  ? 'border-chart-3 bg-chart-3 text-white'
                                  : 'border-border bg-background hover:border-chart-3/60'
                              )}
                            >
                              {checked && <Check className="size-3.5" />}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={statements.length <= 1}
                          className="size-7 text-muted-foreground hover:text-destructive"
                          onClick={() => {
                            const next = statements.filter((_, i) => i !== idx);
                            const nextMap = { ...currentMap };
                            delete nextMap[st.id];
                            onChange({ ...payload, statements: next }, { ...(answerKey || {}), mode: 'categorize', map: nextMap });
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => {
                const id = makeShortId('st');
                onChange(
                  { ...payload, statements: [...statements, { id, text: '' }] },
                  { ...(answerKey || {}), mode: 'categorize', map: { ...currentMap, [id]: categories[0] } }
                );
              }}
            >
              <Plus className="size-3.5" />
              Tambah Pernyataan
            </Button>
          </div>
        )}
      </div>
    );
  }

  // ---- 4. Fill in the Blank / Short Answer ----
  if (type === 'short_answer') {
    const mode: 'short' | 'cloze' = payload.mode === 'cloze' ? 'cloze' : 'short';
    const accepted: string[] = Array.isArray(answerKey?.accepted) ? answerKey.accepted : [];

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
            {(['short', 'cloze'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ ...payload, mode: m }, answerKey)}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                  mode === m ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {m === 'short' ? 'Isian Singkat' : 'Teks Rumpang ([[1]])'}
              </button>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={Boolean(payload.case_sensitive)}
              onChange={(e) => onChange({ ...payload, case_sensitive: e.target.checked }, answerKey)}
              className="rounded border-border"
            />
            Peka huruf besar/kecil
          </label>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">Placeholder kolom jawab</Label>
          <Input
            value={payload.placeholder || ''}
            onChange={(e) => onChange({ ...payload, placeholder: e.target.value }, answerKey)}
            placeholder="Contoh: Masukkan nilai x..."
            className="h-9 max-w-sm text-sm"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-semibold">Variasi Kunci Jawaban yang Diterima</Label>
          <div className="flex gap-2 max-w-md">
            <Input
              value={newAccepted}
              onChange={(e) => setNewAccepted(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const v = newAccepted.trim();
                  if (!v) return;
                  onChange(payload, { ...(answerKey || {}), accepted: [...accepted.filter(Boolean), v] });
                  setNewAccepted('');
                }
              }}
              placeholder="Ketik jawaban benar lalu tekan Enter..."
              className="h-9 flex-1 text-sm"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 px-3"
              onClick={() => {
                const v = newAccepted.trim();
                if (!v) return;
                onChange(payload, { ...(answerKey || {}), accepted: [...accepted.filter(Boolean), v] });
                setNewAccepted('');
              }}
            >
              <Plus className="size-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {accepted.filter(Boolean).length === 0 ? (
              <p className="text-xs text-muted-foreground">Belum ada kunci jawaban diterima.</p>
            ) : (
              accepted.filter(Boolean).map((val, idx) => (
                <span
                  key={`${val}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-chart-3/30 bg-chart-3/10 px-2.5 py-1 text-xs font-medium text-chart-3"
                >
                  {val}
                  <button
                    type="button"
                    onClick={() =>
                      onChange(payload, {
                        ...(answerKey || {}),
                        accepted: accepted.filter((_, i) => i !== idx),
                      })
                    }
                    className="hover:text-destructive"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---- 5. Matching / Drag & Drop / Reorder ----
  if (type === 'matching') {
    const mode: 'matching' | 'reorder' = payload.mode === 'reorder' ? 'reorder' : 'matching';
    const left: Array<{ id: string; text: string }> = Array.isArray(payload.left) ? payload.left : [];
    const right: Array<{ id: string; text: string }> = Array.isArray(payload.right) ? payload.right : [];
    const items: Array<{ id: string; text: string }> = Array.isArray(payload.items) ? payload.items : [];
    const pairs: Record<string, string> = answerKey?.pairs || {};

    const moveItem = (from: number, to: number) => {
      if (to < 0 || to >= items.length || from === to) return;
      const copy = [...items];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      onChange({ ...payload, items: copy }, { ...(answerKey || {}), order: copy.map((i) => i.id) });
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1 w-fit">
          {(['matching', 'reorder'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ ...payload, mode: m }, answerKey)}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                mode === m ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {m === 'matching' ? 'Matching Pasangan' : 'Reorder / Urutkan (Drag & Drop)'}
            </button>
          ))}
        </div>

        {mode === 'matching' ? (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="text-xs font-semibold text-foreground">Kolom Kiri (Prompt)</p>
                {left.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <span className="w-6 text-center text-xs font-mono font-semibold text-muted-foreground">
                      {idx + 1}.
                    </span>
                    <Input
                      value={item.text}
                      onChange={(e) => {
                        const next = left.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x));
                        onChange({ ...payload, left: next }, answerKey);
                      }}
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={left.length <= 2}
                      className="size-8 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        const nextLeft = left.filter((_, i) => i !== idx);
                        const nextPairs = { ...pairs };
                        delete nextPairs[item.id];
                        onChange({ ...payload, left: nextLeft }, { ...(answerKey || {}), pairs: nextPairs });
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  onClick={() =>
                    onChange({ ...payload, left: [...left, { id: makeShortId('l'), text: '' }] }, answerKey)
                  }
                >
                  <Plus className="size-3" /> Tambah Kiri
                </Button>
              </div>

              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="text-xs font-semibold text-foreground">Kolom Kanan (Pilihan Pasangan)</p>
                {right.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <span className="w-6 text-center text-xs font-mono font-semibold text-muted-foreground">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <Input
                      value={item.text}
                      onChange={(e) => {
                        const next = right.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x));
                        onChange({ ...payload, right: next }, answerKey);
                      }}
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={right.length <= 2}
                      className="size-8 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        const nextRight = right.filter((_, i) => i !== idx);
                        onChange({ ...payload, right: nextRight }, answerKey);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  onClick={() =>
                    onChange({ ...payload, right: [...right, { id: makeShortId('r'), text: '' }] }, answerKey)
                  }
                >
                  <Plus className="size-3" /> Tambah Kanan
                </Button>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-xs font-semibold text-foreground">Pemetaan Kunci Pasangan Benar</p>
              <div className="space-y-2">
                {left.map((lItem, idx) => (
                  <div key={lItem.id} className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="min-w-[140px] flex-1 font-medium text-foreground">
                      {idx + 1}. {lItem.text || '(Kosong)'}
                    </span>
                    <span className="text-muted-foreground">→</span>
                    <select
                      value={pairs[lItem.id] || ''}
                      onChange={(e) =>
                        onChange(payload, {
                          ...(answerKey || {}),
                          pairs: { ...pairs, [lItem.id]: e.target.value },
                        })
                      }
                      className="h-8 flex-1 min-w-[180px] rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="">-- Pilih pasangan benar --</option>
                      {right.map((rItem, rIdx) => (
                        <option key={rItem.id} value={rItem.id}>
                          {String.fromCharCode(65 + rIdx)}. {rItem.text || '(Kosong)'}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Tarik kartu (drag & drop) atau gunakan panah untuk menetapkan urutan jawaban yang benar dari atas ke bawah.
            </p>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null) moveItem(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border border-border bg-background p-2 transition-colors',
                    dragIdx === idx && 'border-chart-3 bg-chart-3/5 opacity-80'
                  )}
                >
                  <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" />
                  <span className="w-6 text-center text-xs font-mono font-bold text-chart-3 tabular-nums">
                    {idx + 1}
                  </span>
                  <Input
                    value={item.text}
                    onChange={(e) => {
                      const next = items.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x));
                      onChange({ ...payload, items: next }, { ...(answerKey || {}), order: next.map((i) => i.id) });
                    }}
                    className="h-8 flex-1 text-xs"
                  />
                  <Button type="button" size="icon" variant="ghost" disabled={idx === 0} className="size-7" onClick={() => moveItem(idx, idx - 1)}>
                    <ArrowUp className="size-3.5" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" disabled={idx === items.length - 1} className="size-7" onClick={() => moveItem(idx, idx + 1)}>
                    <ArrowDown className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={items.length <= 2}
                    className="size-7 text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      const next = items.filter((_, i) => i !== idx);
                      onChange({ ...payload, items: next }, { ...(answerKey || {}), order: next.map((i) => i.id) });
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => {
                const next = [...items, { id: makeShortId('ord'), text: '' }];
                onChange({ ...payload, items: next }, { ...(answerKey || {}), order: next.map((i) => i.id) });
              }}
            >
              <Plus className="size-3.5" /> Tambah Urutan
            </Button>
          </div>
        )}
      </div>
    );
  }

  // ---- 6. Hot Text / Hotspot ----
  if (type === 'hotspot') {
    const mode: 'hot_text' | 'hotspot' = payload.mode === 'hotspot' ? 'hotspot' : 'hot_text';
    const textTokens: Array<{ id: string; text: string }> = Array.isArray(payload.text_tokens) ? payload.text_tokens : [];
    const correctTokenIds: string[] = Array.isArray(answerKey?.token_ids) ? answerKey.token_ids : [];
    const markers: Array<{ id: string; label: string; x: number; y: number; radius: number }> = Array.isArray(payload.markers)
      ? payload.markers
      : [];
    const correctMarkerIds: string[] = Array.isArray(answerKey?.marker_ids) ? answerKey.marker_ids : [];

    const splitSourceToTokens = (rawText: string) => {
      const parts = rawText
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const tokens = parts.map((word, idx) => ({ id: `t${idx + 1}`, text: word }));
      onChange({ ...payload, source_text: rawText, text_tokens: tokens }, { ...(answerKey || {}), token_ids: [] });
    };

    const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
      const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
      const newMarker = {
        id: makeShortId('hs'),
        label: `Area ${markers.length + 1}`,
        x,
        y,
        radius: 8,
      };
      const nextMarkers = [...markers, newMarker];
      onChange(
        { ...payload, markers: nextMarkers },
        { ...(answerKey || {}), marker_ids: [...correctMarkerIds, newMarker.id] }
      );
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1 w-fit">
          {(['hot_text', 'hotspot'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ ...payload, mode: m }, answerKey)}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                mode === m ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {m === 'hot_text' ? 'Hot Text (Klik Frasa)' : 'Hotspot (Titik Koordinat Gambar)'}
            </button>
          ))}
        </div>

        {mode === 'hot_text' ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold">Kalimat Sumber</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px]"
                  onClick={() => splitSourceToTokens(payload.source_text || '')}
                >
                  Pecah per Kata
                </Button>
              </div>
              <Textarea
                value={payload.source_text || ''}
                onChange={(e) => onChange({ ...payload, source_text: e.target.value }, answerKey)}
                rows={2}
                placeholder="Ketik kalimat, lalu klik Pecah per Kata atau tambah frasa kustom di bawah..."
                className="text-sm"
              />
            </div>

            <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-xs font-semibold text-foreground">
                Klik token di bawah untuk menandai jawaban benar ({correctTokenIds.length} terpilih)
              </p>
              <div className="flex flex-wrap gap-2">
                {textTokens.map((tok) => {
                  const selected = correctTokenIds.includes(tok.id);
                  return (
                    <button
                      key={tok.id}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? correctTokenIds.filter((id) => id !== tok.id)
                          : [...correctTokenIds, tok.id];
                        onChange(payload, { ...(answerKey || {}), token_ids: next });
                      }}
                      className={cn(
                        'rounded-md border px-2.5 py-1.5 text-sm font-medium transition-colors',
                        selected
                          ? 'border-chart-3 bg-chart-3 text-white'
                          : 'border-border bg-background text-foreground hover:border-chart-3/60'
                      )}
                    >
                      {tok.text}
                    </button>
                  );
                })}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2 h-7 gap-1 text-xs"
                onClick={() => {
                  const txt = typeof window !== 'undefined' ? window.prompt('Tambah frasa baru:') : '';
                  if (!txt?.trim()) return;
                  onChange(
                    { ...payload, text_tokens: [...textTokens, { id: makeShortId('tok'), text: txt.trim() }] },
                    answerKey
                  );
                }}
              >
                <Plus className="size-3" /> Tambah Frasa
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <MediaUploadField
              label="Gambar Area Hotspot"
              value={payload.image_url || ''}
              onChange={(url) => onChange({ ...payload, image_url: url }, answerKey)}
              mediaType="image"
              accept="image/*"
              folder="assessment-hotspot"
            />
            {payload.image_url ? (
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Crosshair className="size-3.5 text-chart-3" />
                  Klik langsung pada gambar untuk meletakkan pin koordinat area benar.
                </p>
                <div
                  onClick={handleImageClick}
                  className="relative inline-block max-w-full cursor-crosshair overflow-hidden rounded-lg border border-border bg-muted/20"
                >
                  <img
                    src={payload.image_url}
                    alt="Kanvas Hotspot"
                    referrerPolicy="no-referrer"
                    className="block max-h-[340px] w-auto select-none"
                    draggable={false}
                  />
                  {markers.map((mk) => {
                    const active = correctMarkerIds.includes(mk.id);
                    return (
                      <div
                        key={mk.id}
                        style={{
                          left: `${mk.x}%`,
                          top: `${mk.y}%`,
                          width: `${mk.radius * 2}%`,
                          height: `${mk.radius * 2}%`,
                        }}
                        className={cn(
                          'pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[10px] font-bold',
                          active
                            ? 'border-chart-3 bg-chart-3/30 text-white shadow'
                            : 'border-chart-4 bg-chart-4/25 text-foreground'
                        )}
                      >
                        {mk.label}
                      </div>
                    );
                  })}
                </div>
                {markers.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    {markers.map((mk, idx) => {
                      const active = correctMarkerIds.includes(mk.id);
                      return (
                        <div key={mk.id} className="flex flex-wrap items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              const nextIds = active
                                ? correctMarkerIds.filter((id) => id !== mk.id)
                                : [...correctMarkerIds, mk.id];
                              onChange(payload, { ...(answerKey || {}), marker_ids: nextIds });
                            }}
                            className={cn(
                              'rounded border px-2 py-1 font-medium',
                              active ? 'border-chart-3 bg-chart-3 text-white' : 'border-border text-muted-foreground'
                            )}
                          >
                            {active ? 'Benar' : 'Pengecoh'}
                          </button>
                          <Input
                            value={mk.label}
                            onChange={(e) => {
                              const next = markers.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x));
                              onChange({ ...payload, markers: next }, answerKey);
                            }}
                            className="h-7 w-28 text-xs"
                          />
                          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                            x:{mk.x}% · y:{mk.y}%
                          </span>
                          <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            Radius
                            <input
                              type="range"
                              min={4}
                              max={20}
                              value={mk.radius}
                              onChange={(e) => {
                                const next = markers.map((x, i) =>
                                  i === idx ? { ...x, radius: Number(e.target.value) } : x
                                );
                                onChange({ ...payload, markers: next }, answerKey);
                              }}
                              className="w-20"
                            />
                          </label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            onClick={() => {
                              const nextMarkers = markers.filter((_, i) => i !== idx);
                              const nextIds = correctMarkerIds.filter((id) => id !== mk.id);
                              onChange({ ...payload, markers: nextMarkers }, { ...(answerKey || {}), marker_ids: nextIds });
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                Unggah atau masukkan URL gambar terlebih dahulu untuk mulai menandai titik koordinat Hotspot.
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  // ---- 7. Essay / Uraian ----
  const keywords: string[] = Array.isArray(payload.keywords) ? payload.keywords : [];
  const rubric: Array<{ id: string; criterion: string; max_points: number }> = Array.isArray(payload.rubric)
    ? payload.rubric
    : [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 max-w-sm">
        <div className="space-y-1">
          <Label className="text-xs font-semibold">Minimal Kata</Label>
          <Input
            type="number"
            min={0}
            value={payload.min_words ?? 0}
            onChange={(e) => onChange({ ...payload, min_words: Math.max(0, Number(e.target.value)) }, answerKey)}
            className="h-9 text-sm tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-semibold">Maksimal Kata</Label>
          <Input
            type="number"
            min={0}
            value={payload.max_words ?? 300}
            onChange={(e) => onChange({ ...payload, max_words: Math.max(0, Number(e.target.value)) }, answerKey)}
            className="h-9 text-sm tabular-nums"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-semibold">Kata Kunci Acuan (Opsional)</Label>
        <div className="flex gap-2 max-w-md">
          <Input
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const k = newKeyword.trim();
                if (!k || keywords.includes(k)) return;
                onChange({ ...payload, keywords: [...keywords, k] }, answerKey);
                setNewKeyword('');
              }
            }}
            placeholder="Tambah kata kunci penilaian..."
            className="h-8 flex-1 text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 px-2.5"
            onClick={() => {
              const k = newKeyword.trim();
              if (!k || keywords.includes(k)) return;
              onChange({ ...payload, keywords: [...keywords, k] }, answerKey);
              setNewKeyword('');
            }}
          >
            <Plus className="size-3.5" />
          </Button>
        </div>
        {keywords.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {keywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs"
              >
                {kw}
                <button
                  type="button"
                  onClick={() => onChange({ ...payload, keywords: keywords.filter((x) => x !== kw) }, answerKey)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-semibold">Rubrik Penilaian</Label>
        <div className="space-y-2">
          {rubric.map((rb, idx) => (
            <div key={rb.id} className="flex items-center gap-2">
              <Input
                value={rb.criterion}
                onChange={(e) => {
                  const next = rubric.map((x, i) => (i === idx ? { ...x, criterion: e.target.value } : x));
                  onChange({ ...payload, rubric: next }, answerKey);
                }}
                placeholder="Kriteria penilaian..."
                className="h-8 flex-1 text-xs"
              />
              <Input
                type="number"
                min={0}
                value={rb.max_points}
                onChange={(e) => {
                  const next = rubric.map((x, i) =>
                    i === idx ? { ...x, max_points: Math.max(0, Number(e.target.value)) } : x
                  );
                  onChange({ ...payload, rubric: next }, answerKey);
                }}
                className="h-8 w-20 text-xs tabular-nums"
                title="Poin maksimal"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground hover:text-destructive"
                onClick={() => onChange({ ...payload, rubric: rubric.filter((_, i) => i !== idx) }, answerKey)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 text-xs"
          onClick={() =>
            onChange({ ...payload, rubric: [...rubric, { id: makeShortId('rb'), criterion: '', max_points: 10 }] }, answerKey)
          }
        >
          <Plus className="size-3" /> Tambah Kriteria
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold">Contoh Jawaban Ideal (Opsional)</Label>
        <Textarea
          value={answerKey?.sample_answer || ''}
          onChange={(e) => onChange(payload, { ...(answerKey || {}), sample_answer: e.target.value })}
          rows={3}
          placeholder="Acuan korektor saat menilai jawaban uraian siswa..."
          className="text-sm"
        />
      </div>
    </div>
  );
}
