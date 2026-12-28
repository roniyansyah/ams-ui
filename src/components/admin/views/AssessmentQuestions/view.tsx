'use client';

import { useEffect, useState } from 'react';
import {
  HelpCircle,
  Plus,
  Search,
  Clock,
  Radio,
  CheckCircle2,
  Edit2,
  Trash2,
  Archive,
  RotateCcw,
  Sparkles,
  FileText,
  Tag,
  SlidersHorizontal,
  Award,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiService } from '@/lib/api';

export interface QuestionItem {
  id: number;
  bank_id: number;
  bank?: { id: number; name: string } | null;
  context_id?: number | null;
  context?: { id: number; title: string; media_type?: string | null } | null;
  stem: string;
  type: string;
  options?: Array<{ key: string; text: string; score?: number }> | null;
  answer_key?: any;
  difficulty: 'easy' |'medium' |'hard' |'hots';
  estimated_seconds: number;
  tags?: string[] | null;
  score_weight: string | number;
  explanation?: string | null;
  status: 'draft' |'under_review' |'approved' |'revision_needed';
  review_notes?: string | null;
  reviewed_by?: number | null;
  reviewed_at?: string | null;
  points_rewarded?: number | null;
  reviewer?: { id: number; name: string; email: string } | null;
  created_at: string;
  updated_at: string;
}

interface QuestionBankOption {
  id: number;
  name: string;
  level: string;
  subject: string;
  row_status: number;
}

const CREATE_BANK_OPTION = 'create-question-bank';

