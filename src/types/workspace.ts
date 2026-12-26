export type AccessStatus = 'WAITING' | 'ACTIVE' | 'COMPLETED' | 'EXPIRED' | 'SUSPENDED' | 'REVOKED';

export interface WorkspaceTag { id?: number; code: string; name: string; group?: string | null }
export interface WorkspaceProgram {
  id: number; name: string; slug: string; category_type?: string | null; short_description?: string | null;
  description?: string | null; thumbnail_url?: string | null; cover_url?: string | null;
  tags: WorkspaceTag[];
}
export interface WorkspaceBatch {
  id: number; name: string; code: string; starts_at?: string | null; ends_at?: string | null;
  mode: 'ONLINE' | 'OFFLINE' | 'HYBRID'; timezone: string; status: string;
}
export interface WorkspaceSession {
  id: number; title: string; starts_at: string; ends_at: string; timezone: string;
  mode: string; location?: string | null; status: string; meeting_url?: string | null;
  mentor_assignment_mode: 'ADMIN' | 'STUDENT' | 'HYBRID';
  mentor_assignments?: WorkspaceMentorAssignment[];
}
export interface WorkspaceMentorAssignment {
  id: number; role: string; status: string; capacity?: number | null; reserved_count: number;
  mentor: { id: number; name: string; specialization?: string | null };
}
export interface WorkspaceSessionUpdate {
  id: number; program_access_id?: number | null; session_id: number; type: 'SESSION_RESCHEDULED';
  payload: { title: string; starts_at: string; ends_at: string; timezone: string; reason?: string | null };
  occurred_at: string; acknowledged_at?: string | null;
}
export type WorkspaceHandlerTemplate = 'INFORMATION' | 'EXTERNAL_LINK' | 'FILE_DOWNLOAD' | 'EMBEDDED_PAGE' | 'VIDEO' | 'FORM' | 'IFRAME' | 'NATIVE';
export interface WorkspaceComponent {
  id: number; code: string; name: string; label?: string | null;
  handler_template: WorkspaceHandlerTemplate; handler_key?: string | null; icon?: string | null; sort_order: number;
  configuration?: Record<string, unknown> | null;
}
export interface WorkspaceMediaAsset {
  id: number;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  download_url: string;
  view_url?: string;
  cdn_url?: string | null;
}
export interface WorkspaceFormField {
  key: string; label: string; type: 'text' | 'textarea' | 'email' | 'number' | 'select' | 'checkbox' | 'date';
  required?: boolean; options?: string[];
}
export interface WorkspaceComponentContent {
  id: number; title: string; slug: string; summary?: string | null; body?: string | null;
  external_url?: string | null; payload?: { fields?: WorkspaceFormField[] } | null;
  sort_order: number; published_at?: string | null; media_asset?: WorkspaceMediaAsset | null;
}
export interface WorkspaceComponentSubmission {
  id: number; program_component_content_id: number; program_access_id: number;
  answers: Record<string, unknown>; submitted_at: string;
}
export interface WorkspaceCertificate { certificate_number: string; issued_at: string; revoked_at?: string | null }
export interface WorkspaceProgress {
  percent: number; content_count: number;
  breakdown: Record<string, Record<string, number>>;
  calculated_at?: string | null;
}
export interface WorkspaceAccess {
  id: number; user_id: number; status: AccessStatus; source_type: string;
  starts_at?: string | null; ends_at?: string | null; activated_at?: string | null;
  completed_at?: string | null; archived_at?: string | null; last_accessed_at?: string | null;
  program: WorkspaceProgram; batch?: WorkspaceBatch | null; next_session?: WorkspaceSession | null;
  primary_component?: string | null; progress: WorkspaceProgress;
  certificate?: WorkspaceCertificate | null;
  components?: WorkspaceComponent[];
}
export interface WorkspaceSummary {
  ACTIVE: number; WAITING: number; COMPLETED: number; EXPIRED: number;
  SUSPENDED: number; REVOKED: number; ARCHIVED: number;
}
export interface WorkspacePage {
  data: WorkspaceAccess[];
  links: Record<string, string | null>;
  meta: { current_page: number; last_page: number; per_page: number; total: number; from: number | null; to: number | null };
  summary: Partial<WorkspaceSummary>;
}
export interface CurriculumLesson {
  id: number; title: string; slug: string;
  content_kind: Exclude<WorkspaceHandlerTemplate, 'FORM' | 'IFRAME' | 'NATIVE'>;
  content_body?: string | null; external_url?: string | null; duration_minutes: number;
  order: number; is_published: boolean; is_preview: boolean; media_asset?: WorkspaceMediaAsset | null;
}
export interface CurriculumModule { id: number; title: string; description?: string | null; order: number; lessons: CurriculumLesson[] }

