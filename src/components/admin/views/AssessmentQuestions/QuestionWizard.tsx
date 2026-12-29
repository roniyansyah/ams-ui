'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Save,
  SkipForward,
  Tag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SafeHtmlRenderer, type ContentFormat } from '@/lib/safe-html';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { BloggerContentEditor } from '../AssessmentShared/BloggerContentEditor';
import { QuestionInteractivePreview } from '../AssessmentShared/QuestionInteractivePreview';
import { QuestionTypeBuilder } from '../AssessmentShared/QuestionTypeBuilder';
import {
  type AssessmentContextRecord,
  type AssessmentQuestionRecord,
  DIFFICULTY_META,
  type LearningTopicOption,
  QUESTION_TYPES,
  type QuestionDifficulty,
  type QuestionStatus,
  type QuestionTypeKey,
  STATUS_META,
  type TaxonomyItem,
  createDefaultAnswerKey,
  createDefaultPayload,
  stripMarkupPreview,
} from '../AssessmentShared/types';

interface QuestionWizardProps {
  editingQuestion: AssessmentQuestionRecord | null;
  initialContextId?: number | null;
  contexts: AssessmentContextRecord[];
  learningTopics: LearningTopicOption[];
  questionTags: TaxonomyItem[];
  onOpenTagManager: () => void;
  onCancel: () => void;
  onSubmit: (payload: Record<string, any>) => Promise<void>;
}

const STEPS = [
  { num: 1, title: 'Context & Tipe Soal' },
  { num: 2, title: 'Tulis Soal & Jawaban' },
  { num: 3, title: 'Pratinjau & Status' },
];

