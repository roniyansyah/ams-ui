'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  ListChecks,
  Loader2,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiClient, apiService } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';
import { AssessmentTagItem, tagBadgeClass } from './AssessmentTagManagerDialog';

export type VisualMode = 'standard' | 'cpns' | 'tka' | 'akm' | 'osn' | 'omi' | 'utbk';
export type ScoringMode = 'same_weight' | 'custom_weight' | 'scale_score' | 'irt_classical';

export interface BlueprintQuestionEntry {
  id: number;
  stem: string;
  type?: string;
  difficulty?: string;
  estimated_seconds?: number;
  context_id?: number | null;
  learning_topic_id?: number | null;
  tag_ids?: number[];
  custom_weight?: number;
  option_scores?: Record<string, number>;
  status?: string;
}

export interface BlueprintSectionDraft {
  id?: number;
  subject: string;
  sort_order: number;
  transition_mode: 'direct_continuous' | 'intermission_break';
  break_duration_seconds: number;
  section_timer_minutes: number | null;
  questions: BlueprintQuestionEntry[];
}

export interface BlueprintFullRecord {
  id: number;
  code?: string;
  name: string;
  description?: string;
  learning_topic_id?: number | null;
  learning_topic?: { id: number; name: string } | null;
  assessment_tag_ids?: number[];
  assessment_tags?: AssessmentTagItem[];
  visual_mode: VisualMode;
  scoring_mode: ScoringMode | string;
  irt_config?: { engine?: 'irt' | 'ctt'; model?: '1pl' | '2pl' | '3pl' | 'proportional'; output_scale?: '0_100' | '100_1000' };
  negative_marking?: boolean;
  negative_marking_enabled?: boolean;
  negative_rules?: { correct?: number; wrong?: number; unanswered?: number };
  auto_group_context?: boolean;
  timer_mode?: 'countdown' | 'no_limit';
  duration_minutes: number;
  calculated_estimate_seconds?: number;
  enforce_section_timer?: boolean;
  auto_submit_section?: boolean;
  question_display_mode?: 'static' | 'randomized';
  randomize?: boolean;
  randomize_question_order?: boolean;
  randomize_option_order?: boolean;
  prevent_backtracking?: boolean;
  status?: 'draft' | 'published';
  results_published_at?: string | null;
  sections?: Array<{
    id?: number;
    subject: string;
    sort_order: number;
    transition_mode?: string;
    break_duration_seconds?: number;
    section_timer_minutes?: number | null;
    questions_count?: number;
    questions?: BlueprintQuestionEntry[];
  }>;
  created_at?: string;
}

const STEPS = [
  { id: 1, label: 'Basic Info', desc: 'Identitas & Mode' },
  { id: 2, label: 'Sub-Assessment', desc: 'Seksi & Jeda' },
  { id: 3, label: 'Pilih Soal', desc: 'Dari Question Bank' },
  { id: 4, label: 'Pembobotan', desc: 'Scoring & IRT' },
  { id: 5, label: 'Timer & Tampilan', desc: 'Aturan Teknis' },
];

const VISUAL_MODES: Array<{ value: VisualMode; label: string; desc: string }> = [
  { value: 'standard', label: 'Standard CBT', desc: 'Antarmuka bersih standar' },
  { value: 'cpns', label: 'CPNS (CAT BKN)', desc: 'TWK / TIU / TKP + Skala 1–5' },
  { value: 'tka', label: 'TKA / UTBK', desc: 'Sub-tes terjeda & IRT' },
  { value: 'akm', label: 'AKM Literasi', desc: 'Wacana & stimulus kontekstual' },
  { value: 'osn', label: 'OSN Olimpiade', desc: 'Mode kompetitif & minus' },
  { value: 'omi', label: 'OMI Kompetisi', desc: 'Sains & penalaran tingkat lanjut' },
];

function normalizeScoring(mode?: string): ScoringMode {
  if (mode === 'custom_weight') return 'custom_weight';
  if (mode === 'scale_score' || mode === 'scale_tkp') return 'scale_score';
  if (mode === 'irt_classical' || mode === 'irt_2pl' || mode === 'irt_3pl' || mode === 'irt_1pl') return 'irt_classical';
  return 'same_weight';
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingBlueprint: BlueprintFullRecord | null;
  tags: AssessmentTagItem[];
  onOpenTagManager: () => void;
  onSaved: () => void;
}