export interface ScheduleProgramFilter {
  program_id: number;
  access_id?: number | null;
  name: string;
  slug?: string;
  category_type?: string | null;
  batch_name?: string | null;
  status?: string;
  color: string;
  visible: boolean;
}

export interface ScheduleCalendarSession {
  id: number;
  program_id: number;
  program_batch_id?: number | null;
  program_name: string;
  batch_name?: string | null;
  access_id?: number | null;
  title: string;
  description?: string | null;
  starts_at: string;
  ends_at: string;
  timezone?: string;
  mode?: string;
  location?: string | null;
  meeting_url?: string | null;
  status: string;
  capacity?: number | null;
  reserved_count?: number;
  mentor_assignment_mode?: string;
  mentor_assignments?: WorkspaceMentorAssignment[];
  is_past?: boolean;
  is_cancelled?: boolean;
  is_completed?: boolean;
  is_logged?: boolean;
  honor?: number | null;
}

export interface SchedulePreferences {
  hidden_program_ids: number[];
  program_colors: Record<string, string>;
  updated_at?: string;
}

export interface StudentSchedulesResponse {
  programs: ScheduleProgramFilter[];
  sessions: ScheduleCalendarSession[];
  preferences: SchedulePreferences;
}

export interface ScheduleNoteItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface ScheduleNotePayload {
  items: ScheduleNoteItem[];
  history_count: number;
  history_index: number;
  max_history: number;
  can_undo: boolean;
  can_redo: boolean;
  updated_at: string;
  history: Array<{ index: number; saved_at: string; item_count: number }>;
}

export type BookingSourceFlow = 'STUDENT_REQUEST' | 'MENTOR_SLOT';
export type BookingRequestStatus =
  | 'PENDING_ADMIN_REVIEW'
  | 'PENDING_MENTOR_CONFIRMATION'
  | 'BOOKED'
  | 'COMPLETED'
  | 'REJECTED_BY_ADMIN'
  | 'REJECTED_BY_MENTOR'
  | 'CANCELLED';

export interface InstallmentQuotaTracker {
  id: number;
  term_number: number;
  title: string;
  amount: number;
  amount_paid: number;
  due_date: string;
  paid_at?: string | null;
  status: 'pending' | 'paid' | 'overdue' | 'bypassed';
  session_quota_unlock: number;
  is_unlocked: boolean;
}

export interface ScheduleQuotaSummary {
  program_access_id: number;
  program_id: number;
  program_name: string;
  overall_payment_status: string;
  has_schedule_component: boolean;
  total_sessions: number;
  unlocked_sessions: number;
  used_sessions: number;
  reserved_sessions: number;
  remaining_unlocked: number;
  trackers: InstallmentQuotaTracker[];
}

export interface MentorSummaryOption {
  id: number;
  name: string;
  specialization: string;
  hourly_rate: number;
}

export interface AvailableMentorSlot {
  id: number;
  mentor_id: number;
  program_id?: number | null;
  learning_topic?: string | null;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes?: number | null;
  teaching_mode?: string | null;
  max_capacity?: number | null;
  fee_min?: number | null;
  fee_max?: number | null;
  fee_unit?: 'PER_SESSION' | 'PER_HOUR';
  slot_status: 'available' | 'booked' | 'blocked';
  location?: string | null;
  mentor?: { id: number; name: string; specialization?: string | null } | null;
  program?: { id: number; name: string } | null;
}

export interface BookingRequestItem {
  id: number;
  source_flow: BookingSourceFlow;
  program_access_id: number;
  program_id: number;
  student_user_id: number;
  mentor_id?: number | null;
  available_time_id?: number | null;
  requested_date: string;
  start_time: string;
  end_time: string;
  mode: string;
  location?: string | null;
  topic: string;
  student_offered_fee: number;
  admin_approved_student_fee?: number | null;
  mentor_fee?: number | null;
  platform_margin?: number | null;
  wallet_hold_id?: number | null;
  session_id?: number | null;
  status: BookingRequestStatus;
  student_note?: string;
  admin_note?: string;
  mentor_note?: string;
  created_at: string;
  updated_at: string;
  student?: { id: number; name: string; email: string };
  mentor?: MentorSummaryOption | null;
  program?: { id: number; name: string; slug?: string };
  wallet_hold?: { id: number; amount: number; status: string; reason: string } | null;
  available_slot?: {
    id: number;
    date: string;
    start_time: string;
    end_time: string;
    fee_min?: number | null;
    fee_max?: number | null;
    fee_unit?: 'PER_SESSION' | 'PER_HOUR';
    slot_status: string;
  } | null;
}