export function QuestionWizard({
  editingQuestion,
  initialContextId = null,
  contexts,
  learningTopics,
  questionTags,
  onOpenTagManager,
  onCancel,
  onSubmit,
}: QuestionWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isSaving, setIsSaving] = useState(false);

  // Step 1 state
  const [contextId, setContextId] = useState<number | null>(
    editingQuestion?.context_id ?? initialContextId ?? null
  );
  const [contextSearch, setContextSearch] = useState('');
  const [questionType, setQuestionType] = useState<QuestionTypeKey>(
    editingQuestion?.type || 'single_choice'
  );

  // Step 2 state
  const [learningTopicId, setLearningTopicId] = useState<string>(
    editingQuestion?.learning_topic_id ? String(editingQuestion.learning_topic_id) : 'none'
  );
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(
    editingQuestion?.difficulty || 'medium'
  );
  const [tagIds, setTagIds] = useState<number[]>(editingQuestion?.tag_ids || []);
  const [estimatedSeconds, setEstimatedSeconds] = useState<number>(
    editingQuestion?.estimated_seconds || 60
  );
  const [scoreWeight, setScoreWeight] = useState<number>(
    editingQuestion?.score_weight ?? 1
  );
  const [stem, setStem] = useState<string>(editingQuestion?.stem || '');
  const [stemFormat, setStemFormat] = useState<ContentFormat>(
    editingQuestion?.stem_format || 'markdown'
  );
  const [payload, setPayload] = useState<Record<string, any>>(
    editingQuestion?.payload && Object.keys(editingQuestion.payload).length > 0
      ? editingQuestion.payload
      : createDefaultPayload(editingQuestion?.type || 'single_choice')
  );
  const [answerKey, setAnswerKey] = useState<any>(
    editingQuestion?.answer_key !== undefined && editingQuestion?.answer_key !== null
      ? editingQuestion.answer_key
      : createDefaultAnswerKey(editingQuestion?.type || 'single_choice')
  );
  const [explanation, setExplanation] = useState<string>(editingQuestion?.explanation || '');
  const [explanationFormat, setExplanationFormat] = useState<ContentFormat>(
    editingQuestion?.explanation_format || 'markdown'
  );

  // Step 3 state
  const [status, setStatus] = useState<QuestionStatus>(editingQuestion?.status || 'draft');

  const selectedContext = useMemo(
    () => (contextId ? contexts.find((c) => c.id === contextId) || null : null),
    [contextId, contexts]
  );

  const filteredContexts = useMemo(() => {
    const q = contextSearch.trim().toLowerCase();
    if (!q) return contexts;
    return contexts.filter(
      (c) =>
        (c.body_content || '').toLowerCase().includes(q) ||
        (c.topic?.name || '').toLowerCase().includes(q)
    );
  }, [contexts, contextSearch]);

  const handleSelectType = (nextType: QuestionTypeKey) => {
    if (nextType === questionType) return;
    setQuestionType(nextType);
    setPayload(createDefaultPayload(nextType));
    setAnswerKey(createDefaultAnswerKey(nextType));
  };

  const toggleTag = (id: number) => {
    setTagIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const goNextFromStep2 = () => {
    if (!stem.trim()) {
      alertActions.error('Isi pertanyaan (Question) wajib diisi terlebih dahulu.');
      return;
    }
    setStep(3);
  };

  const handleFinalSave = async () => {
    if (!stem.trim()) {
      alertActions.error('Isi pertanyaan (Question) wajib diisi.');
      setStep(2);
      return;
    }
    setIsSaving(true);
    try {
      await onSubmit({
        context_id: contextId,
        learning_topic_id: learningTopicId !== 'none' ? Number(learningTopicId) : null,
        tag_ids: tagIds,
        type: questionType,
        difficulty,
        estimated_seconds: Math.max(5, Number(estimatedSeconds || 60)),
        score_weight: Math.max(0, Number(scoreWeight ?? 1)),
        stem,
        stem_format: stemFormat,
        payload,
        answer_key: answerKey,
        explanation,
        explanation_format: explanationFormat,
        status,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Wizard Top Header */}
      <Card className="overflow-hidden border-border">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-chart-3/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" size="icon" onClick={onCancel} className="size-9 bg-background">
              <ArrowLeft className="size-4" />
            </Button>
            <div>
              <h2 className="text-base font-bold text-foreground sm:text-lg">
                {editingQuestion ? `Edit Question #${editingQuestion.id}` : 'Tambah Question Baru'}
              </h2>
              <p className="text-xs text-muted-foreground">
                Ikuti 3 tahap terpandu untuk menyusun soal beserta pratinjau simulasi.
              </p>
            </div>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={onCancel} className="h-8 text-xs bg-background">
            Batal & Kembali
          </Button>
        </div>

        {/* 3-Step Indicator */}
        <div className="grid grid-cols-1 divide-y divide-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {STEPS.map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num === 3 && !stem.trim()) {
                    alertActions.error('Lengkapi teks soal pada Tahap 2 terlebih dahulu.');
                    return;
                  }
                  setStep(s.num as 1 | 2 | 3);
                }}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 text-left transition-colors',
                  active ? 'bg-chart-3/10' : 'hover:bg-muted/30'
                )}
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                    active
                      ? 'bg-chart-3 text-white'
                      : done
                        ? 'bg-chart-3/20 text-chart-3'
                        : 'bg-muted text-muted-foreground'
                  )}
                >
                  {done ? <Check className="size-3.5" /> : s.num}
                </span>
                <div className="min-w-0">
                  <p className={cn('truncate text-xs font-semibold', active ? 'text-chart-3' : 'text-foreground')}>
                    {s.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* STEP 1: Choose Context (Optional) & Question Type */}
      {step === 1 && (
        <div className="space-y-5">
          {/* Context Picker (Shows body only, never title) */}
          <Card className="space-y-4 border-border p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  A. Pilih Context / Wacana (Opsional)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Relasi dinamis — hanya isi wacana yang ditampilkan di soal (tanpa judul). Bisa dilewati untuk soal mandiri.
                </p>
              </div>
              <Button
                type="button"
                variant={contextId === null ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setContextId(null)}
                className="h-8 gap-1.5 text-xs"
              >
                <SkipForward className="size-3.5" />
                {contextId === null ? 'Tanpa Context (Aktif)' : 'Lewati Context'}
              </Button>
            </div>

            <Input
              value={contextSearch}
              onChange={(e) => setContextSearch(e.target.value)}
              placeholder="Cari isi wacana atau topic..."
              className="h-9 max-w-md text-sm"
            />

            <div className="grid max-h-[280px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2">
              {filteredContexts.length === 0 ? (
                <p className="col-span-full rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  Tidak ada wacana yang cocok. Anda tetap bisa lanjut membuat soal mandiri tanpa Context.
                </p>
              ) : (
                filteredContexts.map((ctx) => {
                  const selected = contextId === ctx.id;
                  return (
                    <button
                      key={ctx.id}
                      type="button"
                      onClick={() => setContextId(selected ? null : ctx.id)}
                      className={cn(
                        'rounded-lg border p-3 text-left transition-colors',
                        selected
                          ? 'border-chart-2 bg-chart-2/10'
                          : 'border-border bg-background hover:border-chart-2/50'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-3 text-xs leading-relaxed text-foreground">
                          {stripMarkupPreview(ctx.body_content, 160)}
                        </p>
                        {selected && <CheckCircle2 className="size-4 shrink-0 text-chart-2" />}
                      </div>
                      <p className="mt-2 text-[11px] text-muted-foreground tabular-nums">
                        {ctx.topic?.name || 'Umum'} · {ctx.questions_count} soal terkait
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {selectedContext && (
              <div className="rounded-lg border border-chart-2/30 bg-chart-2/5 p-3">
                <p className="mb-1.5 text-[11px] font-semibold text-chart-2">
                  Pratinjau Isi Wacana yang Akan Muncul di Soal (Tanpa Judul)
                </p>
                <div className="max-h-40 overflow-y-auto text-xs leading-relaxed text-foreground">
                  <SafeHtmlRenderer
                    html={selectedContext.body_content}
                    format={selectedContext.content_format || 'markdown'}
                  />
                </div>
              </div>
            )}
          </Card>

          {/* Question Type Picker (All 7 Types) */}
          <Card className="space-y-4 border-border p-5">
            <div>
              <h3 className="text-sm font-semibold text-foreground">B. Pilih Type Question</h3>
              <p className="text-xs text-muted-foreground">
                Tentukan format interaksi soal. Mengubah tipe soal akan menyesuaikan builder kunci jawaban.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {QUESTION_TYPES.map((qt) => {
                const active = questionType === qt.value;
                return (
                  <button
                    key={qt.value}
                    type="button"
                    onClick={() => handleSelectType(qt.value)}
                    className={cn(
                      'flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors',
                      active
                        ? 'border-chart-3 bg-chart-3/10'
                        : 'border-border bg-background hover:border-chart-3/50'
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={cn('text-sm font-semibold', active ? 'text-chart-3' : 'text-foreground')}>
                        {qt.label}
                      </span>
                      {active && <CheckCircle2 className="size-4 shrink-0 text-chart-3" />}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {qt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>

          <div className="flex justify-end">
            <Button
              type="button"
              onClick={() => setStep(2)}
              className="gap-1.5 bg-chart-3 text-white hover:bg-chart-3/90"
            >
              Lanjut ke Write Question <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: Write Question, Metadata, Answer Key Builder, Explanation */}
      {step === 2 && (
        <div className="space-y-5">
          {/* Metadata */}
          <Card className="space-y-4 border-border p-5">
            <h3 className="text-sm font-semibold text-foreground">Pengaturan Soal</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Learning Topic (Material)</Label>
                <Select value={learningTopicId} onValueChange={setLearningTopicId}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Pilih Learning Topic..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Belum ditentukan</SelectItem>
                    {learningTopics.map((lt) => (
                      <SelectItem key={lt.id} value={String(lt.id)}>
                        {lt.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Question Level</Label>
                <Select value={difficulty} onValueChange={(v) => setDifficulty(v as QuestionDifficulty)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(DIFFICULTY_META) as QuestionDifficulty[]).map((d) => (
                      <SelectItem key={d} value={d}>
                        {DIFFICULTY_META[d].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Estimate Time (detik)</Label>
                <Input
                  type="number"
                  min={5}
                  max={7200}
                  value={estimatedSeconds}
                  onChange={(e) => setEstimatedSeconds(Number(e.target.value))}
                  className="h-9 text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Bobot Skor</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.5"
                  value={scoreWeight}
                  onChange={(e) => setScoreWeight(Number(e.target.value))}
                  className="h-9 text-sm tabular-nums"
                />
              </div>
            </div>

            {/* Tag Question Multi-Select */}
            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold">Tag Question (Terpisah dari Topic Context)</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onOpenTagManager}
                  className="h-7 gap-1 text-xs text-chart-3 hover:text-chart-3"
                >
                  <Tag className="size-3.5" /> Kelola Tag Question
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {questionTags.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Belum ada Tag Question. Klik Kelola untuk menambahkan.</p>
                ) : (
                  questionTags.map((tg) => {
                    const active = tagIds.includes(tg.id);
                    return (
                      <button
                        key={tg.id}
                        type="button"
                        onClick={() => toggleTag(tg.id)}
                        className={cn(
                          'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                          active
                            ? 'border-chart-3 bg-chart-3 text-white'
                            : 'border-border bg-background text-muted-foreground hover:border-chart-3/50 hover:text-foreground'
                        )}
                      >
                        {tg.name}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </Card>

          {/* Stem Editor */}
          <Card className="border-border p-5">
            <BloggerContentEditor
              label="Isi Question (Pertanyaan Utama)"
              value={stem}
              onChange={setStem}
              format={stemFormat}
              onFormatChange={setStemFormat}
              accent="chart-3"
              minHeightClass="min-h-[160px]"
              placeholder="Tuliskan pertanyaan di sini. Mendukung Markdown dan rumus LaTeX ($...$ atau $$...$$)..."
            />
          </Card>

          {/* Interactive Type-Specific Answer Builder */}
          <Card className="space-y-3 border-border p-5">
            <div className="flex items-center gap-2 border-b border-border pb-2.5">
              <ClipboardCheck className="size-4 text-chart-3" />
              <h3 className="text-sm font-semibold text-foreground">
                Answer / Kunci Jawaban — {QUESTION_TYPES.find((t) => t.value === questionType)?.label}
              </h3>
            </div>
            <QuestionTypeBuilder
              type={questionType}
              payload={payload}
              answerKey={answerKey}
              onChange={(nextPayload, nextKey) => {
                setPayload(nextPayload);
                setAnswerKey(nextKey);
              }}
            />
          </Card>

          {/* Optional Explanation Editor */}
          <Card className="border-border p-5">
            <BloggerContentEditor
              label="Pembahasan / Penjelasan Jawaban (Opsional)"
              value={explanation}
              onChange={setExplanation}
              format={explanationFormat}
              onFormatChange={setExplanationFormat}
              accent="chart-3"
              minHeightClass="min-h-[140px]"
              placeholder="Jelaskan langkah penyelesaian atau alasan kunci jawaban benar (opsional)..."
            />
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(1)} className="gap-1.5">
              <ArrowLeft className="size-4" /> Kembali ke Tahap 1
            </Button>
            <Button
              type="button"
              onClick={goNextFromStep2}
              className="gap-1.5 bg-chart-3 text-white hover:bg-chart-3/90"
            >
              Lanjut ke Pratinjau & Status <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: Interactive Preview & Status Selection */}
      {step === 3 && (
        <div className="space-y-5">
          <Card className="space-y-4 border-border p-5">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Simulasi Pratinjau Peserta</h3>
              <p className="text-xs text-muted-foreground">
                Uji coba soal secara langsung sebelum menyimpan. Jika memiliki Context, hanya isi wacana yang tampil (tanpa judul).
              </p>
            </div>
            <QuestionInteractivePreview
              contextBody={selectedContext?.body_content || null}
              contextFormat={selectedContext?.content_format || 'markdown'}
              contextMediaUrl={selectedContext?.media_url || null}
              contextMediaType={selectedContext?.media_type || 'text'}
              type={questionType}
              stem={stem}
              stemFormat={stemFormat}
              payload={payload}
              answerKey={answerKey}
              explanation={explanation}
              explanationFormat={explanationFormat}
            />
          </Card>

          <Card className="space-y-3 border-border p-5">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Pilih Status Soal</h3>
              <p className="text-xs text-muted-foreground">
                Alur Review dan Poin Mentor tetap berlaku penuh untuk soal yang diajukan ke Pending Review atau disetujui.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {(['draft', 'pending_review', 'approved', 'revision_needed'] as QuestionStatus[]).map((st) => {
                const meta = STATUS_META[st];
                const active = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={cn(
                      'flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors',
                      active
                        ? 'border-chart-3 bg-chart-3/10 text-chart-3'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <span>{meta.label}</span>
                    {active && <CheckCircle2 className="size-4" />}
                  </button>
                );
              })}
            </div>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(2)} className="gap-1.5">
              <ArrowLeft className="size-4" /> Kembali ke Tahap 2
            </Button>
            <Button
              type="button"
              disabled={isSaving}
              onClick={() => void handleFinalSave()}
              className="gap-1.5 bg-chart-3 text-white hover:bg-chart-3/90"
            >
              {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {editingQuestion ? 'Simpan Perubahan Soal' : 'Simpan Question'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
