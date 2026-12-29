export type ProgramStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'ARCHIVED';
export type ProgramVisibility = 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
export type BatchStatus = 'DRAFT' | 'OPEN' | 'CLOSED' | 'COMPLETED' | 'CANCELLED';
export type BatchMode = 'ONLINE' | 'OFFLINE' | 'HYBRID';
export type ComponentHandlerTemplate =
  | 'INFORMATION'
  | 'EXTERNAL_LINK'
  | 'FILE_DOWNLOAD'
  | 'EMBEDDED_PAGE'
  | 'VIDEO'
  | 'FORM'
  | 'IFRAME'
  | 'NATIVE';

export interface MentorOption { id: number; name: string; specialization?: string | null }
export interface SessionMentorAssignment {
  id: number; mentor_id: number; role: string; status: string;
  capacity?: number | null; reserved_count: number;
  mentor: MentorOption;
}

export interface ProgramTag {
  id: number;
  code: string;
  name: string;
  group?: string | null;
  description?: string | null;
  sort_order?: number;
  is_active?: boolean;
  archived_at?: string | null;
}

export interface ComponentDefinition {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  handler_template: ComponentHandlerTemplate;
  handler_key?: string | null;
  icon?: string | null;
  config_schema?: Record<string, unknown> | null;
  is_system: boolean;
  is_available: boolean;
  sort_order: number;
  usage_count: number;
  deleted_at?: string | null;
}

export interface ComponentDefinitionPayload {
  code?: string;
  name: string;
  description?: string | null;
  handler_template: ComponentHandlerTemplate;
  handler_key?: string | null;
  icon?: string | null;
  config_schema?: Record<string, unknown> | null;
  sort_order?: number;
}

export interface ProgramComponent {
  id?: number;
  definition_id?: number;
  component_definition_id?: number;
  code: string;
  name: string;
  handler_template?: ComponentHandlerTemplate;
  handler_key?: string | null;
  icon?: string | null;
  is_enabled: boolean;
  label?: string | null;
  sort_order: number;
  configuration: Record<string, unknown>;
}

export type ComponentContentStatus = 'DRAFT' | 'PUBLISHED';
export interface MediaAsset {
  id: number;
  program_id?: number | null;
  learning_topic_id?: number | null;
  learning_topic?: {
    id: number;
    name: string;
    code?: string;
  } | null;
  title?: string;
  media_type?: 'video_embed' | 'pdf' | 'audio' | 'external_link' | 'document' | string;
  source_url?: string | null;
  estimated_seconds?: number;
  is_downloadable?: boolean;
  usage_count?: number;
  folder?: string;
  original_name: string;
  mime_type: string;
  extension: string;
  size_bytes: number;
  checksum_sha256?: string;
  storage_disk?: string;
  storage_path?: string;
  url?: string;
  download_url?: string | null;
  view_url?: string;
  cdn_url?: string | null;
  created_by?: number | null;
  updated_by?: number | null;
  uploader_name?: string | null;
  program?: {
    id: number;
    name: string;
    slug: string;
  } | null;
  deleted_at?: string | null;
  created_at?: string;
  updated_at?: string;
}
export interface ProgramComponentContent {
  id: number; program_component_id: number; title: string; slug: string;
  summary?: string | null; body?: string | null; external_url?: string | null;
  payload?: Record<string, unknown> | null; status: ComponentContentStatus;
  published_at?: string | null; sort_order: number; media_asset?: MediaAsset | null;
  deleted_at?: string | null;
}
export interface ProgramComponentContentPayload {
  title: string; slug?: string; summary?: string | null; body?: string | null;
  external_url?: string | null; media_asset_id?: number | null;
  payload?: Record<string, unknown> | null; status: ComponentContentStatus;
  sort_order?: number; reason: string;
}
export interface ProgramModule {
  id: number; program_id: number; title: string; description?: string | null;
  order: number; is_published: boolean; lessons: ProgramLesson[];
}
export interface ProgramLesson {
  id: number; title: string; slug: string; content_kind: Exclude<ComponentHandlerTemplate, 'FORM' | 'IFRAME' | 'NATIVE'>;
  content_body?: string | null; external_url?: string | null; duration_minutes: number;
  order: number; is_published: boolean; is_preview: boolean; media_asset?: MediaAsset | null;
}

export interface ProgramChild {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
  is_required: boolean;
}