export function BlueprintWizardDialog({
  open,
  onOpenChange,
  editingBlueprint,
  tags,
  onOpenTagManager,
  onSaved,
}: Props) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  // Reference catalogs
  const [learningTopics, setLearningTopics] = useState<Array<{ id: number; name: string }>>([]);
  const [questionTags, setQuestionTags] = useState<Array<{ id: number; name: string }>>([]);

  // Step 1
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [learningTopicId, setLearningTopicId] = useState<string>('');
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [visualMode, setVisualMode] = useState<VisualMode>('standard');

  // Step 2
  const [sections, setSections] = useState<BlueprintSectionDraft[]>([]);

  // Step 3 (Question Bank selector)
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [autoGroupContext, setAutoGroupContext] = useState(true);
  const [qSearch, setQSearch] = useState('');
  const [qTopicFilter, setQTopicFilter] = useState('all');
  const [qDifficultyFilter, setQDifficultyFilter] = useState('all');
  const [qTagFilter, setQTagFilter] = useState('all');
  const [qTypeFilter, setQTypeFilter] = useState('all');
  const [qMaxSeconds, setQMaxSeconds] = useState('');
  const [bankQuestions, setBankQuestions] = useState<BlueprintQuestionEntry[]>([]);
  const [qLoading, setQLoading] = useState(false);

  // Step 4 (Scoring)
  const [scoringMode, setScoringMode] = useState<ScoringMode>('same_weight');
  const [sameWeightPoints, setSameWeightPoints] = useState(1);
  const [irtEngine, setIrtEngine] = useState<'irt' | 'ctt'>('irt');
  const [irtModel, setIrtModel] = useState<'1pl' | '2pl' | '3pl' | 'proportional'>('2pl');
  const [irtScale, setIrtScale] = useState<'0_100' | '100_1000'>('100_1000');
  const [negativeEnabled, setNegativeEnabled] = useState(false);
  const [negCorrect, setNegCorrect] = useState(4);
  const [negWrong, setNegWrong] = useState(-1);
  const [negUnanswered, setNegUnanswered] = useState(0);
  const [globalScaleWeights, setGlobalScaleWeights] = useState<Record<string, number>>({ A: 5, B: 4, C: 3, D: 2, E: 1 });

  // Step 5 (Timer & Display)
  const [timerMode, setTimerMode] = useState<'countdown' | 'no_limit'>('countdown');
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [enforceSectionTimer, setEnforceSectionTimer] = useState(false);
  const [autoSubmitSection, setAutoSubmitSection] = useState(true);
  const [displayMode, setDisplayMode] = useState<'static' | 'randomized'>('randomized');
  const [randomizeQuestions, setRandomizeQuestions] = useState(true);
  const [randomizeOptions, setRandomizeOptions] = useState(true);
  const [preventBacktracking, setPreventBacktracking] = useState(false);
  const [status, setStatus] = useState<'draft' | 'published'>('draft');

  // Load reference catalogs
  useEffect(() => {
    if (!open) return;
    apiClient.learning.topics.list().then((r) => setLearningTopics(r?.data ?? [])).catch(() => {});
    apiService.assessment.getQuestionTags().then((r) => setQuestionTags(r?.data ?? [])).catch(() => {});
  }, [open]);

  // Hydrate form when dialog opens
  useEffect(() => {
    if (!open) return;
    setStep(1);
    setActiveSectionIdx(0);
    if (editingBlueprint) {
      setCode(editingBlueprint.code || `PKG-${editingBlueprint.id}`);
      setName(editingBlueprint.name || '');
      setDescription(editingBlueprint.description || '');
      setLearningTopicId(editingBlueprint.learning_topic_id ? String(editingBlueprint.learning_topic_id) : '');
      setSelectedTagIds(Array.isArray(editingBlueprint.assessment_tag_ids) ? editingBlueprint.assessment_tag_ids.map(Number) : []);
      setVisualMode((editingBlueprint.visual_mode as VisualMode) || 'standard');
      const secList = (editingBlueprint.sections ?? []).map((s, idx) => ({
        id: s.id ?? idx + 1,
        subject: s.subject || `Sub-Tes ${idx + 1}`,
        sort_order: s.sort_order ?? idx + 1,
        transition_mode: (s.transition_mode === 'intermission_break' ? 'intermission_break' : 'direct_continuous') as 'direct_continuous' | 'intermission_break',
        break_duration_seconds: Number(s.break_duration_seconds || 0),
        section_timer_minutes: s.section_timer_minutes ?? null,
        questions: Array.isArray(s.questions) ? s.questions : [],
      }));
      setSections(secList.length > 0 ? secList : [
        { id: 1, subject: 'Sub-Tes 1', sort_order: 1, transition_mode: 'direct_continuous', break_duration_seconds: 0, section_timer_minutes: 30, questions: [] },
      ]);
      setAutoGroupContext(editingBlueprint.auto_group_context !== false);
      setScoringMode(normalizeScoring(editingBlueprint.scoring_mode));
      setIrtEngine(editingBlueprint.irt_config?.engine || 'irt');
      setIrtModel(editingBlueprint.irt_config?.model || '2pl');
      setIrtScale(editingBlueprint.irt_config?.output_scale || '100_1000');
      setNegativeEnabled(Boolean(editingBlueprint.negative_marking_enabled ?? editingBlueprint.negative_marking));
      setNegCorrect(Number(editingBlueprint.negative_rules?.correct ?? 4));
      setNegWrong(Number(editingBlueprint.negative_rules?.wrong ?? -1));
      setNegUnanswered(Number(editingBlueprint.negative_rules?.unanswered ?? 0));
      setTimerMode(editingBlueprint.timer_mode === 'no_limit' ? 'no_limit' : 'countdown');
      setDurationMinutes(Number(editingBlueprint.duration_minutes || 90));
      setEnforceSectionTimer(Boolean(editingBlueprint.enforce_section_timer));
      setAutoSubmitSection(editingBlueprint.auto_submit_section !== false);
      setDisplayMode(editingBlueprint.question_display_mode === 'static' ? 'static' : 'randomized');
      setRandomizeQuestions(editingBlueprint.randomize_question_order !== undefined ? Boolean(editingBlueprint.randomize_question_order) : Boolean(editingBlueprint.randomize));
      setRandomizeOptions(Boolean(editingBlueprint.randomize_option_order));
      setPreventBacktracking(Boolean(editingBlueprint.prevent_backtracking));
      setStatus(editingBlueprint.status === 'published' ? 'published' : 'draft');
    } else {
      setCode(`PKG-${Math.floor(100 + Math.random() * 899)}`);
      setName('');
      setDescription('');
      setLearningTopicId('');
      setSelectedTagIds([]);
      setVisualMode('cpns');
      setSections([
        { id: 1, subject: 'Sub-Assessment 1', sort_order: 1, transition_mode: 'direct_continuous', break_duration_seconds: 0, section_timer_minutes: 30, questions: [] },
      ]);
      setAutoGroupContext(true);
      setScoringMode('same_weight');
      setSameWeightPoints(1);
      setIrtEngine('irt');
      setIrtModel('2pl');
      setIrtScale('100_1000');
      setNegativeEnabled(false);
      setNegCorrect(4);
      setNegWrong(-1);
      setNegUnanswered(0);
      setTimerMode('countdown');
      setDurationMinutes(60);
      setEnforceSectionTimer(false);
      setAutoSubmitSection(true);
      setDisplayMode('randomized');
      setRandomizeQuestions(true);
      setRandomizeOptions(true);
      setPreventBacktracking(false);
      setStatus('draft');
    }
  }, [open, editingBlueprint]);

  // Fetch Question Bank items when on Step 3
  useEffect(() => {
    if (!open || step !== 3) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setQLoading(true);
      try {
        const res = await apiService.assessment.getQuestions({
          search: qSearch.trim() || undefined,
          learning_topic_id: qTopicFilter !== 'all' ? qTopicFilter : undefined,
          difficulty: qDifficultyFilter !== 'all' ? qDifficultyFilter : undefined,
          tag_id: qTagFilter !== 'all' ? qTagFilter : undefined,
          type: qTypeFilter !== 'all' ? qTypeFilter : undefined,
          per_page: 100,
        });
        if (cancelled) return;
        let items: BlueprintQuestionEntry[] = Array.isArray(res?.data) ? res.data : [];
        if (qMaxSeconds && Number(qMaxSeconds) > 0) {
          items = items.filter((q) => Number(q.estimated_seconds || 60) <= Number(qMaxSeconds));
        }
        setBankQuestions(items);
      } catch {
        if (!cancelled) setBankQuestions([]);
      } finally {
        if (!cancelled) setQLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, step, qSearch, qTopicFilter, qDifficultyFilter, qTagFilter, qTypeFilter, qMaxSeconds]);

  // Summary calculations
  const totalQuestions = useMemo(
    () => sections.reduce((sum, s) => sum + s.questions.length, 0),
    [sections]
  );

  const estimatedTotalSeconds = useMemo(
    () => sections.reduce((sum, s) => sum + s.questions.reduce((qs, q) => qs + Number(q.estimated_seconds || 60), 0), 0),
    [sections]
  );

  const maxScoreEstimate = useMemo(() => {
    if (scoringMode === 'irt_classical') {
      return irtScale === '100_1000' ? '1000' : '100';
    }
    if (scoringMode === 'scale_score') {
      const topOpt = Math.max(...Object.values(globalScaleWeights), 5);
      return String(totalQuestions * topOpt);
    }
    if (scoringMode === 'custom_weight') {
      return String(
        sections.reduce((sum, s) => sum + s.questions.reduce((qs, q) => qs + Number(q.custom_weight ?? 1), 0), 0)
      );
    }
    const unit = negativeEnabled ? Math.max(1, negCorrect) : Math.max(1, sameWeightPoints);
    return String(totalQuestions * unit);
  }, [scoringMode, irtScale, globalScaleWeights, totalQuestions, sections, negativeEnabled, negCorrect, sameWeightPoints]);

  const toggleTag = (id: number) => {
    setSelectedTagIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const addSection = () => {
    setSections((prev) => [
      ...prev,
      {
        id: Date.now(),
        subject: `Sub-Assessment ${prev.length + 1}`,
        sort_order: prev.length + 1,
        transition_mode: 'direct_continuous',
        break_duration_seconds: 0,
        section_timer_minutes: 30,
        questions: [],
      },
    ]);
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= sections.length) return;
    const copy = [...sections];
    [copy[idx], copy[next]] = [copy[next], copy[idx]];
    setSections(copy.map((s, i) => ({ ...s, sort_order: i + 1 })));
  };

  const toggleQuestionInActiveSection = (q: BlueprintQuestionEntry) => {
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== activeSectionIdx) return sec;
        const exists = sec.questions.some((x) => x.id === q.id);
        let updated: BlueprintQuestionEntry[];
        if (exists) {
          updated = sec.questions.filter((x) => x.id !== q.id);
        } else {
          const entry: BlueprintQuestionEntry = {
            ...q,
            custom_weight: q.custom_weight ?? 1,
            option_scores: q.option_scores || { ...globalScaleWeights },
          };
          updated = [...sec.questions, entry];
          // Auto-group questions that share the same context_id
          if (autoGroupContext && entry.context_id) {
            const firstMatch = sec.questions.findIndex((x) => x.context_id === entry.context_id);
            if (firstMatch >= 0) {
              updated = [...sec.questions];
              updated.splice(firstMatch + 1, 0, entry);
            }
          }
        }
        return { ...sec, questions: updated };
      })
    );
  };

  const moveQuestionInSection = (secIdx: number, qIdx: number, dir: -1 | 1) => {
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== secIdx) return sec;
        const next = qIdx + dir;
        if (next < 0 || next >= sec.questions.length) return sec;
        const copy = [...sec.questions];
        [copy[qIdx], copy[next]] = [copy[next], copy[qIdx]];
        return { ...sec, questions: copy };
      })
    );
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setStep(1);
      alertActions.error('Nama wajib diisi', 'Masukkan judul paket Assessment di Step 1.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: code.trim() || undefined,
        name: name.trim(),
        description: description.trim(),
        learning_topic_id: learningTopicId ? Number(learningTopicId) : null,
        assessment_tag_ids: selectedTagIds,
        visual_mode: visualMode,
        scoring_mode: scoringMode,
        irt_config: {
          engine: irtEngine,
          model: irtEngine === 'ctt' ? 'proportional' : irtModel === 'proportional' ? '2pl' : irtModel,
          output_scale: irtScale,
        },
        negative_marking_enabled: negativeEnabled,
        negative_marking: negativeEnabled,
        negative_rules: { correct: Number(negCorrect), wrong: Number(negWrong), unanswered: Number(negUnanswered) },
        auto_group_context: autoGroupContext,
        timer_mode: timerMode,
        duration_minutes: timerMode === 'no_limit' ? 0 : Math.max(1, Number(durationMinutes) || 60),
        enforce_section_timer: enforceSectionTimer,
        auto_submit_section: autoSubmitSection,
        question_display_mode: displayMode,
        randomize_question_order: randomizeQuestions,
        randomize: randomizeQuestions,
        randomize_option_order: randomizeOptions,
        prevent_backtracking: preventBacktracking,
        status,
        sections: sections.map((s, idx) => ({
          id: idx + 1,
          subject: s.subject.trim() || `Sub-Assessment ${idx + 1}`,
          sort_order: idx + 1,
          transition_mode: s.transition_mode,
          break_duration_seconds: s.transition_mode === 'intermission_break' ? Math.max(0, Number(s.break_duration_seconds) || 0) : 0,
          section_timer_minutes: s.section_timer_minutes ? Number(s.section_timer_minutes) : null,
          num_questions: s.questions.length,
          question_ids: s.questions.map((q) => q.id),
          question_configs: s.questions.map((q) => ({
            question_id: q.id,
            custom_weight: scoringMode === 'same_weight' ? sameWeightPoints : Number(q.custom_weight ?? 1),
            option_scores: scoringMode === 'scale_score' ? (q.option_scores || globalScaleWeights) : undefined,
          })),
        })),
      };

      if (editingBlueprint?.id) {
        await apiService.assessment.updateBlueprint(editingBlueprint.id, payload);
        alertActions.success('Blueprint Diperbarui', `${name.trim()} berhasil disimpan.`);
      } else {
        await apiService.assessment.createBlueprint(payload);
        alertActions.success('Blueprint Dibuat', `${name.trim()} siap digunakan pada Program.`);
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      alertActions.error('Gagal Menyimpan Blueprint', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const activeSection = sections[activeSectionIdx] || sections[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl max-h-[92vh] flex flex-col gap-0 p-0 overflow-hidden border border-border bg-card">
        {/* Top Header */}
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                {editingBlueprint ? `Edit Assessment Blueprint — ${editingBlueprint.code || `#${editingBlueprint.id}`}` : 'Assessment Blueprint Builder (5 Langkah)'}
              </DialogTitle>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Layer 2 (Master Package) · Aturan pelaksanaan &amp; anti-cheat diatur terpisah di Workspace &gt; Program.
              </p>
            </div>
            <Badge variant="outline" className="text-[10px] border-chart-3/30 bg-chart-3/10 text-chart-3">
              System → Student
            </Badge>
          </div>

          {/* Stepper */}
          <div className="mt-4 grid grid-cols-5 gap-1.5">
            {STEPS.map((s) => {
              const active = step === s.id;
              const done = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition ${
                    active
                      ? 'border-chart-3 bg-chart-3/10 text-foreground'
                      : done
                        ? 'border-chart-2/30 bg-chart-2/5 text-foreground'
                        : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                    <span
                      className={`flex size-4 items-center justify-center rounded-full text-[10px] tabular-nums ${
                        active
                          ? 'bg-chart-3 text-white'
                          : done
                            ? 'bg-chart-2 text-white'
                            : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {done ? <Check className="size-2.5" /> : s.id}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </div>
                  <span className="mt-0.5 hidden truncate text-[10px] text-muted-foreground sm:block">{s.desc}</span>
                </button>
              );
            })}
          </div>
        </DialogHeader>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* STEP 1: Basic Info */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Kode Paket</Label>
                  <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="TRY-CPNS-01" className="h-9 text-xs font-mono" />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold">
                    Judul Assessment <span className="text-destructive">*</span>
                  </Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Tryout SKD CPNS Nasional Batch 1" className="h-9 text-xs" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Petunjuk Teknis / Deskripsi</Label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Tuliskan panduan pengerjaan untuk siswa sebelum ujian dimulai..."
                  className="w-full rounded-md border border-input bg-background p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Learning Topic (Menu Material)</Label>
                  <select
                    value={learningTopicId}
                    onChange={(e) => setLearningTopicId(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
                  >
                    <option value="">-- Lintas Topik / Umum --</option>
                    {learningTopics.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold flex items-center gap-1">
                      <Tag className="size-3.5 text-chart-3" /> Assessment Tags (Khusus Paket)
                    </Label>
                    <button type="button" onClick={onOpenTagManager} className="text-[11px] font-medium text-chart-3 hover:underline">
                      + Kelola Tag
                    </button>
                  </div>
                  <div className="flex min-h-9 flex-wrap gap-1.5 rounded-md border border-input bg-background p-2">
                    {tags.length === 0 ? (
                      <span className="text-[11px] text-muted-foreground">Belum ada tag. Klik Kelola Tag.</span>
                    ) : (
                      tags.map((t) => {
                        const active = selectedTagIds.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTag(t.id)}
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                              active ? tagBadgeClass(t.color_token) : 'border-border bg-muted/50 text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {active && '✓ '}{t.name}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold">Visual Mode (Antarmuka Pengerjaan Siswa)</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {VISUAL_MODES.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setVisualMode(m.value)}
                      className={`rounded-xl border p-3 text-left transition ${
                        visualMode === m.value
                          ? 'border-chart-3 bg-chart-3/10 text-foreground'
                          : 'border-border bg-muted/30 text-muted-foreground hover:border-foreground/30'
                      }`}
                    >
                      <p className="text-xs font-bold text-foreground">{m.label}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{m.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Sub-Assessment Structure */}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    <Layers className="size-4 text-chart-3" /> Struktur Sub-Assessment &amp; Intermission
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Atur urutan seksi ujian serta apakah lanjut otomatis atau memakai jeda istirahat terbatas.
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={addSection} className="gap-1.5 text-xs">
                  <Plus className="size-3.5" /> Tambah Sub-Assessment
                </Button>
              </div>

              <div className="space-y-2.5">
                {sections.map((sec, idx) => (
                  <div key={sec.id ?? idx} className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex flex-col">
                        <button type="button" disabled={idx === 0} onClick={() => moveSection(idx, -1)} className="text-muted-foreground hover:text-foreground disabled:opacity-30">
                          <ChevronUp className="size-3.5" />
                        </button>
                        <button type="button" disabled={idx === sections.length - 1} onClick={() => moveSection(idx, 1)} className="text-muted-foreground hover:text-foreground disabled:opacity-30">
                          <ChevronDown className="size-3.5" />
                        </button>
                      </div>
                      <Badge variant="outline" className="tabular-nums text-[10px]">#{idx + 1}</Badge>
                      <Input
                        value={sec.subject}
                        onChange={(e) => setSections((p) => p.map((s, i) => (i === idx ? { ...s, subject: e.target.value } : s)))}
                        placeholder="Judul Sub-Assessment"
                        className="h-9 flex-1 min-w-44 text-xs font-semibold"
                      />
                      <Badge variant="secondary" className="text-[10px] tabular-nums">{sec.questions.length} soal</Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={sections.length <= 1}
                        onClick={() => setSections((p) => p.filter((_, i) => i !== idx))}
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive disabled:opacity-30"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">Flow / Intermission Type</label>
                        <select
                          value={sec.transition_mode}
                          onChange={(e) =>
                            setSections((p) =>
                              p.map((s, i) =>
                                i === idx ? { ...s, transition_mode: e.target.value as 'direct_continuous' | 'intermission_break' } : s
                              )
                            )
                          }
                          className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground"
                        >
                          <option value="direct_continuous">Direct Continuous (Tanpa Jeda)</option>
                          <option value="intermission_break">Intermission Break (Ada Jeda)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">Durasi Jeda (Detik)</label>
                        <Input
                          type="number"
                          min={0}
                          disabled={sec.transition_mode !== 'intermission_break'}
                          value={sec.break_duration_seconds}
                          onChange={(e) =>
                            setSections((p) => p.map((s, i) => (i === idx ? { ...s, break_duration_seconds: Number(e.target.value) } : s)))
                          }
                          className="h-8 text-xs tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">Timer Khusus Seksi (Menit)</label>
                        <Input
                          type="number"
                          min={0}
                          placeholder="Ikut timer global"
                          value={sec.section_timer_minutes ?? ''}
                          onChange={(e) =>
                            setSections((p) =>
                              p.map((s, i) => (i === idx ? { ...s, section_timer_minutes: e.target.value ? Number(e.target.value) : null } : s))
                            )
                          }
                          className="h-8 text-xs tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: Question Selector */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {sections.map((sec, idx) => (
                    <button
                      key={sec.id ?? idx}
                      type="button"
                      onClick={() => setActiveSectionIdx(idx)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        activeSectionIdx === idx
                          ? 'border-chart-3 bg-chart-3 text-white'
                          : 'border-border bg-muted/50 text-foreground hover:bg-muted'
                      }`}
                    >
                      {sec.subject} ({sec.questions.length})
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-foreground">
                  <Switch checked={autoGroupContext} onCheckedChange={setAutoGroupContext} />
                  <span>Auto-Group by Context (Wacana)</span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Left: Question Bank browser */}
                <div className="flex flex-col rounded-xl border border-border bg-muted/20 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <ListChecks className="size-3.5 text-chart-3" /> Bank Soal (Layer 1)
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">{bankQuestions.length} soal ditemukan</span>
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input value={qSearch} onChange={(e) => setQSearch(e.target.value)} placeholder="Cari teks soal..." className="h-8 pl-8 text-xs" />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    <select value={qTopicFilter} onChange={(e) => setQTopicFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-[11px]">
                      <option value="all">Semua Topik</option>
                      {learningTopics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                    <select value={qDifficultyFilter} onChange={(e) => setQDifficultyFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-[11px]">
                      <option value="all">Semua Level</option>
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                      <option value="hots">HOTS</option>
                    </select>
                    <select value={qTagFilter} onChange={(e) => setQTagFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-[11px]">
                      <option value="all">Semua Tag Soal</option>
                      {questionTags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                    <select value={qTypeFilter} onChange={(e) => setQTypeFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-[11px]">
                      <option value="all">Semua Tipe</option>
                      <option value="single_choice">Pilihan Ganda</option>
                      <option value="mcma">MCMA</option>
                      <option value="true_false">Benar / Salah</option>
                      <option value="short_answer">Isian Singkat</option>
                      <option value="scale_score">Skala 1–5</option>
                    </select>
                    <Input
                      type="number"
                      min={0}
                      placeholder="Maks detik"
                      value={qMaxSeconds}
                      onChange={(e) => setQMaxSeconds(e.target.value)}
                      className="h-8 text-[11px] sm:col-span-2 tabular-nums"
                    />
                  </div>
                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {qLoading ? (
                      <div className="flex items-center justify-center py-8"><Loader2 className="size-4 animate-spin text-chart-3" /></div>
                    ) : bankQuestions.length === 0 ? (
                      <p className="py-8 text-center text-xs text-muted-foreground">Tidak ada soal yang cocok.</p>
                    ) : (
                      bankQuestions.map((q) => {
                        const checked = activeSection?.questions.some((x) => x.id === q.id);
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => toggleQuestionInActiveSection(q)}
                            className={`flex w-full items-start gap-2 rounded-lg border p-2.5 text-left transition ${
                              checked
                                ? 'border-chart-3 bg-chart-3/10'
                                : 'border-border bg-background hover:border-chart-3/40'
                            }`}
                          >
                            <span className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${checked ? 'border-chart-3 bg-chart-3 text-white' : 'border-border'}`}>
                              {checked && <Check className="size-2.5" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-2 text-xs font-medium text-foreground">{q.stem}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                                <span className="tabular-nums">#{q.id}</span>
                                <span>·</span>
                                <span className="uppercase">{q.difficulty || 'medium'}</span>
                                <span>·</span>
                                <span className="tabular-nums">{q.estimated_seconds || 60}d</span>
                                {q.context_id && (
                                  <Badge variant="outline" className="text-[9px] py-0 border-chart-2/40 text-chart-2">Wacana #{q.context_id}</Badge>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right: Selected questions in active section */}
                <div className="flex flex-col rounded-xl border border-border bg-background p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground truncate">
                      Terpilih di: {activeSection?.subject}
                    </span>
                    <Badge variant="secondary" className="text-[10px] tabular-nums">
                      {activeSection?.questions.length ?? 0} soal
                    </Badge>
                  </div>
                  <div className="max-h-96 space-y-1.5 overflow-y-auto pr-1">
                    {!activeSection || activeSection.questions.length === 0 ? (
                      <p className="py-10 text-center text-xs text-muted-foreground">
                        Klik soal di sebelah kiri untuk memasukkannya ke seksi ini.
                      </p>
                    ) : (
                      activeSection.questions.map((q, qIdx) => (
                        <div key={`${q.id}-${qIdx}`} className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-2.5 py-2">
                          <span className="w-5 text-center text-[10px] font-bold text-muted-foreground tabular-nums">{qIdx + 1}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs text-foreground">{q.stem}</p>
                            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                              <span className="tabular-nums">{q.estimated_seconds || 60}d</span>
                              {q.context_id && <span className="text-chart-2">· Wacana #{q.context_id}</span>}
                            </div>
                          </div>
                          <button type="button" disabled={qIdx === 0} onClick={() => moveQuestionInSection(activeSectionIdx, qIdx, -1)} className="text-muted-foreground hover:text-foreground disabled:opacity-30">
                            <ChevronUp className="size-3.5" />
                          </button>
                          <button type="button" disabled={qIdx === activeSection.questions.length - 1} onClick={() => moveQuestionInSection(activeSectionIdx, qIdx, 1)} className="text-muted-foreground hover:text-foreground disabled:opacity-30">
                            <ChevronDown className="size-3.5" />
                          </button>
                          <button type="button" onClick={() => toggleQuestionInActiveSection(q)} className="text-muted-foreground hover:text-destructive">
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Scoring & Weighting Engine */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { id: 'same_weight', title: 'Same Weight', desc: 'Bobot seragam tiap soal' },
                  { id: 'custom_weight', title: 'Custom Weight', desc: 'Bobot khusus per butir' },
                  { id: 'scale_score', title: 'Scale Score (TKP)', desc: 'Skor bertingkat opsi A–E' },
                  { id: 'irt_classical', title: 'IRT / Classical', desc: 'Kalibrasi kohort 1PL/2PL/3PL/CTT' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setScoringMode(m.id as ScoringMode)}
                    className={`rounded-xl border p-3 text-left transition ${
                      scoringMode === m.id ? 'border-chart-3 bg-chart-3/10' : 'border-border bg-muted/30 hover:border-foreground/30'
                    }`}
                  >
                    <p className="text-xs font-bold text-foreground">{m.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{m.desc}</p>
                  </button>
                ))}
              </div>

              {scoringMode === 'same_weight' && (
                <div className="rounded-xl border border-border bg-muted/30 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-foreground">Poin per Jawaban Benar</p>
                    <p className="text-[11px] text-muted-foreground">Berlaku sama rata untuk seluruh butir soal pada paket ini.</p>
                  </div>
                  <Input
                    type="number"
                    min={1}
                    value={sameWeightPoints}
                    onChange={(e) => setSameWeightPoints(Math.max(1, Number(e.target.value) || 1))}
                    className="h-9 w-28 text-xs tabular-nums"
                  />
                </div>
              )}

              {scoringMode === 'scale_score' && (
                <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-foreground">Bobot Skala Opsi A–E (Default TKP)</p>
                    <p className="text-[11px] text-muted-foreground">Tidak ada nilai negatif; setiap pilihan memberi poin sesuai bobot.</p>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {['A', 'B', 'C', 'D', 'E'].map((k) => (
                      <div key={k} className="space-y-1 text-center">
                        <label className="text-xs font-bold text-foreground">{k}</label>
                        <Input
                          type="number"
                          value={globalScaleWeights[k] ?? 0}
                          onChange={(e) => setGlobalScaleWeights((prev) => ({ ...prev, [k]: Number(e.target.value) || 0 }))}
                          className="h-8 text-center text-xs tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {scoringMode === 'custom_weight' && (
                <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3 max-h-64 overflow-y-auto">
                  <p className="text-xs font-bold text-foreground">Bobot Khusus Per Butir Soal</p>
                  {sections.map((sec, sIdx) => (
                    <div key={sec.id ?? sIdx} className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-chart-3">{sec.subject}</p>
                      {sec.questions.map((q, qIdx) => (
                        <div key={`${q.id}-${qIdx}`} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5">
                          <span className="truncate text-xs text-foreground flex-1">#{qIdx + 1} · {q.stem}</span>
                          <Input
                            type="number"
                            min={0}
                            step="0.5"
                            value={q.custom_weight ?? 1}
                            onChange={(e) =>
                              setSections((prev) =>
                                prev.map((s, si) =>
                                  si !== sIdx
                                    ? s
                                    : {
                                        ...s,
                                        questions: s.questions.map((item, qi) =>
                                          qi === qIdx ? { ...item, custom_weight: Number(e.target.value) || 0 } : item
                                        ),
                                      }
                                )
                              )
                            }
                            className="h-7 w-20 text-right text-xs tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              {scoringMode === 'irt_classical' && (
                <div className="space-y-3 rounded-xl border border-chart-3/30 bg-chart-3/5 p-4">
                  <div className="flex items-start gap-2.5 text-xs text-foreground">
                    <AlertCircle className="size-4 text-chart-3 mt-0.5 shrink-0" />
                    <p>
                      Saat siswa submit, sistem menyimpan <strong>Raw Score</strong> terlebih dahulu. Nilai akhir (theta/skala) dihitung setelah kohort selesai melalui menu <strong>Monitor &gt; Item Analytics</strong> lalu dirilis dengan tombol <strong>Publish Hasil</strong>.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-muted-foreground">Engine</label>
                      <select
                        value={irtEngine}
                        onChange={(e) => {
                          const v = e.target.value as 'irt' | 'ctt';
                          setIrtEngine(v);
                          if (v === 'ctt') setIrtModel('proportional');
                          else if (irtModel === 'proportional') setIrtModel('2pl');
                        }}
                        className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                      >
                        <option value="irt">IRT (Item Response Theory)</option>
                        <option value="ctt">CTT (Classical Test Theory)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-muted-foreground">Model Psikometrik</label>
                      <select
                        value={irtModel}
                        onChange={(e) => setIrtModel(e.target.value as '1pl' | '2pl' | '3pl' | 'proportional')}
                        disabled={irtEngine === 'ctt'}
                        className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs disabled:opacity-60"
                      >
                        {irtEngine === 'ctt' ? (
                          <option value="proportional">CTT Proportional Weighting</option>
                        ) : (
                          <>
                            <option value="1pl">Rasch 1PL (Difficulty)</option>
                            <option value="2pl">2PL (Difficulty + Discrimination)</option>
                            <option value="3pl">3PL (+ Guessing Factor)</option>
                          </>
                        )}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-muted-foreground">Skala Output</label>
                      <select value={irtScale} onChange={(e) => setIrtScale(e.target.value as '0_100' | '100_1000')} className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs">
                        <option value="0_100">Skala 0 – 100</option>
                        <option value="100_1000">Skala 100 – 1000 (UTBK/SNBT)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Negative Marking */}
              {scoringMode !== 'scale_score' && scoringMode !== 'irt_classical' && (
                <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-foreground">Negative Marking Rules</p>
                      <p className="text-[11px] text-muted-foreground">Contoh standar OSN/SBMPTN: Benar +4, Salah -1, Kosong 0.</p>
                    </div>
                    <Switch checked={negativeEnabled} onCheckedChange={setNegativeEnabled} />
                  </div>
                  {negativeEnabled && (
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-chart-2">Benar (+)</label>
                        <Input type="number" value={negCorrect} onChange={(e) => setNegCorrect(Number(e.target.value))} className="h-8 text-xs tabular-nums" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-destructive">Salah (-)</label>
                        <Input type="number" value={negWrong} onChange={(e) => setNegWrong(Number(e.target.value))} className="h-8 text-xs tabular-nums" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">Kosong (0)</label>
                        <Input type="number" value={negUnanswered} onChange={(e) => setNegUnanswered(Number(e.target.value))} className="h-8 text-xs tabular-nums" />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Timer & Display Rules */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Clock className="size-3.5 text-chart-3" /> Mode Timer
                  </Label>
                  <select value={timerMode} onChange={(e) => setTimerMode(e.target.value as 'countdown' | 'no_limit')} className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs">
                    <option value="countdown">Countdown Timer (Terbatas)</option>
                    <option value="no_limit">No Time Limit (Latihan Bebas)</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Total Durasi Global (Menit)</Label>
                  <Input
                    type="number"
                    min={1}
                    disabled={timerMode === 'no_limit'}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="h-9 text-xs tabular-nums"
                  />
                  <p className="text-[10px] text-muted-foreground tabular-nums">
                    Rekomendasi dari soal terpilih: {Math.max(1, Math.ceil(estimatedTotalSeconds / 60))} menit
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Enforce Section Timer</p>
                    <p className="text-[11px] text-muted-foreground">Kunci timer khusus per sub-assessment</p>
                  </div>
                  <Switch checked={enforceSectionTimer} onCheckedChange={setEnforceSectionTimer} />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Auto-Submit on Section End</p>
                    <p className="text-[11px] text-muted-foreground">Pindah otomatis saat waktu seksi habis</p>
                  </div>
                  <Switch checked={autoSubmitSection} onCheckedChange={setAutoSubmitSection} />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Acak Urutan Soal</p>
                    <p className="text-[11px] text-muted-foreground">Berbeda antar peserta</p>
                  </div>
                  <Switch
                    checked={randomizeQuestions}
                    onCheckedChange={(v) => {
                      setRandomizeQuestions(v);
                      setDisplayMode(v ? 'randomized' : 'static');
                    }}
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Acak Urutan Opsi</p>
                    <p className="text-[11px] text-muted-foreground">Pilihan A–E diacak per siswa</p>
                  </div>
                  <Switch checked={randomizeOptions} onCheckedChange={setRandomizeOptions} />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Prevent Backtracking</p>
                    <p className="text-[11px] text-muted-foreground">Siswa tidak dapat kembali ke soal sebelumnya</p>
                  </div>
                  <Switch checked={preventBacktracking} onCheckedChange={setPreventBacktracking} />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Status Publikasi Paket</p>
                    <p className="text-[11px] text-muted-foreground">Published agar dapat dipilih di Program</p>
                  </div>
                  <select value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-chart-2/30 bg-chart-2/5 p-3 text-xs text-muted-foreground flex items-start gap-2">
                <Sliders className="size-4 text-chart-2 mt-0.5 shrink-0" />
                <span>
                  <strong className="text-foreground">Pemisahan Layer 3:</strong> Aturan jadwal buka/tutup, maks. attempt, KKM, konversi grade, poin reward, kebijakan pembahasan, dan anti-cheat checklist diatur di <strong className="text-foreground">Workspace &gt; Program</strong> saat paket ini dilampirkan.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Summary Bar + Footer Nav */}
        <div className="shrink-0 border-t border-border bg-muted/50 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <Calculator className="size-3.5 text-chart-3" />
              Ringkasan:
            </span>
            <span className="text-muted-foreground tabular-nums">
              <strong className="text-foreground">{sections.length}</strong> seksi
            </span>
            <span className="text-muted-foreground tabular-nums">
              <strong className="text-foreground">{totalQuestions}</strong> soal
            </span>
            <span className="text-muted-foreground tabular-nums">
              est. <strong className="text-foreground">{Math.round(estimatedTotalSeconds / 60)}</strong> mnt
            </span>
            <Badge variant="outline" className="border-chart-3/40 bg-chart-3/10 text-chart-3 tabular-nums text-[11px] font-bold">
              <Sparkles className="size-3 mr-1" /> Maks. Skor: {maxScoreEstimate}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button type="button" variant="outline" size="sm" onClick={() => setStep((s) => s - 1)} className="gap-1 text-xs">
                <ArrowLeft className="size-3.5" /> Kembali
              </Button>
            )}
            {step < 5 ? (
              <Button type="button" size="sm" onClick={() => setStep((s) => s + 1)} className="gap-1 bg-chart-3 text-white hover:bg-chart-3/90 text-xs">
                Lanjut <ArrowRight className="size-3.5" />
              </Button>
            ) : (
              <Button type="button" size="sm" disabled={saving} onClick={handleSave} className="gap-1.5 bg-chart-3 text-white hover:bg-chart-3/90 text-xs">
                {saving ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                {editingBlueprint ? 'Perbarui Blueprint' : 'Simpan Blueprint'}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
