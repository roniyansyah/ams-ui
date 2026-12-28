'use client';

import { useEffect, useState } from 'react';
import {
  Boxes,
  Plus,
  Search,
  Clock,
  Layers,
  ChevronDown,
  ChevronUp,
  Trash2,
  Edit2,
  Sparkles,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Monitor,
  Flame,
  ListChecks,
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
import { Switch } from '@/components/ui/switch';
import { apiService } from '@/lib/api';

export interface BlueprintSectionDraft {
  id?: number;
  subject: string;
  bank_id: number | null;
  questions: BlueprintQuestionDraft[];
  sort_order: number;
  transition_mode: 'direct_continuous' | 'intermission_break';
  break_duration_seconds: number;
  section_timer_minutes?: number | null;
  num_questions: number;
}

export interface BlueprintQuestionDraft {
  id: number;
  bank_id: number;
  stem: string;
  status: string;
  difficulty: string;
}

interface QuestionBankOption {
  id: number;
  name: string;
  level: string;
  subject: string;
}

export interface BlueprintItem {
  id: number;
  name: string;
  visual_mode: 'standard' | 'cpns' | 'utbk' | 'akm' | 'osn' | 'omi';
  scoring_mode: 'same_weight' | 'custom_weight' | 'scale_tkp' | 'irt_2pl';
  negative_marking: boolean;
  level: string;
  duration_minutes: number;
  randomize: boolean;
  sections?: Array<{
    id: number;
    subject: string;
    bank_id: number;
    sort_order: number;
    transition_mode: string;
    break_duration_seconds: number;
    section_timer_minutes?: number | null;
    questions_count?: number;
    questions?: BlueprintQuestionDraft[];
  }>;
  created_at: string;
}

export default function ComponentAssessmentsView() {
  const [blueprints, setBlueprints] = useState<BlueprintItem[]>([]);
  const [banks, setBanks] = useState<QuestionBankOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBanksLoading, setIsBanksLoading] = useState(true);
  const [bankLoadError, setBankLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [visualFilter, setVisualFilter] = useState('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [visualMode, setVisualMode] = useState<'standard' | 'cpns' | 'utbk' | 'akm' | 'osn' | 'omi'>('cpns');
  const [scoringMode, setScoringMode] = useState<'same_weight' | 'custom_weight' | 'scale_tkp' | 'irt_2pl'>('same_weight');
  const [negativeMarking, setNegativeMarking] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(100);
  const [level, setLevel] = useState('cpns');
  const [randomize, setRandomize] = useState(true);
  const [formError, setFormError] = useState('');
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);

  // Question picker state
  const [pickerSectionIndex, setPickerSectionIndex] = useState<number | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerPage, setPickerPage] = useState(1);
  const [pickerQuestions, setPickerQuestions] = useState<BlueprintQuestionDraft[]>([]);
  const [pickerMeta, setPickerMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [isPickerLoading, setIsPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState('');

  // Sections builder inside modal
  const [sections, setSections] = useState<BlueprintSectionDraft[]>([
    {
      subject: 'Tes Wawasan Kebangsaan (TWK)',
      bank_id: null,
      questions: [],
      sort_order: 1,
      transition_mode: 'direct_continuous',
      break_duration_seconds: 0,
      section_timer_minutes: 30,
      num_questions: 0,
    },
    {
      subject: 'Tes Intelegensia Umum (TIU)',
      bank_id: null,
      questions: [],
      sort_order: 2,
      transition_mode: 'direct_continuous',
      break_duration_seconds: 0,
      section_timer_minutes: 35,
      num_questions: 0,
    },
    {
      subject: 'Tes Karakteristik Pribadi (TKP)',
      bank_id: null,
      questions: [],
      sort_order: 3,
      transition_mode: 'direct_continuous',
      break_duration_seconds: 0,
      section_timer_minutes: 45,
      num_questions: 0,
    },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchBlueprints = async () => {
    setIsLoading(true);
    try {
      const res = await apiService.assessment.getBlueprints({
        search: search.trim() || undefined,
        visual_mode: visualFilter !== 'all' ? visualFilter : undefined,
      });
      if (res && res.data) {
        setBlueprints(res.data);
      }
    } catch {
      setBlueprints([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchQuestionBanks = async () => {
    setIsBanksLoading(true);
    try {
      const res = await apiService.assessment.getQuestionBanks();
      setBanks(res?.data ?? []);
      setBankLoadError('');
    } catch (error) {
      console.error(error);
      setBankLoadError('Daftar bank soal gagal dimuat.');
    } finally {
      setIsBanksLoading(false);
    }
  };

  const questionPickerBankId =
    pickerSectionIndex === null ? null : sections[pickerSectionIndex]?.bank_id ?? null;

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBlueprints();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, visualFilter]);

  useEffect(() => {
    fetchQuestionBanks();
  }, []);

  useEffect(() => {
    if (pickerSectionIndex === null || questionPickerBankId === null) return;

    let active = true;
    const timer = setTimeout(() => {
      const loadQuestions = async () => {
        setIsPickerLoading(true);
        setPickerError('');
        try {
          const res = await apiService.assessment.getQuestions({
            bank_id: questionPickerBankId,
            status: 'approved',
            search: pickerSearch.trim() || undefined,
            page: pickerPage,
            per_page: 10,
          });
          if (!active) return;
          setPickerQuestions(res?.data ?? []);
          setPickerMeta({
            current_page: res?.meta?.current_page ?? 1,
            last_page: res?.meta?.last_page ?? 1,
            total: res?.meta?.total ?? 0,
          });
        } catch (error) {
          console.error(error);
          if (active) {
            setPickerQuestions([]);
            setPickerError('Soal Approved gagal dimuat. Coba lagi.');
          }
        } finally {
          if (active) setIsPickerLoading(false);
        }
      };

      void loadQuestions();
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pickerSectionIndex, questionPickerBankId, pickerSearch, pickerPage]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormError('');
    setName('');
    setVisualMode('cpns');
    setScoringMode('same_weight');
    setNegativeMarking(false);
    setDurationMinutes(100);
    setLevel('cpns');
    setRandomize(true);
    setSections([
      {
        subject: 'Tes Wawasan Kebangsaan (TWK)',
        bank_id: null,
        questions: [],
        sort_order: 1,
        transition_mode: 'direct_continuous',
        break_duration_seconds: 0,
        section_timer_minutes: 30,
        num_questions: 0,
      },
      {
        subject: 'Tes Intelegensia Umum (TIU)',
        bank_id: null,
        questions: [],
        sort_order: 2,
        transition_mode: 'direct_continuous',
        break_duration_seconds: 0,
        section_timer_minutes: 35,
        num_questions: 0,
      },
      {
        subject: 'Tes Karakteristik Pribadi (TKP)',
        bank_id: null,
        questions: [],
        sort_order: 3,
        transition_mode: 'direct_continuous',
        break_duration_seconds: 0,
        section_timer_minutes: 45,
        num_questions: 0,
      },
    ]);
    setIsModalOpen(true);
  };

  const handleOpenEdit = async (bp: BlueprintItem) => {
    setIsLoadingEdit(true);
    try {
      const res = await apiService.assessment.getBlueprint(bp.id);
      const blueprint = res.data as BlueprintItem;
      setEditingId(blueprint.id);
      setName(blueprint.name);
      setVisualMode(blueprint.visual_mode);
      setScoringMode(blueprint.scoring_mode);
      setNegativeMarking(blueprint.negative_marking);
      setDurationMinutes(blueprint.duration_minutes);
      setLevel(blueprint.level);
      setRandomize(blueprint.randomize);
      setFormError('');
      setSections((blueprint.sections ?? []).map((section, index) => {
        const questions = section.questions ?? [];
        return {
          id: section.id,
          subject: section.subject,
          bank_id: section.bank_id ?? null,
          questions,
          sort_order: section.sort_order || index + 1,
          transition_mode: (section.transition_mode as BlueprintSectionDraft['transition_mode']) || 'direct_continuous',
          break_duration_seconds: section.break_duration_seconds || 0,
          section_timer_minutes: section.section_timer_minutes ?? null,
          num_questions: questions.length,
        };
      }));
      setIsModalOpen(true);
    } catch (error) {
      console.error(error);
      alert('Detail blueprint gagal dimuat. Coba lagi.');
    } finally {
      setIsLoadingEdit(false);
    }
  };

  const handleAddSection = () => {
    setSections((prev) => [
      ...prev,
      {
        subject: `Sub-Tes Baru ${prev.length + 1}`,
        bank_id: null,
        questions: [],
        sort_order: prev.length + 1,
        transition_mode: 'direct_continuous',
        break_duration_seconds: 0,
        section_timer_minutes: 20,
        num_questions: 0,
      },
    ]);
  };

  const handleRemoveSection = (index: number) => {
    if (sections.length <= 1) return;
    setSections((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMoveSection = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= sections.length) return;

    const copy = [...sections];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    setSections(copy.map((s, i) => ({ ...s, sort_order: i + 1 })));
  };

  const handleBankChange = (index: number, bankId: number | null) => {
    if (sections[index].questions.length > 0 && !confirm('Mengganti bank akan menghapus pilihan soal pada seksi ini. Lanjutkan?')) {
      return;
    }
    setSections((current) => current.map((section, sectionIndex) => (
      sectionIndex === index
        ? { ...section, bank_id: bankId, questions: [], num_questions: 0 }
        : section
    )));
  };

  const handleOpenQuestionPicker = (index: number) => {
    if (!sections[index].bank_id) {
      setFormError('Pilih bank soal untuk setiap seksi sebelum memilih butir soal.');
      return;
    }
    setFormError('');
    setPickerSearch('');
    setPickerPage(1);
    setPickerQuestions([]);
    setPickerError('');
    setPickerSectionIndex(index);
  };

  const handleToggleQuestion = (question: BlueprintQuestionDraft) => {
    if (pickerSectionIndex === null) return;
    setSections((current) => current.map((section, index) => {
      if (index !== pickerSectionIndex) return section;
      const selected = section.questions.some((item) => item.id === question.id);
      const questions = selected
        ? section.questions.filter((item) => item.id !== question.id)
        : [...section.questions, question];
      return { ...section, questions, num_questions: questions.length };
    }));
  };

  const handleMoveQuestion = (sectionIndex: number, questionIndex: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? questionIndex - 1 : questionIndex + 1;
    setSections((current) => current.map((section, index) => {
      if (index !== sectionIndex || target < 0 || target >= section.questions.length) return section;
      const questions = [...section.questions];
      [questions[questionIndex], questions[target]] = [questions[target], questions[questionIndex]];
      return { ...section, questions, num_questions: questions.length };
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (sections.some((section) => !section.bank_id || section.questions.length === 0)) {
      setFormError('Pilih bank dan minimal satu soal Approved untuk setiap seksi.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    try {
      const payload = {
        name: name.trim(),
        visual_mode: visualMode,
        scoring_mode: scoringMode,
        negative_marking: negativeMarking,
        duration_minutes: Number(durationMinutes),
        level,
        randomize,
        sections: sections.map((s, idx) => ({
          id: s.id,
          subject: s.subject.trim(),
          sort_order: idx + 1,
          transition_mode: s.transition_mode,
          break_duration_seconds: Number(s.break_duration_seconds),
          section_timer_minutes: s.section_timer_minutes ? Number(s.section_timer_minutes) : null,
          num_questions: s.questions.length,
          bank_id: s.bank_id,
          question_ids: s.questions.map((question) => question.id),
        })),
      };

      if (editingId) {
        await apiService.assessment.updateBlueprint(editingId, payload);
      } else {
        await apiService.assessment.createBlueprint(payload);
      }
      setIsModalOpen(false);
      await fetchBlueprints();
    } catch (err) {
      console.error(err);
      setFormError('Blueprint gagal disimpan. Periksa pilihan bank dan status soal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Apakah Anda yakin ingin menghapus paket blueprint ini?')) return;
    try {
      await apiService.assessment.deleteBlueprint(id);
      fetchBlueprints();
    } catch (err) {
      console.error(err);
    }
  };

  const getVisualBadge = (mode: string) => {
    switch (mode) {
      case 'cpns':
        return <Badge variant="default" className="bg-emerald-600 text-[10px] uppercase font-mono">CPNS (BKN)</Badge>;
      case 'utbk':
        return <Badge variant="default" className="bg-blue-600 text-[10px] uppercase font-mono">UTBK / SNBT</Badge>;
      case 'akm':
        return <Badge variant="default" className="bg-purple-600 text-[10px] uppercase font-mono">AKM Literasi</Badge>;
      case 'osn':
        return <Badge variant="default" className="bg-amber-600 text-[10px] uppercase font-mono">Olimpiade OSN</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px] uppercase font-mono">Standard</Badge>;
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
              Layer 2 CBT: Component Blueprint Builder
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <Boxes className="size-7 text-primary" />
            Assessment Blueprint Builder
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Perakitan paket soal modular dengan visual mode spesifik (CPNS/UTBK/AKM), timer teknis multi-seksi berjeda (*intermission break*), dan aturan penskoran IRT / Skala TKP.
          </p>
        </div>

        <Button onClick={handleOpenCreate} className="w-full sm:w-auto min-h-11 sm:min-h-10 gap-2 shrink-0">
          <Plus className="size-4" />
          Rancang Paket Blueprint
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between rounded-xl border border-border bg-card p-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari nama paket blueprint..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 text-xs bg-background border-input text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-medium text-muted-foreground shrink-0">Visual Mode:</span>
          <select
            value={visualFilter}
            aria-label="Filter visual mode ujian"
            onChange={(e) => setVisualFilter(e.target.value)}
            className="w-full sm:w-auto h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground transition focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="all">Semua Tampilan</option>
            <option value="cpns">CPNS (BKN Style)</option>
            <option value="utbk">UTBK / SNBT</option>
            <option value="akm">AKM Asesmen</option>
            <option value="osn">OSN / Kompetisi</option>
            <option value="standard">Standard CBT</option>
          </select>
        </div>
      </div>

      {/* Blueprint Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-52 rounded-xl border border-border bg-card p-5 animate-pulse"
            />
          ))}
        </div>
      ) : blueprints.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 sm:p-12 text-center bg-card">
          <div className="mx-auto size-14 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
            <Boxes className="size-7" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-foreground">
            Belum Ada Blueprint Ujian
          </h3>
          <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
            Buat master blueprint paket soal pertama Anda dengan aturan penskoran dan sub-tes multi-seksi.
          </p>
          <Button onClick={handleOpenCreate} variant="outline" className="mt-4 gap-2 text-xs min-h-10">
            <Plus className="size-3.5" /> Rancang Blueprint Pertama
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {blueprints.map((bp) => (
            <div
              key={bp.id}
              className="group flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-all duration-200 hover:border-primary/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  {getVisualBadge(bp.visual_mode)}
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground font-medium">
                    <Clock className="size-3" /> {bp.duration_minutes} Menit
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                  {bp.name}
                </h3>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-foreground">
                    Scoring: {bp.scoring_mode}
                  </span>
                  {bp.negative_marking && (
                    <span className="rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 px-2 py-0.5 text-[11px] font-medium border border-rose-500/20">
                      Nilai Minus (+4, -1)
                    </span>
                  )}
                </div>

                {/* Sub-sections summary */}
                <div className="mt-4 pt-3 border-t border-border">
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Struktur Seksi ({bp.sections?.length ?? 0}):
                  </span>
                  <div className="space-y-1">
                    {bp.sections?.slice(0, 3).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between text-xs text-foreground bg-muted border border-border px-2.5 py-1 rounded-lg"
                      >
                        <span className="truncate">{s.subject}</span>
                        <span className="text-[10px] text-muted-foreground font-medium shrink-0">
                          {s.questions_count ?? 0} soal
                        </span>
                      </div>
                    ))}
                    {(bp.sections?.length ?? 0) > 3 && (
                      <span className="text-[10px] text-primary block pl-1 font-medium">
                        + {(bp.sections?.length ?? 0) - 3} seksi lainnya
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-border flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">ID #{bp.id}</span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenEdit(bp)}
                    disabled={isLoadingEdit}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-primary"
                    aria-label={`Ubah blueprint ${bp.name}`}
                  >
                    <Edit2 className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(bp.id)}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Hapus blueprint ${bp.name}`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Blueprint Builder Modal Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2 text-foreground">
              <Boxes className="size-5 text-primary" />
              {editingId ? 'Edit Master Blueprint Ujian' : 'Rancang Blueprint Ujian Baru'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5 py-2">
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
            {/* General Configurations */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bp-name" className="text-xs text-foreground">
                  Nama Paket Blueprint <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="bp-name"
                  required
                  placeholder="Contoh: Paket Tryout SKD Kedinasan & CPNS 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-xs h-10 bg-background border-input text-foreground placeholder:text-muted-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bp-visual" className="text-xs text-foreground">
                  Visual Mode (Antarmuka Siswa)
                </Label>
                <select
                  id="bp-visual"
                  aria-label="Pilih visual mode antarmuka ujian"
                  value={visualMode}
                  onChange={(e) => setVisualMode(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                >
                  <option value="cpns">CPNS (Sistem CAT BKN)</option>
                  <option value="utbk">UTBK / SNBT (Sub-tes Terjeda)</option>
                  <option value="akm">AKM Literasi & Numerasi</option>
                  <option value="osn">OSN / Olimpiade Sains</option>
                  <option value="standard">Standard CBT Sederhana</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bp-scoring" className="text-xs text-foreground">
                  Rumus Penskoran (Scoring Engine)
                </Label>
                <select
                  id="bp-scoring"
                  aria-label="Pilih rumus penskoran ujian"
                  value={scoringMode}
                  onChange={(e) => setScoringMode(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                >
                  <option value="same_weight">Same Weight (Bobot Rata)</option>
                  <option value="scale_tkp">Skala 1–5 (TKP CPNS)</option>
                  <option value="custom_weight">Custom Weight (Per Butir Soal)</option>
                  <option value="irt_2pl">IRT 2-Parameter Logistic (Psikometrik)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bp-duration" className="text-xs text-foreground">
                  Total Durasi Ujian (Menit)
                </Label>
                <Input
                  id="bp-duration"
                  type="number"
                  min={1}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="text-xs h-10 bg-background border-input text-foreground"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border p-3 bg-muted">
                <div>
                  <span className="text-xs font-medium block text-foreground">Negative Marking</span>
                  <span className="text-[10px] text-muted-foreground">Penalti nilai (-1 salah, +4 benar)</span>
                </div>
                <Switch checked={negativeMarking} onCheckedChange={setNegativeMarking} />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border p-3 bg-muted">
                <div>
                  <span className="text-xs font-medium block text-foreground">Acak Urutan Soal</span>
                  <span className="text-[10px] text-muted-foreground">Urutan pilihan tetap jika dimatikan</span>
                </div>
                <Switch checked={randomize} onCheckedChange={setRandomize} />
              </div>
            </div>

            {/* Multi-Section Drag-and-Drop / Builder */}
            <div className="space-y-3 pt-3 border-t border-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Layers className="size-4 text-primary" />
                    Struktur Sub-Tes / Seksi Soal
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Susun urutan seksi soal dan tentukan apakah antar seksi memiliki jeda istirahat (*intermission break*).
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleAddSection} className="text-xs gap-1.5 w-full sm:w-auto min-h-9">
                  <Plus className="size-3.5" /> Tambah Sub-Tes
                </Button>
              </div>

              <div className="space-y-2.5">
                {sections.map((sec, idx) => (
                  <div
                    key={sec.id ?? `${idx}-${sec.subject}`}
                    className="space-y-3 rounded-xl border border-border bg-muted p-3.5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2.5 flex-1">
                        <div className="flex flex-col items-center gap-0.5">
                          <button
                            type="button"
                            aria-label={`Geser seksi ${idx + 1} ke atas`}
                            disabled={idx === 0}
                            onClick={() => handleMoveSection(idx, 'up')}
                            className="flex size-11 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                          >
                            <ChevronUp className="size-3" />
                          </button>
                          <span className="text-[10px] font-semibold text-muted-foreground">{idx + 1}</span>
                          <button
                            type="button"
                            aria-label={`Geser seksi ${idx + 1} ke bawah`}
                            disabled={idx === sections.length - 1}
                            onClick={() => handleMoveSection(idx, 'down')}
                            className="flex size-11 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                          >
                            <ChevronDown className="size-3" />
                          </button>
                        </div>

                        <Input
                          aria-label={`Nama sub-tes #${idx + 1}`}
                          value={sec.subject}
                          placeholder="Nama sub-tes (misal: Tes Wawasan Kebangsaan)"
                          onChange={(e) => {
                            setSections((current) => current.map((section, sectionIndex) => (
                              sectionIndex === idx ? { ...section, subject: e.target.value } : section
                            )));
                          }}
                          className="h-11 text-xs font-semibold bg-background border-input text-foreground"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          aria-label={`Bank soal seksi #${idx + 1}`}
                          value={sec.bank_id ?? ''}
                          disabled={isBanksLoading || banks.length === 0}
                          onChange={(e) => handleBankChange(idx, e.target.value ? Number(e.target.value) : null)}
                          className="h-11 min-w-40 rounded-lg border border-input bg-background px-2 text-[11px] text-foreground focus:ring-1 focus:ring-ring/40 disabled:opacity-60"
                        >
                          <option value="">{isBanksLoading ? 'Memuat bank…' : 'Pilih bank soal'}</option>
                          {banks.map((bank) => (
                            <option key={bank.id} value={bank.id}>
                              {bank.name}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Mode transisi sub-tes #${idx + 1}`}
                          value={sec.transition_mode}
                          onChange={(e) => {
                            setSections((current) => current.map((section, sectionIndex) => (
                              sectionIndex === idx
                                ? { ...section, transition_mode: e.target.value as BlueprintSectionDraft['transition_mode'] }
                                : section
                            )));
                          }}
                          className="h-11 rounded-lg border border-input bg-background px-2 text-[11px] text-foreground focus:ring-1 focus:ring-ring/40"
                        >
                          <option value="direct_continuous">Langsung Lanjut</option>
                          <option value="intermission_break">Jeda Terjadwal</option>
                        </select>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!sec.bank_id || banks.length === 0}
                          onClick={() => handleOpenQuestionPicker(idx)}
                          className="min-h-11 gap-1.5 text-[11px]"
                        >
                          <ListChecks className="size-3.5" />
                          Pilih soal ({sec.questions.length})
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={sections.length <= 1}
                          onClick={() => handleRemoveSection(idx)}
                          className="h-11 w-11 p-0 text-muted-foreground hover:text-destructive disabled:opacity-30"
                          aria-label={`Hapus sub-tes #${idx + 1}`}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>

                    {sec.questions.length > 0 && (
                      <ol className="space-y-1.5 border-t border-border pt-3">
                        {sec.questions.map((question, questionIndex) => (
                          <li key={question.id} className="flex items-center gap-2 rounded-lg border border-border bg-background px-2 py-1.5">
                            <span className="w-6 shrink-0 text-center text-[10px] font-semibold text-muted-foreground">
                              {questionIndex + 1}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-xs text-foreground" title={question.stem}>
                              {question.stem}
                            </span>
                            <Badge variant="outline" className="shrink-0 text-[10px]">{question.difficulty}</Badge>
                            {question.status !== 'approved' && (
                              <Badge variant="destructive" className="shrink-0 text-[10px]">{question.status}</Badge>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={questionIndex === 0}
                              onClick={() => handleMoveQuestion(idx, questionIndex, 'up')}
                              className="h-11 w-11 shrink-0 p-0"
                              aria-label={`Geser soal ${questionIndex + 1} ke atas`}
                            >
                              <ChevronUp className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={questionIndex === sec.questions.length - 1}
                              onClick={() => handleMoveQuestion(idx, questionIndex, 'down')}
                              className="h-11 w-11 shrink-0 p-0"
                              aria-label={`Geser soal ${questionIndex + 1} ke bawah`}
                            >
                              <ChevronDown className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setSections((current) => current.map((section, sectionIndex) => {
                                if (sectionIndex !== idx) return section;
                                const questions = section.questions.filter((item) => item.id !== question.id);
                                return { ...section, questions, num_questions: questions.length };
                              }))}
                              className="h-11 w-11 shrink-0 p-0 text-muted-foreground hover:text-destructive"
                              aria-label={`Hapus soal ${questionIndex + 1} dari seksi`}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Sticky summary preview */}
            <div className="rounded-xl bg-primary/10 border border-primary/25 p-3.5 text-xs flex flex-wrap items-center justify-between gap-3 text-primary">
              <span className="font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="size-4" /> Ringkasan Blueprint:
              </span>
              <div className="flex items-center gap-3 text-xs font-medium">
                <span>{sections.length} Sub-tes</span>
                <span>•</span>
                <span>{sections.reduce((acc, section) => acc + section.questions.length, 0)} Total Butir Soal</span>
                <span>•</span>
                <span>{durationMinutes} Menit</span>
              </div>
            </div>

            <DialogFooter className="pt-2 flex-col-reverse sm:flex-row gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
                className="w-full sm:w-auto min-h-11 sm:min-h-10 text-xs"
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting || isBanksLoading || banks.length === 0} className="w-full sm:w-auto min-h-11 sm:min-h-10 text-xs">
                {isSubmitting ? 'Menyimpan…' : editingId ? 'Perbarui Blueprint' : 'Simpan Blueprint'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pickerSectionIndex !== null}
        onOpenChange={(open) => {
          if (!open) setPickerSectionIndex(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto border border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Pilih Soal Approved
              {pickerSectionIndex !== null && sections[pickerSectionIndex]
                ? ` — ${sections[pickerSectionIndex].subject}`
                : ''}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <Input
              value={pickerSearch}
              onChange={(event) => {
                setPickerSearch(event.target.value);
                setPickerPage(1);
              }}
              placeholder="Cari soal dalam bank yang dipilih…"
              aria-label="Cari soal Approved"
              className="bg-background"
            />
            <p className="text-xs text-muted-foreground">
              Pilih soal dari bank seksi ini. Urutan akhir dapat diatur pada daftar soal di blueprint.
            </p>

            {pickerError && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {pickerError}
              </p>
            )}

            {isPickerLoading ? (
              <div aria-busy="true" className="space-y-2">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-16 animate-pulse rounded-lg border border-border bg-muted" />
                ))}
              </div>
            ) : pickerQuestions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center">
                <p className="text-sm font-medium text-foreground">Tidak ada soal Approved yang cocok.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Coba kata kunci lain atau setujui soal dari menu Question Bank.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {pickerQuestions.map((question) => {
                  const selected = pickerSectionIndex !== null
                    && sections[pickerSectionIndex]?.questions.some((item) => item.id === question.id);

                  return (
                    <label
                      key={question.id}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-background p-3 transition-colors hover:bg-muted"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selected)}
                        onChange={() => handleToggleQuestion(question)}
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                        aria-label={`Pilih soal ${question.id}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium leading-relaxed text-foreground">
                          {question.stem}
                        </span>
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          ID #{question.id} · {question.difficulty} · Approved
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">
                {pickerMeta.total} soal tersedia · Halaman {pickerMeta.current_page} dari {pickerMeta.last_page}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPickerLoading || pickerPage <= 1}
                  onClick={() => setPickerPage((page) => page - 1)}
                  className="min-h-10"
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPickerLoading || pickerPage >= pickerMeta.last_page}
                  onClick={() => setPickerPage((page) => page + 1)}
                  className="min-h-10"
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPickerSectionIndex(null)}
              className="min-h-11"
            >
              Selesai Memilih
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
