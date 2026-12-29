import type { ContentFormat } from '@/lib/safe-html';

export type ContextMediaType = 'text' | 'image' | 'audio' | 'video' | 'case_study';

export type QuestionTypeKey =
  | 'single_choice'
  | 'mcma'
  | 'true_false'
  | 'short_answer'
  | 'matching'
  | 'hotspot'
  | 'essay';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard' | 'hots';
export type QuestionStatus = 'draft' | 'pending_review' | 'approved' | 'revision_needed';

export interface TaxonomyItem {
  id: number;
  name: string;
  slug: string;
  contexts_count?: number;
  questions_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface LearningTopicOption {
  id: number;
  code?: string;
  name: string;
  group?: string | null;
}

export interface AssessmentContextRecord {
  id: number;
  topic_id?: number | null;
  topic?: { id: number; name: string; slug: string } | null;
  title: string;
  body_content: string;
  content_format: ContentFormat;
  media_url?: string | null;
  media_type: ContextMediaType;
  questions_count: number;
  questions?: AssessmentQuestionRecord[];
  created_at?: string;
  updated_at?: string;
}

export interface AssessmentQuestionRecord {
  id: number;
  context_id?: number | null;
  // Dynamic link exposes body & media only (NO context title)
  context_body?: string | null;
  context_format?: ContentFormat | null;
  context_media_url?: string | null;
  context_media_type?: ContextMediaType | null;
  learning_topic_id?: number | null;
  learning_topic?: { id: number; name: string; group?: string | null } | null;
  tag_ids: number[];
  tags: Array<{ id: number; name: string; slug: string }>;
  type: QuestionTypeKey;
  difficulty: QuestionDifficulty;
  estimated_seconds: number;
  stem: string;
  stem_format: ContentFormat;
  payload: Record<string, any>;
  answer_key: any;
  explanation?: string | null;
  explanation_format: ContentFormat;
  score_weight: number;
  status: QuestionStatus;
  review_notes?: string | null;
  reviewed_by?: number | null;
  reviewed_at?: string | null;
  points_rewarded?: number;
  reviewer?: { id: number; name: string; email: string } | null;
  author?: { id: number; name: string } | null;
  total_examination: number;
  created_at?: string;
  updated_at?: string;
}

export interface QuestionTypeMeta {
  value: QuestionTypeKey;
  label: string;
  shortLabel: string;
  description: string;
}

export const QUESTION_TYPES: QuestionTypeMeta[] = [
  {
    value: 'single_choice',
    label: 'Multiple Choice (Single Choice)',
    shortLabel: 'Single Choice',
    description: 'Satu jawaban benar dari beberapa pilihan opsi.',
  },
  {
    value: 'mcma',
    label: 'Multiple Choice Multiple Answer (MCMA)',
    shortLabel: 'MCMA',
    description: 'Peserta memilih lebih dari satu jawaban benar.',
  },
  {
    value: 'true_false',
    label: 'True or False / Categorize',
    shortLabel: 'T/F · Kategori',
    description: 'Benar/Salah tunggal atau tabel kategorisasi pernyataan.',
  },
  {
    value: 'short_answer',
    label: 'Fill in the Blank / Short Answer',
    shortLabel: 'Isian Singkat',
    description: 'Jawaban singkat berupa angka, kata, atau teks rumpang.',
  },
  {
    value: 'matching',
    label: 'Matching / Drag & Drop / Reorder',
    shortLabel: 'Matching / Urut',
    description: 'Pasangkan dua kolom atau urutkan item dengan tarik-lepas.',
  },
  {
    value: 'hotspot',
    label: 'Hot Text / Hotspot',
    shortLabel: 'Hot Text / Spot',
    description: 'Pilih frasa teks kunci atau tandai titik koordinat pada gambar.',
  },
  {
    value: 'essay',
    label: 'Essay / Uraian',
    shortLabel: 'Essay',
    description: 'Jawaban uraian terbuka dilengkapi rubrik penilaian opsional.',
  },
];

export const QUESTION_TYPE_MAP: Record<QuestionTypeKey, QuestionTypeMeta> = QUESTION_TYPES.reduce(
  (acc, item) => {
    acc[item.value] = item;
    return acc;
  },
  {} as Record<QuestionTypeKey, QuestionTypeMeta>
);

export const DIFFICULTY_META: Record<QuestionDifficulty, { label: string; className: string }> = {
  easy: { label: 'Easy', className: 'text-chart-3' },
  medium: { label: 'Medium', className: 'text-chart-2' },
  hard: { label: 'Hard', className: 'text-chart-4' },
  hots: { label: 'HOTS', className: 'text-chart-5' },
};

export const STATUS_META: Record<QuestionStatus, { label: string; className: string; dotClass: string }> = {
  draft: {
    label: 'Draft',
    className: 'bg-muted text-muted-foreground border-border',
    dotClass: 'bg-muted-foreground',
  },
  pending_review: {
    label: 'Pending Review',
    className: 'bg-chart-4/15 text-chart-4 border-chart-4/30',
    dotClass: 'bg-chart-4',
  },
  approved: {
    label: 'Approved',
    className: 'bg-chart-3/15 text-chart-3 border-chart-3/30',
    dotClass: 'bg-chart-3',
  },
  revision_needed: {
    label: 'Perlu Revisi',
    className: 'bg-chart-5/15 text-chart-5 border-chart-5/30',
    dotClass: 'bg-chart-5',
  },
};

export const CONTEXT_MEDIA_META: Record<ContextMediaType, { label: string }> = {
  text: { label: 'Teks / Wacana' },
  image: { label: 'Gambar / Infografis' },
  audio: { label: 'Audio (Listening)' },
  video: { label: 'Video' },
  case_study: { label: 'Data / Studi Kasus' },
};

export function createDefaultPayload(type: QuestionTypeKey): Record<string, any> {
  switch (type) {
    case 'single_choice':
      return {
        options: [
          { key: 'A', text: '', score: 1 },
          { key: 'B', text: '', score: 0 },
          { key: 'C', text: '', score: 0 },
          { key: 'D', text: '', score: 0 },
        ],
      };
    case 'mcma':
      return {
        options: [
          { key: 'A', text: '', score: 0.5 },
          { key: 'B', text: '', score: 0.5 },
          { key: 'C', text: '', score: 0 },
          { key: 'D', text: '', score: 0 },
        ],
        scoring_mode: 'partial',
      };
    case 'true_false':
      return {
        mode: 'single',
        categories: ['Benar', 'Salah'],
        statements: [
          { id: 's1', text: 'Pernyataan pertama...' },
          { id: 's2', text: 'Pernyataan kedua...' },
        ],
      };
    case 'short_answer':
      return {
        mode: 'short',
        case_sensitive: false,
        placeholder: 'Ketik jawaban Anda...',
        blanks: [{ id: '1', placeholder: 'Isi bagian rumpang' }],
      };
    case 'matching':
      return {
        mode: 'matching',
        left: [
          { id: 'l1', text: 'Item kiri 1' },
          { id: 'l2', text: 'Item kiri 2' },
        ],
        right: [
          { id: 'r1', text: 'Pasangan A' },
          { id: 'r2', text: 'Pasangan B' },
        ],
        items: [
          { id: 'i1', text: 'Langkah pertama' },
          { id: 'i2', text: 'Langkah kedua' },
          { id: 'i3', text: 'Langkah ketiga' },
        ],
      };
    case 'hotspot':
      return {
        mode: 'hot_text',
        source_text: 'Tandai kata atau frasa yang tepat pada kalimat ini.',
        text_tokens: [
          { id: 't1', text: 'Tandai kata' },
          { id: 't2', text: 'atau frasa' },
          { id: 't3', text: 'yang tepat' },
          { id: 't4', text: 'pada kalimat ini.' },
        ],
        image_url: '',
        markers: [],
      };
    case 'essay':
      return {
        min_words: 30,
        max_words: 300,
        keywords: [],
        rubric: [{ id: 'rb1', criterion: 'Ketepatan konsep & argumentasi', max_points: 10 }],
      };
  }
}

export function createDefaultAnswerKey(type: QuestionTypeKey): any {
  switch (type) {
    case 'single_choice':
      return 'A';
    case 'mcma':
      return ['A'];
    case 'true_false':
      return { mode: 'single', value: 'TRUE', map: { s1: 'Benar', s2: 'Salah' } };
    case 'short_answer':
      return { accepted: [''], blanks: { '1': [''] } };
    case 'matching':
      return { pairs: { l1: 'r1', l2: 'r2' }, order: ['i1', 'i2', 'i3'] };
    case 'hotspot':
      return { token_ids: ['t1'], marker_ids: [] };
    case 'essay':
      return { sample_answer: '' };
  }
}

export function stripMarkupPreview(raw?: string | null, maxLen = 140): string {
  if (!raw) return '';
  const cleaned = String(raw)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' [Rumus] ')
    .replace(/\$[^$]+\$/g, (m) => m.slice(1, -1))
    .replace(/[#*_`>~-]{1,3}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trim()}...`;
}

export function formatEstimateTime(seconds?: number | null): string {
  const sec = Math.max(0, Number(seconds || 0));
  if (sec < 60) return `${sec} dtk`;
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return r > 0 ? `${m} mnt ${r} dtk` : `${m} mnt`;
}

export function makeShortId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}
