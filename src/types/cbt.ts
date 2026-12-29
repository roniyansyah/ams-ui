export type ExamQuestionType =
  | 'single_choice'
  | 'multiple_choice'
  | 'mcma'
  | 'true_false'
  | 'short_answer'
  | 'matching'
  | 'hotspot'
  | 'essay'
  | 'mcq'
  | 'single';

export interface Question {
  id: number;
  question_id: number;
  section_id?: number;
  section_title?: string;
  section_timer_minutes?: number | null;
  transition_mode?: 'direct_continuous' | 'intermission_break' | string;
  break_duration_seconds?: number;
  type: ExamQuestionType;
  stem: string;
  stem_format?: 'auto' | 'html' | 'markdown' | 'latex';
  context_id?: number | null;
  context_body?: string | null;
  context_format?: 'auto' | 'html' | 'markdown' | 'latex' | null;
  context_media_url?: string | null;
  context_media_type?: 'text' | 'image' | 'audio' | 'video' | 'case_study' | string | null;
  options: Record<string, string> | null;
  payload?: Record<string, any> | null;
  user_answer: any;
  flagged: boolean;
}

export interface ExamSecurityChecklist {
  require_token?: boolean;
  fullscreen_lock?: boolean;
  block_tab_switch?: boolean;
  disable_copy_paste?: boolean;
}

export interface ExamSectionMeta {
  id: number;
  subject: string;
  section_timer_minutes: number | null;
  transition_mode: string;
  break_duration_seconds: number;
  question_count: number;
}

export interface ExamMeta {
  package_id: number;
  package_name: string;
  visual_mode: 'standard' | 'utbk' | 'cpns' | string;
  scoring_mode: 'same_weight' | 'custom_weight' | 'scale_score' | 'irt_classical' | string;
  duration_minutes: number;
  timer_mode: 'countdown' | 'no_limit' | string;
  enforce_section_timer: boolean;
  prevent_backtracking: boolean;
  randomize_option_order: boolean;
  extra_time_seconds: number;
  proctor_status: string;
  paused_at: string | null;
  security_checklist: ExamSecurityChecklist;
  sections: ExamSectionMeta[];
}

export interface ExamSession {
  session_id: number;
  attempt_id: number;
  restored: boolean;
}

export interface ExamSectionBreakdown {
  section_id: number;
  section_name: string;
  score: number;
  max_score: number;
  correct: number;
  total: number;
  percentage: number;
}

export interface ExamReviewItem {
  question_id: number;
  type: ExamQuestionType;
  stem: string;
  stem_format?: 'auto' | 'html' | 'markdown' | 'latex';
  user_answer: any;
  correct_answer: any;
  is_correct: 1 | 0 | null;
  explanation?: string | null;
  explanation_format?: 'auto' | 'html' | 'markdown' | 'latex';
  learning_topic?: string | null;
}

export interface ExamResult {
  attempt_id: number;
  package_id: number;
  program_access_id?: number | null;
  package_name: string;
  scoring_mode?: string;
  irt_model?: string | null;
  output_scale?: '0_100' | '100_1000' | string;
  raw_score?: number;
  final_score?: number;
  theta_estimate?: number | null;
  score_total: number;
  percentage?: number;
  passing_grade?: number;
  grade?: string | null;
  passed?: boolean;
  is_published?: boolean;
  reward_points?: number;
  tab_switch_count?: number;
  explanation_policy?: string;
  section_breakdown?: ExamSectionBreakdown[];
  review?: ExamReviewItem[];
  submitted_at: string;
}

export interface ExamState {
  questions: Question[];
  meta: ExamMeta | null;
  currentQuestionIndex: number;
  isLoading: boolean;
  error: string | null;

  // Actions
  setQuestions: (questions: Question[]) => void;
  setMeta: (meta: ExamMeta | null) => void;
  setCurrentQuestionIndex: (index: number) => void;
  setAnswer: (questionId: number, answer: any) => void;
  toggleFlag: (questionId: number) => void;
  reset: () => void;
}
