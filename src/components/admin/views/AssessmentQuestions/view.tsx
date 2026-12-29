'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Edit2,
  Eye,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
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
import { Textarea } from '@/components/ui/textarea';
import { apiService } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { QuestionInteractivePreview } from '../AssessmentShared/QuestionInteractivePreview';
import { TaxonomyManagerDialog } from '../AssessmentShared/TaxonomyManagerDialog';
import {
  type AssessmentContextRecord,
  type AssessmentQuestionRecord,
  DIFFICULTY_META,
  type LearningTopicOption,
  QUESTION_TYPES,
  QUESTION_TYPE_MAP,
  type QuestionTypeKey,
  STATUS_META,
  type TaxonomyItem,
  formatEstimateTime,
  stripMarkupPreview,
} from '../AssessmentShared/types';
import { QuestionWizard } from './QuestionWizard';

interface QuestionStats {
  total_questions: number;
  total_tags: number;
  pending_review: number;
  by_type: Record<QuestionTypeKey, number>;
}

interface QuestionBankViewProps {
  data?: {
    action?: 'create' | 'filter_tag';
    prefillContextId?: number;
    filterTagId?: number;
    filterTagName?: string;
    nonce?: number;
  };
}

const PAGE_SIZES = [10, 20, 30];

export default function AssessmentQuestionsView({ data }: QuestionBankViewProps) {
  const [questions, setQuestions] = useState<AssessmentQuestionRecord[]>([]);
  const [contexts, setContexts] = useState<AssessmentContextRecord[]>([]);
  const [learningTopics, setLearningTopics] = useState<LearningTopicOption[]>([]);
  const [questionTags, setQuestionTags] = useState<TaxonomyItem[]>([]);
  const [stats, setStats] = useState<QuestionStats>({
    total_questions: 0,
    total_tags: 0,
    pending_review: 0,
    by_type: {
      single_choice: 0,
      mcma: 0,
      true_false: 0,
      short_answer: 0,
      matching: 0,
      hotspot: 0,
      essay: 0,
    },
  });

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Modes
  const [mode, setMode] = useState<'list' | 'wizard'>('list');
  const [editingQuestion, setEditingQuestion] = useState<AssessmentQuestionRecord | null>(null);
  const [prefillContextId, setPrefillContextId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [contextFilter, setContextFilter] = useState<string>('all');
  const [learningTopicFilter, setLearningTopicFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Floating panel
  const [panelOpen, setPanelOpen] = useState(false);

  // Selection for Bulk Review
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Dialogs
  const [isTagModalOpen, setIsTagModalOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<AssessmentQuestionRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AssessmentQuestionRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Single Review & Mentor Points Modal
  const [reviewTarget, setReviewTarget] = useState<AssessmentQuestionRecord | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject'>('approve');
  const [reviewPoints, setReviewPoints] = useState<number>(10);
  const [reviewNotes, setReviewNotes] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Bulk Review Modal
  const [isBulkReviewOpen, setIsBulkReviewOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState<'approve' | 'reject'>('approve');
  const [bulkPoints, setBulkPoints] = useState<number>(10);
  const [bulkNotes, setBulkNotes] = useState('');

  const loadReferenceData = useCallback(async () => {
    try {
      const [ctxRes, ltRes, tagRes] = await Promise.all([
        apiService.assessment.getContexts({ all: 1 }),
        apiService.learning.topics.list().catch(() => ({ data: [] })),
        apiService.assessment.getQuestionTags(),
      ]);
      setContexts(Array.isArray(ctxRes?.data) ? ctxRes.data : []);
      setLearningTopics(Array.isArray(ltRes?.data) ? ltRes.data : []);
      setQuestionTags(Array.isArray(tagRes?.data) ? tagRes.data : []);
    } catch {
      // keep existing state on transient error
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.assessment.getQuestions({
        search: search.trim() || undefined,
        type: typeFilter !== 'all' ? typeFilter : undefined,
        difficulty: difficultyFilter !== 'all' ? difficultyFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        context_id: contextFilter !== 'all' ? contextFilter : undefined,
        learning_topic_id: learningTopicFilter !== 'all' ? learningTopicFilter : undefined,
        tag_id: tagFilter !== 'all' ? tagFilter : undefined,
        page,
        per_page: perPage,
      });
      setQuestions(Array.isArray(res?.data) ? res.data : []);
      if (res?.stats) setStats(res.stats);
      if (res?.meta) {
        setTotalPages(Number(res.meta.last_page || 1));
        setTotalItems(Number(res.meta.total || 0));
      }
      setSelectedIds([]);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Gagal memuat daftar Question Bank.'));
      setQuestions([]);
    } finally {
      setIsLoading(false);
    }
  }, [search, typeFilter, difficultyFilter, statusFilter, contextFilter, learningTopicFilter, tagFilter, page, perPage]);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  // Handle cross-tab navigation handoffs from Context Bank
  useEffect(() => {
    if (!data?.nonce) return;
    if (data.action === 'create' && data.prefillContextId) {
      setEditingQuestion(null);
      setPrefillContextId(data.prefillContextId);
      setMode('wizard');
    } else if (data.action === 'filter_tag' && data.filterTagId) {
      setMode('list');
      setTagFilter(String(data.filterTagId));
      setPage(1);
    }
  }, [data?.nonce, data?.action, data?.prefillContextId, data?.filterTagId]);

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) +
    (difficultyFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (contextFilter !== 'all' ? 1 : 0) +
    (learningTopicFilter !== 'all' ? 1 : 0) +
    (tagFilter !== 'all' ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setSearchDraft('');
    setTypeFilter('all');
    setDifficultyFilter('all');
    setStatusFilter('all');
    setContextFilter('all');
    setLearningTopicFilter('all');
    setTagFilter('all');
    setPage(1);
  };

  const openCreateWizard = (ctxId: number | null = null) => {
    setEditingQuestion(null);
    setPrefillContextId(ctxId);
    setMode('wizard');
  };

  const openEditWizard = (q: AssessmentQuestionRecord) => {
    setEditingQuestion(q);
    setPrefillContextId(q.context_id ?? null);
    setMode('wizard');
  };

  const handleSaveWizard = async (payload: Record<string, any>) => {
    try {
      if (editingQuestion) {
        await apiService.assessment.updateQuestion(editingQuestion.id, payload);
        alertActions.success('Question berhasil diperbarui.');
      } else {
        await apiService.assessment.createQuestion(payload);
        alertActions.success('Question baru berhasil ditambahkan.');
      }
      setMode('list');
      setEditingQuestion(null);
      setPrefillContextId(null);
      await Promise.all([loadQuestions(), loadReferenceData()]);
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menyimpan Question.'));
      throw err;
    }
  };

  const handleSubmitReview = async (q: AssessmentQuestionRecord) => {
    try {
      await apiService.assessment.submitQuestionReview(q.id);
      alertActions.success('Soal diajukan ke status Pending Review.');
      await loadQuestions();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal mengajukan review.'));
    }
  };

  const handleSingleReview = async () => {
    if (!reviewTarget) return;
    setIsSubmittingReview(true);
    try {
      if (reviewAction === 'approve') {
        await apiService.assessment.approveQuestion(reviewTarget.id, {
          points_rewarded: reviewPoints,
          review_notes: reviewNotes.trim() || undefined,
        });
        alertActions.success(`Soal disetujui (+${reviewPoints} poin mentor).`);
      } else {
        await apiService.assessment.rejectQuestion(reviewTarget.id, {
          review_notes: reviewNotes.trim() || 'Mohon diperbaiki sesuai pedoman.',
        });
        alertActions.success('Soal dikembalikan untuk revisi.');
      }
      setReviewTarget(null);
      await loadQuestions();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menyimpan keputusan review.'));
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleBulkReview = async () => {
    if (selectedIds.length === 0) return;
    setIsSubmittingReview(true);
    try {
      await apiService.assessment.bulkReviewQuestions({
        question_ids: selectedIds,
        action: bulkAction,
        points_rewarded: bulkAction === 'approve' ? bulkPoints : undefined,
        review_notes: bulkNotes.trim() || undefined,
      });
      alertActions.success(`Review massal selesai untuk ${selectedIds.length} soal.`);
      setIsBulkReviewOpen(false);
      setBulkNotes('');
      await loadQuestions();
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal memproses review massal.'));
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await apiService.assessment.deleteQuestion(deleteTarget.id);
      alertActions.success('Question berhasil dihapus.');
      setDeleteTarget(null);
      await Promise.all([loadQuestions(), loadReferenceData()]);
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal menghapus Question.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === questions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(questions.map((q) => q.id));
    }
  };

  // Render 3-Step Wizard Mode
  if (mode === 'wizard') {
    return (
      <>
        <QuestionWizard
          editingQuestion={editingQuestion}
          initialContextId={prefillContextId}
          contexts={contexts}
          learningTopics={learningTopics}
          questionTags={questionTags}
          onOpenTagManager={() => setIsTagModalOpen(true)}
          onCancel={() => {
            setMode('list');
            setEditingQuestion(null);
            setPrefillContextId(null);
          }}
          onSubmit={handleSaveWizard}
        />
        <TaxonomyManagerDialog
          open={isTagModalOpen}
          onOpenChange={setIsTagModalOpen}
          title="Kelola Tag Question"
          description="Tag khusus soal (terpisah dari Topic Context). Tag yang masih dipakai soal tidak dapat dihapus."
          itemLabel="Tag Question"
          usageLabel="soal"
          accent="chart-3"
          items={questionTags}
          getUsageCount={(item) => Number(item.questions_count || 0)}
          onCreate={async (name) => {
            await apiService.assessment.createQuestionTag({ name });
            await Promise.all([loadReferenceData(), loadQuestions()]);
          }}
          onUpdate={async (id, name) => {
            await apiService.assessment.updateQuestionTag(id, { name });
            await Promise.all([loadReferenceData(), loadQuestions()]);
          }}
          onDelete={async (id) => {
            await apiService.assessment.deleteQuestionTag(id);
            await Promise.all([loadReferenceData(), loadQuestions()]);
          }}
        />
      </>
    );
  }

  return (
    <div className="space-y-6 pb-24">
      {/* Main Header Card (chart-3 accent) */}
      <Card className="overflow-hidden border-border">
        <div className="flex flex-col gap-4 border-b border-border bg-chart-3/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-chart-3 text-white">
              <ClipboardCheck className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Question Bank
              </h1>
              <p className="text-xs text-muted-foreground">
                Bank soal 7 format dengan wizard 3 tahap, relasi dinamis wacana tanpa judul, dan alur Review Poin Mentor.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsBulkReviewOpen(true)}
                className="h-9 gap-1.5 whitespace-nowrap border-chart-4/50 bg-chart-4/10 text-chart-4 hover:bg-chart-4/20"
              >
                <CheckSquare className="size-3.5" />
                Review Massal ({selectedIds.length})
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsTagModalOpen(true)}
              className="h-9 gap-1.5 whitespace-nowrap bg-background"
            >
              <Tag className="size-3.5 text-chart-3" />
              Kelola Tag Question
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => openCreateWizard(null)}
              className="h-9 gap-1.5 whitespace-nowrap bg-chart-3 text-white hover:bg-chart-3/90"
            >
              <Plus className="size-4" />
              Tambah Question
            </Button>
          </div>
        </div>

        {/* Summary Statistics Row */}
        <div className="grid grid-cols-2 divide-y divide-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-3.5">
            <p className="text-xs text-muted-foreground">Total Question</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-foreground">
              {stats.total_questions}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsTagModalOpen(true)}
            className="px-5 py-3.5 text-left transition-colors hover:bg-muted/40"
          >
            <p className="text-xs text-muted-foreground">Total Question Tag</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-chart-3">
              {stats.total_tags}
            </p>
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter((prev) => (prev === 'pending_review' ? 'all' : 'pending_review'));
              setPage(1);
            }}
            className={cn(
              'col-span-2 px-5 py-3.5 text-left transition-colors hover:bg-muted/40 sm:col-span-1',
              statusFilter === 'pending_review' && 'bg-chart-4/10'
            )}
          >
            <p className="text-xs text-muted-foreground">Menunggu Review Mentor</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-chart-4">
              {stats.pending_review}
            </p>
          </button>
        </div>

        {/* Per-Type Breakdown Bar (Clickable Quick Filter) */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border bg-muted/20 px-4 py-2.5">
          <button
            type="button"
            onClick={() => {
              setTypeFilter('all');
              setPage(1);
            }}
            className={cn(
              'whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              typeFilter === 'all'
                ? 'bg-chart-3 text-white'
                : 'bg-background text-muted-foreground border border-border hover:text-foreground'
            )}
          >
            Semua Tipe <span className="ml-1 font-mono tabular-nums">{stats.total_questions}</span>
          </button>
          {QUESTION_TYPES.map((qt) => {
            const count = stats.by_type?.[qt.value] ?? 0;
            const active = typeFilter === qt.value;
            return (
              <button
                key={qt.value}
                type="button"
                onClick={() => {
                  setTypeFilter(active ? 'all' : qt.value);
                  setPage(1);
                }}
                className={cn(
                  'whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'border-chart-3 bg-chart-3 text-white'
                    : 'border-border bg-background text-foreground hover:border-chart-3/50'
                )}
              >
                {qt.shortLabel}{' '}
                <span className={cn('ml-1 font-mono tabular-nums', active ? 'text-white/90' : 'text-muted-foreground')}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Active Filter Indicator */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          <span>
            Filter aktif: <strong className="text-foreground">{activeFilterCount}</strong> · Menampilkan{' '}
            <strong className="tabular-nums text-foreground">{totalItems}</strong> soal
            {tagFilter !== 'all' && (
              <>
                {' '}· Tag:{' '}
                <strong className="text-chart-3">
                  {questionTags.find((t) => String(t.id) === tagFilter)?.name || `#${tagFilter}`}
                </strong>
              </>
            )}
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={resetFilters} className="h-7 gap-1 text-xs">
            <RotateCcw className="size-3" /> Reset Filter
          </Button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errorMsg}
        </div>
      )}

      {/* List / Grid Content */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card py-16 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin text-chart-3" />
          Memuat data Question Bank...
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <ClipboardCheck className="mx-auto mb-3 size-8 text-muted-foreground/60" />
          <h3 className="text-sm font-semibold text-foreground">Belum ada soal yang sesuai</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
            {activeFilterCount > 0
              ? 'Coba ubah atau reset filter pencarian Anda.'
              : 'Buat soal pertama melalui wizard 3 tahap dengan 7 format interaktif.'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {activeFilterCount > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                Reset Filter
              </Button>
            )}
            <Button type="button" size="sm" onClick={() => openCreateWizard(null)} className="bg-chart-3 text-white hover:bg-chart-3/90">
              <Plus className="mr-1.5 size-4" /> Tambah Question
            </Button>
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <Card className="overflow-hidden border-border">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-xs">
              <thead className="border-b border-border bg-chart-3/10 font-semibold text-foreground">
                <tr>
                  <th className="w-10 px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={questions.length > 0 && selectedIds.length === questions.length}
                      onChange={toggleSelectAll}
                      aria-label="Pilih semua soal"
                    />
                  </th>
                  <th className="w-48 px-3 py-3 text-left">Context (Isi Saja)</th>
                  <th className="min-w-[240px] px-3 py-3 text-left">Question</th>
                  <th className="w-32 px-3 py-3 text-left">Type Question</th>
                  <th className="w-36 px-3 py-3 text-left">Learning Topic</th>
                  <th className="w-24 px-3 py-3 text-left">Level</th>
                  <th className="w-36 px-3 py-3 text-left">Tag Question</th>
                  <th className="w-24 px-3 py-3 text-right">Exam</th>
                  <th className="w-40 px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {questions.map((q) => {
                  const statusMeta = STATUS_META[q.status] || STATUS_META.draft;
                  const diffMeta = DIFFICULTY_META[q.difficulty] || DIFFICULTY_META.medium;
                  return (
                    <tr key={q.id} className="align-top transition-colors hover:bg-muted/35">
                      <td className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(q.id)}
                          onChange={() => toggleSelect(q.id)}
                          aria-label={`Pilih soal ${q.id}`}
                        />
                      </td>
                      {/* Context column: BODY ONLY (NO title) */}
                      <td className="px-3 py-3 text-muted-foreground">
                        {q.context_body ? (
                          <p className="line-clamp-2 leading-relaxed">
                            {stripMarkupPreview(q.context_body, 95)}
                          </p>
                        ) : (
                          <span className="italic text-muted-foreground/60">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(q)}
                          className="text-left group"
                        >
                          <p className="line-clamp-2 text-[13px] font-medium leading-snug text-foreground group-hover:text-chart-3">
                            {stripMarkupPreview(q.stem, 130)}
                          </p>
                        </button>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                          <span className={cn('font-semibold', q.status === 'approved' ? 'text-chart-3' : q.status === 'pending_review' ? 'text-chart-4' : q.status === 'revision_needed' ? 'text-chart-5' : 'text-muted-foreground')}>
                            {statusMeta.label}
                          </span>
                          <span>·</span>
                          <span>{formatEstimateTime(q.estimated_seconds)}</span>
                          {Number(q.points_rewarded) > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-chart-4 font-semibold">+{q.points_rewarded} poin</span>
                            </>
                          )}
                        </p>
                      </td>
                      <td className="px-3 py-3 font-medium text-foreground">
                        {QUESTION_TYPE_MAP[q.type]?.shortLabel || q.type}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {q.learning_topic?.name || '-'}
                      </td>
                      <td className={cn('px-3 py-3 font-semibold', diffMeta.className)}>
                        {diffMeta.label}
                      </td>
                      <td className="px-3 py-3">
                        {q.tags && q.tags.length > 0 ? (
                          <p className="text-muted-foreground">
                            {q.tags.map((t, idx) => (
                              <React.Fragment key={t.id}>
                                {idx > 0 && <span className="mx-1">·</span>}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTagFilter(String(t.id));
                                    setPage(1);
                                  }}
                                  className="hover:text-chart-3 hover:underline"
                                >
                                  {t.name}
                                </button>
                              </React.Fragment>
                            ))}
                          </p>
                        ) : (
                          <span className="text-muted-foreground/60">-</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-sm font-semibold tabular-nums text-foreground">
                        {q.total_examination}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-0.5">
                          <Button type="button" variant="ghost" size="icon" className="size-7 hover:text-chart-2" onClick={() => setDetailTarget(q)} title="Lihat Simulasi & Detail">
                            <Eye className="size-3.5" />
                          </Button>
                          <Button type="button" variant="ghost" size="icon" className="size-7 hover:text-foreground" onClick={() => openEditWizard(q)} title="Edit Soal">
                            <Edit2 className="size-3.5" />
                          </Button>
                          {q.status === 'draft' && (
                            <Button type="button" variant="ghost" size="icon" className="size-7 hover:text-chart-4" onClick={() => void handleSubmitReview(q)} title="Ajukan Review Mentor">
                              <Send className="size-3.5" />
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 hover:text-chart-4"
                            onClick={() => {
                              setReviewTarget(q);
                              setReviewAction('approve');
                              setReviewPoints(q.points_rewarded || 10);
                              setReviewNotes(q.review_notes || '');
                            }}
                            title="Review & Poin Mentor"
                          >
                            <Award className="size-3.5" />
                          </Button>
                          <Button type="button" variant="ghost" size="icon" className="size-7 hover:text-destructive" onClick={() => setDeleteTarget(q)} title="Hapus Soal">
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {questions.map((q) => {
            const statusMeta = STATUS_META[q.status] || STATUS_META.draft;
            const diffMeta = DIFFICULTY_META[q.difficulty] || DIFFICULTY_META.medium;
            return (
              <Card key={q.id} className="flex h-full flex-col justify-between border-border bg-card transition-colors hover:border-chart-3/60">
                <button type="button" onClick={() => setDetailTarget(q)} className="flex-1 p-4 text-left">
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {QUESTION_TYPE_MAP[q.type]?.shortLabel || q.type} ·{' '}
                    <span className={cn('font-semibold', diffMeta.className)}>{diffMeta.label}</span> ·{' '}
                    {q.total_examination} exam
                  </p>
                  {q.context_body && (
                    <p className="mt-2 line-clamp-2 rounded bg-chart-2/5 px-2.5 py-1.5 text-[11px] leading-relaxed text-muted-foreground">
                      {stripMarkupPreview(q.context_body, 110)}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-3 text-sm font-medium leading-snug text-foreground">
                    {stripMarkupPreview(q.stem, 150)}
                  </p>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {q.learning_topic?.name || 'Tanpa Learning Topic'}
                    {q.tags && q.tags.length > 0 ? ` · ${q.tags.map((t) => t.name).join(', ')}` : ''}
                  </p>
                </button>
                <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
                  <span className={cn('text-[11px] font-semibold', q.status === 'approved' ? 'text-chart-3' : q.status === 'pending_review' ? 'text-chart-4' : q.status === 'revision_needed' ? 'text-chart-5' : 'text-muted-foreground')}>
                    {statusMeta.label}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <Button type="button" variant="ghost" size="icon" className="size-8 hover:text-chart-2" onClick={() => setDetailTarget(q)} title="Detail & Simulasi">
                      <Eye className="size-3.5" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => openEditWizard(q)} title="Edit">
                      <Edit2 className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 hover:text-chart-4"
                      onClick={() => {
                        setReviewTarget(q);
                        setReviewAction('approve');
                        setReviewPoints(q.points_rewarded || 10);
                        setReviewNotes(q.review_notes || '');
                      }}
                      title="Review & Poin"
                    >
                      <Award className="size-3.5" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-8 hover:text-destructive" onClick={() => setDeleteTarget(q)} title="Hapus">
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalItems > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>Baris per halaman:</span>
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 rounded border border-input bg-background px-2 text-xs text-foreground"
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <span className="tabular-nums">Total {totalItems} soal</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="tabular-nums">
              Halaman {page} dari {totalPages}
            </span>
            <Button type="button" variant="outline" size="icon" className="size-7" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="size-7" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Floating Bottom-Right Control Panel (chart-3) */}
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
        <AnimatePresence>
          {panelOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-[310px] max-w-[calc(100vw-2.5rem)] space-y-2.5 rounded-xl border border-border bg-card p-4 shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-xs font-semibold text-foreground">Kontrol & Filter Question Bank</span>
                <button type="button" onClick={() => setPanelOpen(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-4" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchDraft);
                  setPage(1);
                }}
                className="flex gap-1.5"
              >
                <Input
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Cari soal, wacana, atau tag..."
                  className="h-8 flex-1 text-xs"
                />
                <Button type="submit" size="icon" className="size-8 bg-chart-3 text-white hover:bg-chart-3/90">
                  <Search className="size-3.5" />
                </Button>
              </form>

              <div className="space-y-2">
                <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Semua Tipe" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Type Question</SelectItem>
                    {QUESTION_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={learningTopicFilter} onValueChange={(v) => { setLearningTopicFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Semua Learning Topic" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Learning Topic</SelectItem>
                    {learningTopics.map((lt) => (
                      <SelectItem key={lt.id} value={String(lt.id)}>
                        {lt.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={tagFilter} onValueChange={(v) => { setTagFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Semua Tag Question" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Tag Question</SelectItem>
                    {questionTags.map((tg) => (
                      <SelectItem key={tg.id} value={String(tg.id)}>
                        {tg.name} ({tg.questions_count ?? 0})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="grid grid-cols-2 gap-2">
                  <Select value={difficultyFilter} onValueChange={(v) => { setDifficultyFilter(v); setPage(1); }}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Level</SelectItem>
                      {Object.entries(DIFFICULTY_META).map(([k, m]) => (
                        <SelectItem key={k} value={k}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Status</SelectItem>
                      {Object.entries(STATUS_META).map(([k, m]) => (
                        <SelectItem key={k} value={k}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Select value={contextFilter} onValueChange={(v) => { setContextFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Filter Context" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua (Ber-Context & Mandiri)</SelectItem>
                    <SelectItem value="none">Tanpa Context (Mandiri)</SelectItem>
                    {contexts.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {stripMarkupPreview(c.body_content, 48)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                <div className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium',
                      viewMode === 'list' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    <List className="size-3.5" /> List
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium',
                      viewMode === 'grid' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    <LayoutGrid className="size-3.5" /> Grid
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="outline" size="icon" className="size-8" onClick={() => void loadQuestions()} title="Muat ulang">
                    <RefreshCw className="size-3.5" />
                  </Button>
                  <Button type="button" variant="outline" size="icon" className="size-8" onClick={resetFilters} title="Reset">
                    <RotateCcw className="size-3.5" />
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2 rounded-full border border-chart-3/40 bg-card p-1.5 shadow-lg">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setViewMode((m) => (m === 'list' ? 'grid' : 'list'))}
            className="size-9 rounded-full text-muted-foreground hover:text-foreground"
            title="Ubah Grid / List"
          >
            {viewMode === 'list' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setPanelOpen((o) => !o)}
            className={cn('size-9 rounded-full', panelOpen ? 'bg-chart-3/15 text-chart-3' : 'text-muted-foreground')}
            title="Cari & Filter"
          >
            <SlidersHorizontal className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={() => openCreateWizard(null)}
            className="size-9 rounded-full bg-chart-3 text-white hover:bg-chart-3/90"
            title="Tambah Question Baru"
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>

      {/* Tag Question Manager Modal */}
      <TaxonomyManagerDialog
        open={isTagModalOpen}
        onOpenChange={setIsTagModalOpen}
        title="Kelola Tag Question"
        description="Tag khusus soal (terpisah dari Topic Context). Tag yang masih dipakai soal tidak dapat dihapus."
        itemLabel="Tag Question"
        usageLabel="soal"
        accent="chart-3"
        items={questionTags}
        getUsageCount={(item) => Number(item.questions_count || 0)}
        onCreate={async (name) => {
          await apiService.assessment.createQuestionTag({ name });
          await Promise.all([loadReferenceData(), loadQuestions()]);
        }}
        onUpdate={async (id, name) => {
          await apiService.assessment.updateQuestionTag(id, { name });
          await Promise.all([loadReferenceData(), loadQuestions()]);
        }}
        onDelete={async (id) => {
          await apiService.assessment.deleteQuestionTag(id);
          await Promise.all([loadReferenceData(), loadQuestions()]);
        }}
      />

      {/* Detail & Interactive Simulation Dialog */}
      <Dialog open={Boolean(detailTarget)} onOpenChange={(o) => !o && setDetailTarget(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          {detailTarget && (
            <>
              <DialogHeader>
                <p className="text-xs text-muted-foreground tabular-nums">
                  #{detailTarget.id} · {QUESTION_TYPE_MAP[detailTarget.type]?.label || detailTarget.type} ·{' '}
                  {DIFFICULTY_META[detailTarget.difficulty]?.label} · {formatEstimateTime(detailTarget.estimated_seconds)} ·{' '}
                  {detailTarget.total_examination} examination
                </p>
                <DialogTitle className="text-base font-bold text-foreground">
                  Pratinjau & Simulasi Soal
                </DialogTitle>
              </DialogHeader>
              <QuestionInteractivePreview
                contextBody={detailTarget.context_body}
                contextFormat={detailTarget.context_format || 'markdown'}
                contextMediaUrl={detailTarget.context_media_url}
                contextMediaType={detailTarget.context_media_type || 'text'}
                type={detailTarget.type}
                stem={detailTarget.stem}
                stemFormat={detailTarget.stem_format}
                payload={detailTarget.payload || {}}
                answerKey={detailTarget.answer_key}
                explanation={detailTarget.explanation}
                explanationFormat={detailTarget.explanation_format}
              />
              {detailTarget.review_notes && (
                <div className="rounded-lg border border-chart-4/40 bg-chart-4/10 p-3 text-xs text-foreground">
                  <p className="font-semibold text-chart-4">Catatan Review Mentor</p>
                  <p className="mt-1">{detailTarget.review_notes}</p>
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDetailTarget(null)}>
                  Tutup
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const t = detailTarget;
                    setDetailTarget(null);
                    openEditWizard(t);
                  }}
                  className="bg-chart-3 text-white hover:bg-chart-3/90"
                >
                  Edit Soal
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Single Review & Mentor Points Dialog */}
      <Dialog open={Boolean(reviewTarget)} onOpenChange={(o) => !o && setReviewTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Review Soal & Poin Mentor</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Tetapkan persetujuan beserta poin penghargaan mentor atau kembalikan soal untuk revisi.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={reviewAction === 'approve' ? 'default' : 'outline'}
                onClick={() => setReviewAction('approve')}
                className={cn(reviewAction === 'approve' && 'bg-chart-3 text-white hover:bg-chart-3/90')}
              >
                Setujui (Approve)
              </Button>
              <Button
                type="button"
                variant={reviewAction === 'reject' ? 'destructive' : 'outline'}
                onClick={() => setReviewAction('reject')}
              >
                Minta Revisi
              </Button>
            </div>
            {reviewAction === 'approve' && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Poin Mentor</Label>
                <Input
                  type="number"
                  min={0}
                  value={reviewPoints}
                  onChange={(e) => setReviewPoints(Math.max(0, Number(e.target.value)))}
                  className="tabular-nums"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Catatan Review</Label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={3}
                placeholder="Tambahkan umpan balik kualitas soal atau alasan revisi..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReviewTarget(null)}>
              Batal
            </Button>
            <Button
              type="button"
              disabled={isSubmittingReview}
              onClick={() => void handleSingleReview()}
              className={cn(reviewAction === 'approve' ? 'bg-chart-3 text-white hover:bg-chart-3/90' : 'bg-destructive text-destructive-foreground')}
            >
              {isSubmittingReview && <Loader2 className="mr-2 size-4 animate-spin" />}
              Simpan Keputusan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Review Dialog */}
      <Dialog open={isBulkReviewOpen} onOpenChange={setIsBulkReviewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Review Massal ({selectedIds.length} Soal)</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Terapkan keputusan persetujuan atau revisi sekaligus pada semua soal yang dicentang.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={bulkAction === 'approve' ? 'default' : 'outline'}
                onClick={() => setBulkAction('approve')}
                className={cn(bulkAction === 'approve' && 'bg-chart-3 text-white hover:bg-chart-3/90')}
              >
                Setujui Semua
              </Button>
              <Button
                type="button"
                variant={bulkAction === 'reject' ? 'destructive' : 'outline'}
                onClick={() => setBulkAction('reject')}
              >
                Minta Revisi Semua
              </Button>
            </div>
            {bulkAction === 'approve' && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Poin Mentor per Soal</Label>
                <Input
                  type="number"
                  min={0}
                  value={bulkPoints}
                  onChange={(e) => setBulkPoints(Math.max(0, Number(e.target.value)))}
                  className="tabular-nums"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Catatan Review Massal</Label>
              <Textarea
                value={bulkNotes}
                onChange={(e) => setBulkNotes(e.target.value)}
                rows={3}
                placeholder="Catatan singkat untuk semua soal terpilih..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsBulkReviewOpen(false)}>
              Batal
            </Button>
            <Button
              type="button"
              disabled={isSubmittingReview}
              onClick={() => void handleBulkReview()}
              className="bg-chart-3 text-white hover:bg-chart-3/90"
            >
              {isSubmittingReview && <Loader2 className="mr-2 size-4 animate-spin" />}
              Terapkan Review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Question?</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {deleteTarget && deleteTarget.total_examination > 0
                ? `Soal #${deleteTarget.id} sedang dipakai di ${deleteTarget.total_examination} paket ujian. Menghapusnya akan otomatis melepas soal dari paket tersebut.`
                : `Soal #${deleteTarget?.id || ''} akan dihapus permanen.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button type="button" variant="destructive" disabled={isDeleting} onClick={() => void confirmDelete()}>
              {isDeleting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