export default function AssessmentQuestionsView() {
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [contexts, setContexts] = useState<Array<{ id: number; title: string }>>([]);
  const [banks, setBanks] = useState<QuestionBankOption[]>([]);
  const [managedBanks, setManagedBanks] = useState<QuestionBankOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBanksLoading, setIsBanksLoading] = useState(true);
  const [isManagingBanksLoading, setIsManagingBanksLoading] = useState(false);
  const [bankLoadError, setBankLoadError] = useState('');
  const [bankManagerError, setBankManagerError] = useState('');
  const [isBankManagerOpen, setIsBankManagerOpen] = useState(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [editingBankId, setEditingBankId] = useState<number | null>(null);
  const [bankName, setBankName] = useState('');
  const [bankLevel, setBankLevel] = useState('umum');
  const [bankSubject, setBankSubject] = useState('');
  const [bankFormError, setBankFormError] = useState('');
  const [isCreatingBank, setIsCreatingBank] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedContextId, setSelectedContextId] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [stem, setStem] = useState('');
  const [bankId, setBankId] = useState<number | ''>('');
  const [contextId, setContextId] = useState<number |''>('');
  const [type, setType] = useState('single');
  const [difficulty, setDifficulty] = useState<'easy' |'medium' |'hard' |'hots'>('medium');
  const [estimatedSeconds, setEstimatedSeconds] = useState(60);
  const [scoreWeight, setScoreWeight] = useState(1);
  const [explanation, setExplanation] = useState('');
  const [status, setStatus] = useState<'draft' |'under_review' |'approved'>('draft');

  // Review Modal State
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [selectedReviewQuestion, setSelectedReviewQuestion] = useState<QuestionItem | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' |'reject'>('approve');
  const [reviewPoints, setReviewPoints] = useState(10);
  const [reviewNotes, setReviewNotes] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Options state
  const [options, setOptions] = useState([
    { key: 'A', text: '', score: 0 },
    { key: 'B', text: '', score: 0 },
    { key: 'C', text: '', score: 0 },
    { key: 'D', text: '', score: 0 },
    { key: 'E', text: '', score: 0 },
  ]);
  const [correctKey, setCorrectKey] = useState('A');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchQuestions = async () => {
    setIsLoading(true);
    try {
      const res = await apiService.assessment.getQuestions({
        search: search.trim() || undefined,
        difficulty: selectedDifficulty !== 'all' ? selectedDifficulty : undefined,
        type: selectedType !== 'all' ? selectedType : undefined,
        context_id: selectedContextId !== 'all' ? Number(selectedContextId) : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
      });
      if (res && res.data) {
        setQuestions(res.data);
      }
    } catch {
      setQuestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchContexts = async () => {
    try {
      const res = await apiService.assessment.getContexts({ per_page: 100 });
      if (res && res.data) {
        setContexts(res.data);
      }
    } catch {
      setContexts([]);
    }
  };

  const fetchQuestionBanks = async (includeArchived = false) => {
    if (includeArchived) {
      setIsManagingBanksLoading(true);
    } else {
      setIsBanksLoading(true);
    }
    try {
      const res = await apiService.assessment.getQuestionBanks({ include_archived: includeArchived || undefined });
      const availableBanks = res?.data ?? [];
      const activeBanks = availableBanks.filter((bank) => bank.row_status === 1);
      setBanks(activeBanks);
      if (includeArchived) setManagedBanks(availableBanks);
      setBankId((current) => current || activeBanks[0]?.id || '');
      setBankLoadError('');
    } catch (error) {
      console.error(error);
      if (includeArchived) {
        setBankManagerError('Daftar bank soal gagal dimuat.');
      } else {
        setBankLoadError('Daftar bank soal gagal dimuat.');
      }
    } finally {
      if (includeArchived) {
        setIsManagingBanksLoading(false);
      } else {
        setIsBanksLoading(false);
      }
    }
  };

  const openBankManager = () => {
    setBankManagerError('');
    setIsBankManagerOpen(true);
    fetchQuestionBanks(true);
  };

  const handleBankSelection = (value: string) => {
    if (value === CREATE_BANK_OPTION) {
      setEditingBankId(null);
      setBankName('');
      setBankLevel('umum');
      setBankSubject('');
      setBankFormError('');
      setIsBankModalOpen(true);
      return;
    }

    setBankId(value ? Number(value) : '');
  };

  const handleEditBank = (bank: QuestionBankOption) => {
    setEditingBankId(bank.id);
    setBankName(bank.name);
    setBankLevel(bank.level);
    setBankSubject(bank.subject);
    setBankFormError('');
    setIsBankModalOpen(true);
  };

  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingBank(true);
    setBankFormError('');

    try {
      const bankData = {
        name: bankName.trim(),
        level: bankLevel,
        subject: bankSubject.trim(),
      };
      const response = editingBankId
        ? await apiService.assessment.updateQuestionBank(editingBankId, bankData)
        : await apiService.assessment.createQuestionBank(bankData);
      const createdBank = response?.data;

      if (!createdBank?.id) {
        throw new Error('Respons bank soal tidak valid.');
      }

      setBanks((current) => {
        const updated = current.filter((bank) => bank.id !== createdBank.id);
        return [...updated, createdBank].sort((a, b) => a.name.localeCompare(b.name));
      });
      setManagedBanks((current) => {
        const updated = current.filter((bank) => bank.id !== createdBank.id);
        return [...updated, createdBank].sort((a, b) => a.name.localeCompare(b.name));
      });
      if (!editingBankId) setBankId(createdBank.id);
      setIsBankModalOpen(false);
      setEditingBankId(null);
    } catch (error) {
      console.error(error);
      setBankFormError('Bank soal gagal dibuat. Periksa isian dan coba lagi.');
    } finally {
      setIsCreatingBank(false);
    }
  };

  const handleArchiveBank = async (bank: QuestionBankOption) => {
    if (!window.confirm(`Arsipkan bank soal "${bank.name}"? Soal yang sudah ada akan tetap tersimpan.`)) return;
    setBankManagerError('');

    try {
      await apiService.assessment.archiveQuestionBank(bank.id);
      setBanks((current) => current.filter((item) => item.id !== bank.id));
      setManagedBanks((current) => current.map((item) => item.id === bank.id ? { ...item, row_status: 0 } : item));
      setBankId((current) => current === bank.id ? '' : current);
    } catch (error) {
      console.error(error);
      setBankManagerError('Bank soal tidak dapat diarsipkan. Periksa apakah bank masih digunakan oleh blueprint aktif.');
    }
  };

  const handleRestoreBank = async (bank: QuestionBankOption) => {
    setBankManagerError('');

    try {
      const response = await apiService.assessment.restoreQuestionBank(bank.id);
      const restoredBank = response?.data;
      if (!restoredBank?.id) throw new Error('Respons bank soal tidak valid.');
      setBanks((current) => [...current.filter((item) => item.id !== restoredBank.id), restoredBank].sort((a, b) => a.name.localeCompare(b.name)));
      setManagedBanks((current) => current.map((item) => item.id === restoredBank.id ? restoredBank : item));
    } catch (error) {
      console.error(error);
      setBankManagerError('Bank soal gagal dipulihkan. Coba lagi.');
    }
  };
  useEffect(() => {
    fetchContexts();
    fetchQuestionBanks();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchQuestions();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, selectedDifficulty, selectedType, selectedContextId, selectedStatus]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormError('');
    setStem('');
    setBankId(banks[0]?.id ?? '');
    setContextId('');
    setType('single');
    setDifficulty('medium');
    setEstimatedSeconds(60);
    setScoreWeight(1);
    setExplanation('');
    setStatus('draft');
    setOptions([
      { key: 'A', text: '', score: 0 },
      { key: 'B', text: '', score: 0 },
      { key: 'C', text: '', score: 0 },
      { key: 'D', text: '', score: 0 },
      { key: 'E', text: '', score: 0 },
    ]);
    setCorrectKey('A');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (q: QuestionItem) => {
    setEditingId(q.id);
    setFormError('');
    setStem(q.stem);
    setBankId(q.bank_id);
    setContextId(q.context_id ?? '');
    setType(q.type);
    setDifficulty(q.difficulty);
    setEstimatedSeconds(q.estimated_seconds || 60);
    setScoreWeight(Number(q.score_weight) || 1);
    setExplanation(q.explanation ?? '');
    setStatus(q.status === 'revision_needed' ? 'draft' : q.status);

    if (q.options && Array.isArray(q.options) && q.options.length > 0) {
      setOptions(q.options.map((opt) => ({ key: opt.key, text: opt.text, score: opt.score ?? 0 })));
    } else {
      setOptions([
        { key: 'A', text: '', score: 0 },
        { key: 'B', text: '', score: 0 },
        { key: 'C', text: '', score: 0 },
        { key: 'D', text: '', score: 0 },
        { key: 'E', text: '', score: 0 },
      ]);
    }

    if (q.answer_key) {
      if (typeof q.answer_key === 'string') setCorrectKey(q.answer_key);
      else if (q.answer_key.correct_key) setCorrectKey(q.answer_key.correct_key);
      else if (Array.isArray(q.answer_key)) setCorrectKey(q.answer_key[0] || 'A');
    }

    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stem.trim()) return;
    if (!bankId) {
      setFormError('Pilih bank soal sebelum menyimpan.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    try {
      const payload: any = {
        bank_id: Number(bankId),
        context_id: contextId ? Number(contextId) : null,
        stem: stem.trim(),
        type,
        difficulty,
        estimated_seconds: Number(estimatedSeconds),
        score_weight: Number(scoreWeight),
        explanation: explanation.trim() || null,
        status,
        options: options.map((opt) => ({
          key: opt.key,
          text: opt.text.trim(),
          score: type === 'scale' ? Number(opt.score) : opt.key === correctKey ? 1 : 0,
        })),
        answer_key: type === 'scale' ? null : { correct_key: correctKey },
      };

      if (editingId) {
        await apiService.assessment.updateQuestion(editingId, payload);
      } else {
        await apiService.assessment.createQuestion(payload);
      }
      setIsModalOpen(false);
      fetchQuestions();
    } catch (err) {
      console.error(err);
      setFormError('Soal gagal disimpan. Periksa isian dan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Apakah Anda yakin ingin menghapus butir pertanyaan ini? ')) return;
    try {
      await apiService.assessment.deleteQuestion(id);
      fetchQuestions();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmitForReview = async (id: number) => {
    try {
      await apiService.assessment.submitQuestionReview(id);
      fetchQuestions();
    } catch (err: any) {
      alert(err.message || 'Gagal mengajukan review soal.');
    }
  };

  const handleOpenReviewModal = (q: QuestionItem) => {
    setSelectedReviewQuestion(q);
    setReviewAction('approve');
    setReviewPoints(10);
    setReviewNotes('Soal diverifikasi dan memenuhi standar kurikulum.');
    setIsReviewModalOpen(true);
  };

  const handleSubmitReviewDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReviewQuestion) return;
    setIsSubmittingReview(true);
    try {
      if (reviewAction === 'approve') {
        await apiService.assessment.approveQuestion(selectedReviewQuestion.id, {
          points_rewarded: Number(reviewPoints),
          review_notes: reviewNotes,
        });
      } else {
        await apiService.assessment.rejectQuestion(selectedReviewQuestion.id, {
          review_notes: reviewNotes,
        });
      }
      setIsReviewModalOpen(false);
      fetchQuestions();
    } catch (err: any) {
      alert(err.message || 'Gagal memproses review soal.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const getStatusBadge = (status: string, points?: number | null) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1.5">
            <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
              Disetujui
            </Badge>
            {points && points > 0 ? (
              <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">
                +{points} Poin
              </Badge>
            ) : null}
          </span>
        );
      case 'under_review':
        return (
          <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 text-[10px]">
            Menunggu Review
          </Badge>
        );
      case 'revision_needed':
        return (
          <Badge className="bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 text-[10px]">
            Perlu Revisi
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-muted-foreground border-border text-[10px]">
            Draft
          </Badge>
        );
    }
  };

  const getDifficultyBadge = (diff: string) => {
    switch (diff) {
      case 'easy':
        return <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30">Mudah</Badge>;
      case 'medium':
        return <Badge variant="outline" className="text-blue-600 dark:text-blue-400 border-blue-500/30">Sedang</Badge>;
      case 'hard':
        return <Badge variant="outline" className="text-amber-600 dark:text-amber-400 border-amber-500/30">Sulit</Badge>;
      case 'hots':
        return <Badge variant="outline" className="text-rose-600 dark:text-rose-400 border-rose-500/30 font-semibold">HOTS</Badge>;
      default:
        return <Badge variant="outline">{diff}</Badge>;
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              <Sparkles className="size-3" />
              Layer 1 CBT: Master Assessment
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <Radio className="size-7 text-primary" />
            Question Bank (Bank Soal)
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-2xl">
            Pengelolaan butir soal multi-format (Pilihan Ganda, Skala Likert/TKP 1–5, Esai), kunci jawaban, tagging topik, estimasi durasi, dan pembahasan TeX/LaTeX.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={openBankManager} variant="outline" className="gap-2 shrink-0 min-h-11 sm:min-h-10">
            <Archive className="size-4" />
            Kelola Bank
          </Button>
          <Button onClick={handleOpenCreate} className="gap-2 shrink-0 min-h-11 sm:min-h-10 font-semibold">
            <Plus className="size-4" />
            Tambah Soal Baru
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row gap-3 items-center justify-between rounded-xl border border-border bg-card p-4">
        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari teks soal atau pembahasan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 text-xs bg-background border-input text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Difficulty filter */}
          <select
            value={selectedDifficulty}
            aria-label="Filter tingkat kesulitan"
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground transition focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="all">Semua Kesulitan</option>
            <option value="easy">Mudah</option>
            <option value="medium">Sedang</option>
            <option value="hard">Sulit</option>
            <option value="hots">HOTS</option>
          </select>

          {/* Type filter */}
          <select
            value={selectedType}
            aria-label="Filter tipe pertanyaan"
            onChange={(e) => setSelectedType(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground transition focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="all">Semua Format</option>
            <option value="single">Pilihan Ganda Biasa</option>
            <option value="scale">Skala TKP (1–5)</option>
            <option value="multi">Pilihan Ganda Kompleks</option>
            <option value="essay">Esai / Uraian</option>
          </select>

          {/* Context filter */}
          <select
            value={selectedContextId}
            aria-label="Filter wacana induk"
            onChange={(e) => setSelectedContextId(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground transition focus:outline-none focus:ring-2 focus:ring-ring/40 max-w-44 truncate"
          >
            <option value="all">Semua Wacana</option>
            {contexts.map((ctx) => (
              <option key={ctx.id} value={ctx.id}>
                {ctx.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Review Status Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-card border border-border overflow-x-auto">
        {[
          { key: 'all', label: 'Semua Status' },
          { key: 'draft', label: 'Draft' },
          { key: 'under_review', label: 'Menunggu Review' },
          { key: 'approved', label: 'Disetujui' },
          { key: 'revision_needed', label: 'Perlu Revisi' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setSelectedStatus(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              selectedStatus === tab.key
                ? 'bg-primary text-primary-foreground'
                :'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Questions List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 rounded-xl border border-border bg-card p-5 animate-pulse"
            />
          ))}
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 sm:p-12 text-center bg-card">
          <div className="mx-auto size-14 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
            <Radio className="size-7" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-foreground">
            Belum Ada Butir Soal
          </h3>
          <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
            Mulai tambahkan butir soal baru, tentukan kunci jawaban, atau tautkan ke wacana induk stimulus.
          </p>
          <Button onClick={handleOpenCreate} variant="outline" className="mt-4 gap-2 text-xs border-border hover:bg-accent">
            <Plus className="size-3.5" /> Buat Soal Pertama
          </Button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {questions.map((q, idx) => (
            <div
              key={q.id}
              className="group rounded-xl border border-border bg-card p-5 transition-all duration-200 hover:border-primary/50"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-primary">#{idx + 1}</span>
                    {getStatusBadge(q.status, q.points_rewarded)}
                    {getDifficultyBadge(q.difficulty)}
                    {q.bank && <Badge variant="outline" className="text-[10px]">{q.bank.name}</Badge>}
                    <Badge variant="secondary" className="text-[10px] uppercase font-mono">
                      {q.type}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="size-3" /> {q.estimated_seconds} dtk
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Award className="size-3" /> Bobot {q.score_weight}
                    </span>
                    {q.context && (
                      <Badge variant="outline" className="gap-1 text-purple-600 dark:text-purple-400 border-purple-500/30 text-[10px]">
                        <FileText className="size-2.5" /> Wacana: {q.context.title}
                      </Badge>
                    )}
                  </div>

                  {/* Stem preview */}
                  <p className="text-sm text-foreground leading-relaxed font-medium">
                    {q.stem}
                  </p>

                  {/* Revision notes if any */}
                  {q.status === 'revision_needed' && q.review_notes && (
                    <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-300">
                      <strong>Catatan Revisi Reviewer:</strong> {q.review_notes}
                    </div>
                  )}

                  {/* Options summary */}
                  {q.options && q.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 pt-2">
                      {q.options.map((opt) => (
                        <div
                          key={opt.key}
                          className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted px-2.5 py-1 rounded-lg border border-border"
                        >
                          <span className="font-semibold text-foreground">{opt.key}.</span>
                          <span className="truncate">{opt.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0 pt-2 sm:pt-0">
                  {q.status === 'draft' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSubmitForReview(q.id)}
                      className="h-8 text-[11px] bg-primary/5 hover:bg-primary/15 text-primary border-primary/20"
                    >
                      Ajukan Review
                    </Button>
                  )}

                  {q.status === 'under_review' && (
                    <Button
                      size="sm"
                      onClick={() => handleOpenReviewModal(q)}
                      className="h-8 text-[11px] bg-amber-500 hover:bg-amber-600 text-white font-semibold"
                    >
                      Review / Verifikasi
                    </Button>
                  )}

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenEdit(q)}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-primary"
                    aria-label={`Ubah soal #${q.id}`}
                  >
                    <Edit2 className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(q.id)}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    aria-label={`Hapus soal #${q.id}`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              {editingId ? 'Edit Butir Soal' :'Tambah Butir Soal Baru'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            {formError && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {formError}
              </p>
            )}
            {bankLoadError && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {bankLoadError}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="q-bank" className="text-xs">
                  Bank Soal <span className="text-destructive">*</span>
                </Label>
                <select
                  id="q-bank"
                  aria-label="Pilih bank soal"
                  required
                  disabled={isBanksLoading}
                  value={bankId}
                  onChange={(e) => handleBankSelection(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 disabled:opacity-60"
                >
                  <option value="">
                    {isBanksLoading ? 'Memuat bank soal…' : banks.length === 0 ? 'Belum ada bank soal' : 'Pilih bank soal'}
                  </option>
                  {banks.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.name} — {bank.subject}
                    </option>
                  ))}
                  <option value={CREATE_BANK_OPTION}>+ Tambah bank soal baru…</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="q-context" className="text-xs">
                  Tautkan ke Wacana Induk
                </Label>
                <select
                  id="q-context"
                  aria-label="Pilih wacana induk untuk butir soal"
                  value={contextId}
                  onChange={(e) => setContextId(e.target.value ? Number(e.target.value) :'')}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                >
                  <option value="">Tanpa Wacana (Mandiri)</option>
                  {contexts.map((ctx) => (
                    <option key={ctx.id} value={ctx.id}>
                      {ctx.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="q-difficulty" className="text-xs">
                  Tingkat Kesulitan
                </Label>
                <select
                  id="q-difficulty"
                  aria-label="Pilih tingkat kesulitan soal"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                >
                  <option value="easy">Mudah</option>
                  <option value="medium">Sedang</option>
                  <option value="hard">Sulit</option>
                  <option value="hots">HOTS (Higher Order)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="q-type" className="text-xs">
                  Format Soal
                </Label>
                <select
                  id="q-type"
                  aria-label="Pilih format pertanyaan"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                >
                  <option value="single">Pilihan Ganda (PG 1 Kunci)</option>
                  <option value="scale">Skala 1–5 (TKP CPNS)</option>
                  <option value="multi">Pilihan Ganda Kompleks</option>
                  <option value="essay">Esai / Uraian</option>
                </select>
              </div>
            </div>

            {/* Stem question text */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="q-stem" className="text-xs">
                  Pertanyaan / Soal <span className="text-destructive">*</span>
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  Mendukung sintaks TeX ($$x^2$$)
                </span>
              </div>
              <Textarea
                id="q-stem"
                required
                rows={4}
                placeholder="Tuliskan pertanyaan soal di sini..."
                value={stem}
                onChange={(e) => setStem(e.target.value)}
                className="text-xs leading-relaxed bg-background border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
              />
            </div>

            {/* Options Builder */}
            {type !== 'essay' && (
              <div className="space-y-2 pt-2 border-t border-border">
                <Label className="text-xs font-semibold text-foreground block">
                  Opsi Pilihan Jawaban:
                </Label>
                <div className="space-y-2">
                  {options.map((opt, i) => (
                    <div key={opt.key} className="flex items-center gap-2">
                      <span className="font-semibold text-xs size-7 rounded-lg bg-muted text-foreground flex items-center justify-center shrink-0 border border-border">
                        {opt.key}
                      </span>
                      <Input
                        aria-label={`Teks opsi ${opt.key}`}
                        placeholder={`Teks pilihan ${opt.key}...`}
                        value={opt.text}
                        onChange={(e) => {
                          const updated = [...options];
                          updated[i].text = e.target.value;
                          setOptions(updated);
                        }}
                        className="text-xs h-9 flex-1 bg-background border-input text-foreground placeholder:text-muted-foreground"
                      />

                      {type === 'scale' ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] text-muted-foreground">Skor:</span>
                          <Input
                            type="number"
                            aria-label={`Skor opsi ${opt.key}`}
                            min={1}
                            max={5}
                            value={opt.score || 1}
                            onChange={(e) => {
                              const updated = [...options];
                              updated[i].score = Number(e.target.value);
                              setOptions(updated);
                            }}
                            className="text-xs h-9 w-14 text-center bg-background border-input text-foreground"
                          />
                        </div>
                      ) : (
                        <label className="flex items-center gap-1.5 text-xs shrink-0 cursor-pointer">
                          <input
                            type="radio"
                            name="correct_answer"
                            checked={correctKey === opt.key}
                            onChange={() => setCorrectKey(opt.key)}
                            className="size-4 accent-primary"
                          />
                          <span className="text-[11px] text-muted-foreground font-medium">Kunci</span>
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Timer and Score Weight */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="q-seconds" className="text-xs">
                  Estimasi Waktu Pengerjaan (Detik)
                </Label>
                <Input
                  id="q-seconds"
                  type="number"
                  min={10}
                  max={1800}
                  value={estimatedSeconds}
                  onChange={(e) => setEstimatedSeconds(Number(e.target.value))}
                  className="text-xs h-10 bg-background border-input text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="q-score" className="text-xs">
                  Bobot Skor Dasar
                </Label>
                <Input
                  id="q-score"
                  type="number"
                  step="0.25"
                  min={0}
                  max={100}
                  value={scoreWeight}
                  onChange={(e) => setScoreWeight(Number(e.target.value))}
                  className="text-xs h-10 bg-background border-input text-foreground"
                />
              </div>
            </div>

            {/* Explanation text */}
            <div className="space-y-1.5">
              <Label htmlFor="q-explanation" className="text-xs">
                Pembahasan Jawaban (Opsional)
              </Label>
              <Textarea
                id="q-explanation"
                rows={3}
                placeholder="Penjelasan cara penyelesaian butir soal..."
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                className="text-xs leading-relaxed bg-background border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
              />
            </div>

            <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
                className="w-full sm:w-auto text-xs min-h-10"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || isBanksLoading || !bankId}
                className="w-full sm:w-auto text-xs min-h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              >
                {isSubmitting ? 'Menyimpan…' : editingId ? 'Perbarui Soal' :'Simpan Soal'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isBankModalOpen} onOpenChange={setIsBankModalOpen}>
        <DialogContent className="sm:max-w-md border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              {editingBankId ? 'Edit Bank Soal' : 'Tambah Bank Soal'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateBank} className="space-y-4 py-2">
            {bankFormError && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {bankFormError}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="bank-name" className="text-xs">
                Nama Bank Soal <span className="text-destructive">*</span>
              </Label>
              <Input
                id="bank-name"
                required
                maxLength={255}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Contoh: Bank Soal SNBT 2027"
                className="h-10 text-xs bg-background"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="bank-level" className="text-xs">
                  Jenjang <span className="text-destructive">*</span>
                </Label>
                <select
                  id="bank-level"
                  required
                  value={bankLevel}
                  onChange={(e) => setBankLevel(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                >
                  <option value="umum">Umum</option>
                  <option value="sd">SD</option>
                  <option value="smp">SMP</option>
                  <option value="sma">SMA</option>
                  <option value="cpns">CPNS</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bank-subject" className="text-xs">
                  Mata Pelajaran <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="bank-subject"
                  required
                  maxLength={255}
                  value={bankSubject}
                  onChange={(e) => setBankSubject(e.target.value)}
                  placeholder="Contoh: Penalaran Umum"
                  className="h-10 text-xs bg-background"
                />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsBankModalOpen(false)}
                disabled={isCreatingBank}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isCreatingBank}>
                {isCreatingBank ? 'Menyimpan…' : editingBankId ? 'Simpan Perubahan' : 'Simpan & Pilih Bank'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isBankManagerOpen} onOpenChange={setIsBankManagerOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">Kelola Bank Soal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {bankManagerError && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {bankManagerError}
              </p>
            )}
            {isManagingBanksLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Memuat bank soal…</p>
            ) : managedBanks.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Belum ada bank soal.</p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {managedBanks.map((bank) => (
                  <div key={bank.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{bank.name}</p>
                      <p className="text-xs text-muted-foreground">{bank.level.toUpperCase()} · {bank.subject}</p>
                      {bank.row_status !== 1 && (
                        <Badge variant="outline" className="mt-1 text-[10px]">Diarsipkan</Badge>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {bank.row_status === 1 ? (
                        <>
                          <Button type="button" size="sm" variant="outline" onClick={() => handleEditBank(bank)}>
                            <Edit2 className="mr-1.5 size-3.5" />
                            Edit
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => handleArchiveBank(bank)}>
                            <Archive className="mr-1.5 size-3.5" />
                            Arsipkan
                          </Button>
                        </>
                      ) : (
                        <Button type="button" size="sm" variant="outline" onClick={() => handleRestoreBank(bank)}>
                          <RotateCcw className="mr-1.5 size-3.5" />
                          Pulihkan
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsBankManagerOpen(false)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review Modal Dialog */}
      <Dialog open={isReviewModalOpen} onOpenChange={setIsReviewModalOpen}>
        <DialogContent className="sm:max-w-md border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Review & Verifikasi Butir Soal #{selectedReviewQuestion?.id}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmitReviewDecision} className="space-y-4 py-2 text-xs">
            <div className="p-3 rounded-lg bg-muted border border-border">
              <div className="font-semibold text-muted-foreground text-[11px] mb-1">Pertanyaan:</div>
              <p className="text-foreground line-clamp-3">{selectedReviewQuestion?.stem}</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold">Keputusan Review</Label>
              <div className="grid grid-cols-2 gap-2">
                <label
                  className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${
                    reviewAction === 'approve'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold'
                      :'border-border hover:bg-muted text-muted-foreground'
                  }`}
                >
                  <input
                    type="radio"
                    name="reviewAction"
                    value="approve"
                    checked={reviewAction === 'approve'}
                    onChange={() => setReviewAction('approve')}
                    className="sr-only"
                  />
                  <span>✓ Setujui (Approve)</span>
                </label>

                <label
                  className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${
                    reviewAction === 'reject'
                      ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold'
                      :'border-border hover:bg-muted text-muted-foreground'
                  }`}
                >
                  <input
                    type="radio"
                    name="reviewAction"
                    value="reject"
                    checked={reviewAction === 'reject'}
                    onChange={() => setReviewAction('reject')}
                    className="sr-only"
                  />
                  <span>✕ Minta Revisi (Reject)</span>
                </label>
              </div>
            </div>

            {reviewAction === 'approve' && (
              <div className="space-y-1.5 p-3 rounded-lg bg-primary/5 border border-primary/20">
                <Label htmlFor="rev-points" className="text-xs font-semibold text-primary">
                  Reward Poin Mentor (Opsional)
                </Label>
                <Input
                  id="rev-points"
                  type="number"
                  min="0"
                  max="500"
                  value={reviewPoints}
                  onChange={(e) => setReviewPoints(Number(e.target.value))}
                  placeholder="Jumlah poin reward (contoh: 10, 15, 25)"
                  className="h-8 text-xs bg-background"
                />
                <p className="text-[10px] text-muted-foreground">
                  Poin ini akan otomatis dikreditkan ke dompet poin mentor pembuat soal secara idempoten.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="rev-notes" className="text-xs font-semibold">
                Catatan Evaluasi / Feedback Reviewer {reviewAction === 'reject' && <span className="text-destructive">*</span>}
              </Label>
              <Textarea
                id="rev-notes"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={
                  reviewAction === 'approve'
                    ? 'Catatan apresiasi atau catatan kurikulum...'
                    :'Tuliskan alasan penolakan dan bagian yang wajib direvisi oleh mentor...'
                }
                className="text-xs min-h-[80px]"
                required={reviewAction === 'reject'}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsReviewModalOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmittingReview}
                className={
                  reviewAction === 'approve'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-semibold'
                    :'bg-destructive hover:bg-destructive/90 text-destructive-foreground font-semibold'
                }
              >
                {isSubmittingReview ? 'Memproses...' : reviewAction === 'approve' ? 'Konfirmasi Persetujuan' :'Kirim Catatan Revisi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