export interface ProgramBatch {
  id: number;
  program_id: number;
  name: string;
  code: string;
  registration_starts_at?: string | null;
  registration_ends_at?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  capacity?: number | null;
  enrolled_count: number;
  mode: BatchMode;
  location?: string | null;
  timezone: string;
  price_override?: string | null;
  status: BatchStatus;
  allow_retakes: boolean;
}

export interface ProgramSession {
  id: number;
  program_batch_id: number;
  title: string;
  description?: string | null;
  starts_at: string;
  ends_at: string;
  timezone: string;
  mode: BatchMode;
  mentor_assignment_mode: 'ADMIN' | 'STUDENT' | 'HYBRID';
  location?: string | null;
  meeting_url?: string | null;
  capacity?: number | null;
  reserved_count: number;
  status: 'DRAFT' | 'SCHEDULED' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
  mentor_assignments?: SessionMentorAssignment[];
}

export interface ProgramSessionPayload {
  title: string;
  description?: string | null;
  starts_at: string;
  ends_at: string;
  timezone: string;
  mode: BatchMode;
  mentor_assignment_mode?: 'ADMIN' | 'STUDENT' | 'HYBRID';
  location?: string | null;
  meeting_url?: string | null;
  capacity?: number | null;
  reason?: string;
}

export interface Program {
  id: number;
  name: string;
  slug: string;
  short_description?: string | null;
  description?: string | null;
  thumbnail_url?: string | null;
  cover_url?: string | null;
  original_price?: string | null;
  base_price: string;
  category_type?: 'Core' | 'Chapter' | 'Partnership' | string | null;
  delivery_mode?: 'Daring' | 'Luring' | string | null;
  currency: 'IDR';
  visibility: ProgramVisibility;
  status: ProgramStatus;
  completion_rule?: Record<string, unknown> | null;
  published_at?: string | null;
  archived_at?: string | null;
  tags?: ProgramTag[];
  components?: ProgramComponent[];
  children?: ProgramChild[];
  batches?: ProgramBatch[];
  created_at?: string;
  updated_at?: string;
}

export interface ProgramMutationPayload {
  name: string;
  slug: string;
  short_description?: string | null;
  description?: string | null;
  thumbnail_url?: string | null;
  cover_url?: string | null;
  base_price: string;
  currency: 'IDR';
  visibility: ProgramVisibility;
  completion_rule?: Record<string, unknown> | null;
}

export interface ProgramWizardPayload {
  basics: ProgramMutationPayload;
  tag_ids: number[];
  components: Array<{
    id?: number;
    component_definition_id: number;
    is_enabled: boolean;
    label?: string | null;
    sort_order: number;
    configuration: Record<string, unknown>;
  }>;
  children: Array<{
    program_id: number;
    sort_order: number;
    is_required: boolean;
  }>;
  batches: Array<{
    id?: number;
    name: string;
    code: string;
    registration_starts_at?: string | null;
    registration_ends_at?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    capacity?: number | null;
    mode: BatchMode;
    location?: string | null;
    timezone: string;
    price_override?: string | null;
    allow_retakes: boolean;
  }>;
  delete_batch_ids: number[];
  reason: string;
}

export interface OrderItem {
  id: number;
  program_id: number;
  program_batch_id?: number | null;
  program_name: string;
  program_slug: string;
  batch_name?: string | null;
  batch_code?: string | null;
  unit_price: string;
  currency: 'IDR';
  quantity: 1;
  snapshot?: Record<string, unknown> | null;
}

export interface Order {
  id: number;
  user_id: number;
  status: 'pending' | 'paid' | 'refunded' | 'cancelled' | 'failed' | 'expired';
  subtotal?: string;
  discount_amount?: string;
  promo_code?: string | null;
  payment_fee?: string;
  payment_channel?: string | null;
  payment_channel_name?: string | null;
  notes?: string | null;
  total: string;
  currency: 'IDR';
  payment_provider?: string | null;
  payment_reference: string;
  snap_token?: string | null;
  meta?: Record<string, unknown> | null;
  paid_at?: string | null;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface CreateOrderPayload {
  programs: Array<{
    id: number;
    batch_id?: number | null;
    quantity: 1;
  }>;
  payment_provider?: string;
  payment_channel?: string;
  promo_code?: string;
  notes?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  links: Record<string, string | null>;
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
  };
}
