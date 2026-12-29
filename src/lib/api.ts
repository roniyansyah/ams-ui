import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig, AxiosResponse, AxiosRequestConfig } from 'axios';
import { ApiResponse, User, RegisterData, UserProfile, PasswordChangeData, BranchItem, UpdateProfilePayload } from '../types/auth';
import {
  ComponentDefinition,
  ComponentDefinitionPayload,
  ProgramComponentContent,
  ProgramComponentContentPayload,
  MediaAsset,
  ProgramModule,
  ProgramLesson,
  CreateOrderPayload,
  Order,
  PaginatedResponse,
  Program,
  ProgramBatch,
  ProgramSession,
  ProgramSessionPayload,
  ProgramMutationPayload,
  MentorOption,
  ProgramTag,
  ProgramWizardPayload,
} from '../types/sales';
import { ExamSession, Question, ExamResult } from '../types/cbt';
import { CurriculumModule, WorkspaceAccess, WorkspaceComponentContent, WorkspaceComponentSubmission, WorkspacePage, WorkspaceSessionUpdate } from '../types/workspace';
import { Menu } from '../types/system';
import { ColorPalette, ColorPaletteFormData } from '../types/theme';
import { clearBrowserSession } from './session';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Normalize API URL (remove trailing slash if exists)
const normalizedApiUrl = API_URL.replace(/\/$/, '');

type ApiErrorResponse = ApiResponse & {
  error?: string;
};

type PaginatedApiResponse<T> = ApiResponse<T> & {
  meta?: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};

// Create axios instance
export const api: AxiosInstance = axios.create({
  baseURL: `${normalizedApiUrl}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: false,
});

// ---- GET request deduplication & short-lived micro-cache ----
// Shares a single in-flight promise and short-lived result for identical concurrent GET requests
const inflightGets = new Map<string, Promise<any>>();
const recentGetCache = new Map<string, { data: any; timestamp: number }>();
const MUTATION_METHODS = new Set(['post', 'put', 'patch', 'delete']);
let dataRevision = 0;

// TTL for deduplicating identical rapid GET requests (e.g. React StrictMode or concurrent components)
const DEDUPE_TTL_MS = 600;

function buildDedupeKey(url: string, params?: any): string {
  const p = params ? JSON.stringify(params) : '';
  return `${dataRevision}:${url}?${p}`;
}

const originalGet = api.get.bind(api);

// Automatically intercept and deduplicate ALL api.get calls across the application
api.get = function <T = any, R = AxiosResponse<T>, D = any>(
  url: string,
  config?: AxiosRequestConfig<D>
): Promise<R> {
  const isBypass = Boolean(config?.params?.__fresh || (config as any)?.noDedupe);
  const key = buildDedupeKey(url, config?.params);

  if (!isBypass) {
    // 1. Check if identical request is currently in-flight
    if (inflightGets.has(key)) {
      return inflightGets.get(key) as Promise<R>;
    }

    // 2. Check if identical request completed very recently (e.g. React StrictMode mount/unmount/remount)
    const cached = recentGetCache.get(key);
    if (cached && Date.now() - cached.timestamp < DEDUPE_TTL_MS) {
      return Promise.resolve({
        data: cached.data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config: config as any,
      } as unknown as R);
    }
  }

  const promise = originalGet<T, R, D>(url, config)
    .then((response) => {
      const respObj = response as any;
      if (!isBypass && respObj && typeof respObj === 'object' && 'data' in respObj) {
        recentGetCache.set(key, { data: respObj.data, timestamp: Date.now() });
        setTimeout(() => {
          recentGetCache.delete(key);
        }, DEDUPE_TTL_MS * 2);
      }
      return response;
    })
    .finally(() => {
      inflightGets.delete(key);
    });

  if (!isBypass) {
    inflightGets.set(key, promise);
  }

  return promise as Promise<R>;
};

/**
 * Deduplicated GET helper (now api.get is automatically deduplicated,
 * keeping this for backward compatibility).
 */
export function deduplicatedGet<T>(url: string, config?: { params?: any }): Promise<{ data: T }> {
  return api.get<T>(url, config);
}

// Request interceptor - Add token to headers
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (config.method?.toLowerCase() === 'get' && dataRevision > 0) {
      config.params = {
        ...(config.params || {}),
        __data_revision: dataRevision,
      };
    }

    // Get token from localStorage
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors and token expiration
api.interceptors.response.use(
  (response) => {
    const method = response.config.method?.toLowerCase();
    if (method && MUTATION_METHODS.has(method)) {
      dataRevision += 1;
      recentGetCache.clear();
      inflightGets.clear();
    }

    return response;
  },
  (error: AxiosError<ApiErrorResponse>) => {
    // Handle network errors (no response from server)
    if (!error.response) {
      let message = 'Network error: Unable to connect to server';

      if (error.code === 'ERR_NETWORK') {
        message = 'Network error: Cannot connect to API server. Please check if the server is running.';
      } else if (error.code === 'ECONNREFUSED') {
        message = 'Connection refused: The API server is not running or not accessible.';
      } else if (error.request) {
        message = 'Network error: No response from server. Please check your connection and ensure the API server is running.';
      }

      console.error('Network Error:', {
        message: error.message,
        code: error.code,
        config: {
          url: error.config?.url,
          baseURL: error.config?.baseURL,
          method: error.config?.method,
        }
      });

      return Promise.reject(new Error(message));
    }

    // Handle 401 Unauthorized - Token expired or invalid
    if (error.response.status === 401) {
      if (typeof window !== 'undefined') {
        // Clear token, user, and Zustand auth-storage
        localStorage.removeItem('auth-storage');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        clearBrowserSession();

        // Only redirect if not already on login page
        if (window.location.pathname !== '/auth/login') {
          window.location.href = '/auth/login?reason=session_expired';
        }
      }
    }

    // Handle 422 Validation errors - Extract error messages
    if (error.response.status === 422 && error.response.data?.errors) {
      const validationErrors = error.response.data.errors;
      const firstError = Object.values(validationErrors)[0];
      const detailMessage = Array.isArray(firstError)
        ? firstError[0]
        : firstError || error.response.data.message || 'Validation failed';
      
      const customError = new Error(detailMessage) as any;
      customError.errors = validationErrors;
      customError.status = 422;
      return Promise.reject(customError);
    }

    // Handle other HTTP errors
    const message =
      error.response.data?.message ||
      error.response.data?.error ||
      error.message ||
      `API request failed with status ${error.response.status}`;
    const requestError = new Error(message) as Error & { status?: number };
    requestError.status = error.response.status;
    return Promise.reject(requestError);
  }
);

// API methods
export const apiClient = {
  // Auth endpoints
  auth: {
    login: async (credentials: { email: string; password: string }) => {
      const response = await api.post<ApiResponse<{
        user: User;
        token: string;
        expires_at?: string | null;
      }>>('/auth/login', credentials);
      return response.data;
    },

    register: async (data: RegisterData) => {
      const response = await api.post<ApiResponse<{
        user: User;
        token: string;
        expires_at?: string | null;
      }>>('/auth/register', data);
      return response.data;
    },

    googleRedirect: async () => {
      const response = await api.get<ApiResponse<string>>('/auth/google');
      return response.data;
    },

    logout: async () => {
      const response = await api.post<ApiResponse>('/auth/logout');
      return response.data;
    },

    me: async () => {
      const response = await api.get<ApiResponse<User>>('/auth/me');
      return response.data;
    },

    getProfile: async () => {
      const response = await api.get<ApiResponse<User>>('/auth/profile');
      return response.data;
    },

    updateProfile: async (data: UpdateProfilePayload) => {
      const response = await api.put<ApiResponse<User>>('/auth/profile', data);
      return response.data;
    },

    changePassword: async (data: PasswordChangeData) => {
      const response = await api.post<ApiResponse>('/auth/change-password', data);
      return response.data;
    },

    uploadHousePhoto: async (file: File) => {
      const formData = new FormData();
      formData.append('photo', file);
      const response = await api.post<ApiResponse<{ url: string }>>('/auth/profile/upload-house-photo', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    },

    uploadAvatar: async (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      const response = await api.post<ApiResponse<User>>('/auth/avatar', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    },

    requestOtp: async (type: 'email' | 'whatsapp', value: string) => {
      const response = await api.post<ApiResponse<{ type: string; value: string; dev_otp?: string }>>('/auth/otp/request', {
        type,
        value,
      });
      return response.data;
    },

    verifyOtp: async (type: 'email' | 'whatsapp', otp: string, value?: string) => {
      const response = await api.post<ApiResponse<User>>('/auth/otp/verify', {
        type,
        otp,
        value,
      });
      return response.data;
    },

    updateMentorSpecialization: async (data: { specialization: string | string[]; bio?: string; experience_years?: number }) => {
      const response = await api.put<ApiResponse<User>>('/auth/mentor/specialization', data);
      return response.data;
    },

    getBranches: async () => {
      const response = await api.get<ApiResponse<BranchItem[]>>('/branches');
      return response.data;
    },

    getBranch: async (id: number | string) => {
      const response = await api.get<ApiResponse<any>>(`/branches/${id}`);
      return response.data;
    },
  },

  // Sales endpoints
  sales: {
    getPrograms: async (params?: any) => {
      const response = await api.get<ApiResponse<Program[]>>('/programs', { params });
      return response.data;
    },

    getProgramTags: async () => {
      const response = await api.get<ApiResponse<ProgramTag[]>>('/programs/tags');
      return response.data;
    },

    getProgram: async (id: number | string) => {
      const response = await api.get<ApiResponse<Program>>(`/programs/${id}`);
      return response.data;
    },

    getOrders: async (params?: any) => {
      const response = await api.get<ApiResponse<Order[]>>('/orders', { params });
      return response.data;
    },

    getOrder: async (id: number | string, options?: { fresh?: boolean }) => {
      const response = await api.get<ApiResponse<Order>>(`/orders/${id}`, {
        params: options?.fresh ? { __fresh: Date.now() } : undefined,
      });
      return response.data;
    },

    createOrder: async (payload: CreateOrderPayload) => {
      const response = await api.post<ApiResponse<Order>>('/orders', payload);
      return response.data;
    },
    cancelOrder: async (id: number | string, reason?: string) => {
      const response = await api.post<ApiResponse<Order>>(`/orders/${id}/cancel`, { reason });
      return response.data;
    },
    requestOrderRefund: async (id: number | string, reason?: string) => {
      const response = await api.post<ApiResponse<Order>>(`/orders/${id}/refund`, { reason });
      return response.data;
    },
  },

  workspace: {
    list: async (params?: Record<string, unknown>) => {
      const response = await api.get<ApiResponse<WorkspacePage>>('/workspace', { params });
      return response.data;
    },
    get: async (accessId: number) => {
      const response = await api.get<ApiResponse<WorkspaceAccess>>(`/workspace/accesses/${accessId}`);
      return response.data;
    },
    archive: async (accessId: number) => {
      const response = await api.post<ApiResponse<WorkspaceAccess>>(`/workspace/accesses/${accessId}/archive`);
      return response.data;
    },
    restore: async (accessId: number) => {
      const response = await api.post<ApiResponse<WorkspaceAccess>>(`/workspace/accesses/${accessId}/restore`);
      return response.data;
    },
    curriculum: async (accessId: number) => {
      const response = await api.get<ApiResponse<CurriculumModule[]>>(`/workspace/accesses/${accessId}/curriculum`);
      return response.data;
    },
    componentContents: async (accessId: number, componentId: number) => {
      const response = await api.get<ApiResponse<WorkspaceComponentContent[]>>(`/workspace/accesses/${accessId}/components/${componentId}/contents`);
      return response.data;
    },
    submitComponentForm: async (accessId: number, componentId: number, contentId: number, answers: Record<string, unknown>) => {
      const response = await api.post<ApiResponse<WorkspaceComponentSubmission>>(`/workspace/accesses/${accessId}/components/${componentId}/contents/${contentId}/submissions`, { answers });
      return response.data;
    },
    downloadMedia: async (downloadUrl: string) => {
      const path = downloadUrl.replace(/^\/api\/v1/, '');
      return api.get<Blob>(path, { responseType: 'blob' });
    },
    completeLesson: async (accessId: number, lessonId: number, idempotencyKey: string) => {
      const response = await api.post(`/workspace/accesses/${accessId}/lessons/${lessonId}/complete`, {
        idempotency_key: idempotencyKey,
      });
      return response.data;
    },
    reserveMentor: async (accessId: number, sessionId: number, mentorAssignmentId: number, idempotencyKey: string) => {
      const response = await api.post(`/workspace/accesses/${accessId}/sessions/${sessionId}/mentor-reservations`, {
        mentor_assignment_id: mentorAssignmentId,
        idempotency_key: idempotencyKey,
      });
      return response.data;
    },
    sessionUpdates: async () => {
      const response = await api.get<ApiResponse<WorkspaceSessionUpdate[]>>('/workspace/session-updates');
      return response.data;
    },
    acknowledgeSessionUpdate: async (updateId: number) => {
      const response = await api.post<ApiResponse<WorkspaceSessionUpdate>>(`/workspace/session-updates/${updateId}/acknowledge`);
      return response.data;
    },
    schedules: async () => {
      const response = await api.get<ApiResponse<any>>('/workspace/schedules');
      return response.data;
    },
    getSchedulePreferences: async () => {
      const response = await api.get<ApiResponse<{
        hidden_program_ids: number[];
        program_colors: Record<string, string>;
        updated_at?: string;
      }>>('/workspace/schedule-preferences');
      return response.data;
    },
    saveSchedulePreferences: async (payload: {
      hidden_program_ids?: number[];
      program_colors?: Record<string, string>;
    }) => {
      const response = await api.put<ApiResponse<{
        hidden_program_ids: number[];
        program_colors: Record<string, string>;
        updated_at?: string;
      }>>('/workspace/schedule-preferences', payload);
      return response.data;
    },
    getScheduleNote: async () => {
      const response = await api.get<ApiResponse<any>>('/workspace/schedule-note');
      return response.data;
    },
    updateScheduleNote: async (payload: {
      action: 'save' | 'undo' | 'redo';
      items?: Array<{ id: string; text: string; checked: boolean }>;
    }) => {
      const response = await api.put<ApiResponse<any>>('/workspace/schedule-note', payload);
      return response.data;
    },
    scheduleQuotas: async () => {
      const response = await api.get<ApiResponse<any>>('/workspace/schedule-quotas');
      return response.data;
    },
    availableMentorSlots: async (params?: { search?: string; program_id?: number }) => {
      const response = await api.get<ApiResponse<any>>('/workspace/available-mentor-slots', { params });
      return response.data;
    },
    bookingRequests: async () => {
      const response = await api.get<ApiResponse<any>>('/workspace/booking-requests');
      return response.data;
    },
    createBookingRequest: async (payload: Record<string, unknown>) => {
      const response = await api.post<ApiResponse<any>>('/workspace/booking-requests', payload);
      return response.data;
    },
    cancelBookingRequest: async (id: number) => {
      const response = await api.post<ApiResponse<any>>(`/workspace/booking-requests/${id}/cancel`);
      return response.data;
    },
  },

  access: {
    freeEnroll: async (programId: number, programBatchId?: number | null) => {
      const response = await api.post<ApiResponse<{ id: number }>>('/access/free-enrollments', {
        program_id: programId,
        program_batch_id: programBatchId ?? null,
      });
      return response.data;
    },
    redeem: async (type: 'voucher' | 'enrollment-code', code: string, idempotencyKey: string) => {
      const response = await api.post<ApiResponse<{ id: number }>>(`/access/redeem-${type}`, {
        code,
        idempotency_key: idempotencyKey,
      });
      return response.data;
    },
  },

  // Wallet endpoints (Unified Student & Mentor)
  wallet: {
    me: async () => {
      const response = await api.get<ApiResponse<{
        has_pin: boolean;
        is_pin_locked: boolean;
        is_mentor?: boolean;
        total_balance?: string;
        total_pending_balance?: string;
        student_wallet: { id: number; balance: string; pending_balance: string };
        mentor_wallet: { id: number; balance: string; pending_balance: string };
        withdrawal_channels?: Array<{
          id: number;
          bank_name: string;
          bank_account_number: string;
          bank_account_name: string;
          is_primary: boolean;
          source?: string;
          updated_at?: string | null;
        }>;
        primary_withdrawal_channel?: {
          id: number;
          bank_name: string;
          bank_account_number: string;
          bank_account_name: string;
          is_primary: boolean;
          source?: string;
          updated_at?: string | null;
        } | null;
        recent_transactions: any[];
      }>>('/wallet/me');
      return response.data;
    },
    transactionDetail: async (id: number | string) => {
      const response = await api.get<ApiResponse<any>>(`/wallet/transactions/${id}`);
      return response.data;
    },
    setPin: async (pin: string) => {
      const response = await api.post<ApiResponse<null>>('/wallet/pin', { pin });
      return response.data;
    },
    payOrder: async (orderId: number, pin: string) => {
      const response = await api.post<ApiResponse<Order>>('/wallet/pay-order', { order_id: orderId, pin });
      return response.data;
    },
    withdraw: async (payload: {
      amount: number;
      bank_name: string;
      bank_account_number: string;
      bank_account_name: string;
      pin: string;
      notes?: string;
    }) => {
      const response = await api.post<ApiResponse<any>>('/wallet/withdraw', payload);
      return response.data;
    },
    withdrawalChannels: {
      list: async () => {
        const response = await api.get<ApiResponse<Array<{
          id: number;
          bank_name: string;
          bank_account_number: string;
          bank_account_name: string;
          is_primary: boolean;
          source?: string;
          updated_at?: string | null;
        }>>>('/wallet/withdrawal-channels');
        return response.data;
      },
      save: async (payload: {
        bank_name: string;
        bank_account_number: string;
        bank_account_name: string;
      }) => {
        const response = await api.put<ApiResponse<any>>('/wallet/withdrawal-channel', payload);
        return response.data;
      },
    },
  },

  // Mentor A-Teams endpoints
  mentor: {
    schedules: async () => {
      const response = await api.get<ApiResponse<any[]>>('/mentor/schedules');
      return response.data;
    },
    sessionLogs: async () => {
      const response = await api.get<ApiResponse<any>>('/mentor/session-logs');
      return response.data;
    },
    payslip: async (id: number) => {
      const response = await api.get<ApiResponse<any>>(`/mentor/payslips/${id}`);
      return response.data;
    },
    getAttendances: async (sessionId: number) => {
      const response = await api.get<ApiResponse<any>>(`/mentor/sessions/${sessionId}/attendances`);
      return response.data;
    },
    recordAttendance: async (sessionId: number, attendances: Array<{
      program_access_id: number;
      user_id: number;
      status: string;
      notes?: string;
    }>) => {
      const response = await api.post<ApiResponse<any>>(`/mentor/sessions/${sessionId}/attendances`, { attendances });
      return response.data;
    },
    completeAndLog: async (sessionId: number, payload: {
      topic: string;
      notes?: string;
      duration_minutes?: number;
      hourly_rate?: number;
    }) => {
      const response = await api.post<ApiResponse<any>>(`/mentor/sessions/${sessionId}/complete-and-log`, payload);
      return response.data;
    },
    availableTimes: {
      list: async () => {
        const response = await api.get<ApiResponse<any>>('/mentor/available-times');
        return response.data;
      },
      create: async (payload: Record<string, unknown>) => {
        const response = await api.post<ApiResponse<any>>('/mentor/available-times', payload);
        return response.data;
      },
      update: async (id: number, payload: Record<string, unknown>) => {
        const response = await api.patch<ApiResponse<any>>(`/mentor/available-times/${id}`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<null>>(`/mentor/available-times/${id}`);
        return response.data;
      },
    },
    bookingRequests: async () => {
      const response = await api.get<ApiResponse<any>>('/mentor/booking-requests');
      return response.data;
    },
    respondBookingRequest: async (id: number, payload: { decision: 'approve' | 'reject'; mentor_note?: string }) => {
      const response = await api.post<ApiResponse<any>>(`/mentor/booking-requests/${id}/respond`, payload);
      return response.data;
    },
  },

  // Public Mentor Application
  mentorApplications: {
    apply: async (payload: {
      name: string;
      email: string;
      phone: string;
      specialization: string;
      ktp_number?: string;
      cv_url?: string;
      certificate_url?: string;
      teaching_video_url?: string;
    }) => {
      const response = await api.post<ApiResponse<any>>('/mentor-applications', payload);
      return response.data;
    },
  },

  // CBT endpoints
  cbt: {


    getPackages: async (programAccessId: number) => {
      const response = await api.get<ApiResponse<any[]>>('/exams/packages', { params: { program_access_id: programAccessId } });
      return response.data;
    },
    getPackage: async (id: number | string, programAccessId: number) => {
      const response = await api.get<ApiResponse<any>>(`/exams/packages/${id}`, { params: { program_access_id: programAccessId } });
      return response.data;
    },
    startExam: async (packageId: number, programAccessId: number, tokenCode?: string) => {
      const response = await api.post<ApiResponse<ExamSession>>('/exams/start', {
        package_id: packageId,
        program_access_id: programAccessId,
        ...(tokenCode ? { token_code: tokenCode } : {}),
      });
      return response.data;
    },

    getQuestions: async (attemptId: number) => {
      const response = await api.get<ApiResponse<Question[]> & { meta?: import('../types/cbt').ExamMeta }>(
        `/exams/${attemptId}/questions`
      );
      return response.data;
    },

    saveAnswer: async (attemptId: number, questionId: number, answer?: any, flagged?: boolean) => {
      const payload: Record<string, any> = { question_id: questionId };
      if (answer !== undefined) payload.answer = answer;
      if (flagged !== undefined) payload.flagged = flagged;
      const response = await api.post<ApiResponse<null>>(`/exams/${attemptId}/answers`, payload);
      return response.data;
    },

    submitExam: async (attemptId: number) => {
      const response = await api.post<ApiResponse<{ score: number; raw_score?: number; percentage?: number; passed?: boolean; is_irt_pending?: boolean; reward_points?: number; submitted_at: string }>>(`/exams/${attemptId}/submit`);
      return response.data;
    },

    getResult: async (attemptId: number) => {
      const response = await api.get<ApiResponse<ExamResult>>(`/exams/${attemptId}/result`);
      return response.data;
    },

    logEvent: async (attemptId: number, type: string, meta?: any) => {
      const response = await api.post<ApiResponse<any>>(`/exams/${attemptId}/log`, { type, meta });
      return response.data;
    },

    heartbeat: async (attemptId: number) => {
      const response = await api.post<ApiResponse<any>>(`/exams/${attemptId}/heartbeat`);
      return response.data;
    },
  },

  // Menus endpoints
  menus: {
    get: async (params?: { layout?: 'users' | 'admin'; section?: 'topbar' | 'bottomnavigation' | 'sidebar' | 'header' }) => {
      const response = await deduplicatedGet<ApiResponse<Menu[]>>('/menus', { params });
      return response.data;
    },
  },

  // CMS endpoints
  cms: {
    posts: {
      list: async (params?: { page?: number; limit?: number; per_page?: number; search?: string; status?: string }) => {
        const response = await api.get<ApiResponse<any>>('/cms/posts', { params });
        return response.data;
      },
      create: async (payload: { title: string; content: string; status: string }) => {
        const response = await api.post<ApiResponse<any>>('/cms/posts', payload);
        return response.data;
      },
      update: async (id: number, payload: { title: string; content: string; status: string }) => {
        const response = await api.put<ApiResponse<any>>(`/cms/posts/${id}`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<null>>(`/cms/posts/${id}`);
        return response.data;
      },
    },
    pages: {
      list: async (params?: {
        page?: number;
        limit?: number;
        per_page?: number;
        search?: string;
        status?: string;
        editor_mode?: string;
        sort?: string;
      }) => {
        const response = await api.get<ApiResponse<any>>('/cms/pages', { params });
        return response.data;
      },
      detail: async (id: number) => {
        const response = await api.get<ApiResponse<any>>(`/cms/pages/${id}`);
        return response.data;
      },
      create: async (payload: {
        title: string;
        slug?: string;
        excerpt?: string;
        content: string;
        status: string;
        editor_mode?: 'visual' | 'code';
        content_format?: 'auto' | 'html' | 'markdown' | 'latex' | 'xml' | 'svg' | 'yaml' | 'json' | 'css' | 'js';
        template?: 'default' | 'centered' | 'full-width';
        show_in_footer?: boolean;
        meta_title?: string;
        meta_description?: string;
      }) => {
        const response = await api.post<ApiResponse<any>>('/cms/pages', payload);
        return response.data;
      },
      update: async (
        id: number,
        payload: {
          title?: string;
          slug?: string;
          excerpt?: string;
          content?: string;
          status?: string;
          editor_mode?: 'visual' | 'code';
          content_format?: 'auto' | 'html' | 'markdown' | 'latex' | 'xml' | 'svg' | 'yaml' | 'json' | 'css' | 'js';
          template?: 'default' | 'centered' | 'full-width';
          show_in_footer?: boolean;
          meta_title?: string;
          meta_description?: string;
        }
      ) => {
        const response = await api.put<ApiResponse<any>>(`/cms/pages/${id}`, payload);
        return response.data;
      },
      updateStatus: async (id: number, status: 'published' | 'draft') => {
        const response = await api.post<ApiResponse<any>>(`/cms/pages/${id}/status`, { status });
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<null>>(`/cms/pages/${id}`);
        return response.data;
      },
    },
    landingLayout: {
      get: async () => {
        const response = await api.get<ApiResponse<any>>('/cms/landing-layout');
        return response.data;
      },
      update: async (payload: {
        sections: any[];
        branding?: any;
        announcement_bar?: any;
        popups?: any[];
        footer?: any;
      }) => {
        const response = await api.put<ApiResponse<any>>('/cms/landing-layout', payload);
        return response.data;
      },
      reset: async () => {
        const response = await api.post<ApiResponse<any>>('/cms/landing-layout/reset');
        return response.data;
      },
    },
  },

  // Learning endpoints
  learning: {
    topics: {
      list: async (params?: { search?: string; include_inactive?: boolean }) => {
        const response = await api.get<ApiResponse<Array<{
          id: number;
          code: string;
          name: string;
          group?: string | null;
          description?: string | null;
          sort_order?: number;
          is_active?: boolean;
        }>>>('/learning/topics', { params });
        return response.data;
      },
      create: async (payload: {
        name: string;
        code?: string;
        group?: string;
        description?: string | null;
        sort_order?: number;
        is_active?: boolean;
      }) => {
        const response = await api.post<ApiResponse<any>>('/learning/topics', payload);
        return response.data;
      },
      update: async (id: number, payload: {
        name?: string;
        group?: string;
        description?: string | null;
        sort_order?: number;
        is_active?: boolean;
      }) => {
        const response = await api.put<ApiResponse<any>>(`/learning/topics/${id}`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<any>>(`/learning/topics/${id}`);
        return response.data;
      },
    },
    mentors: {
      list: async (params?: {
        page?: number;
        per_page?: number;
        limit?: number;
        search?: string;
        status?: string;
        topic_id?: number;
        branch_id?: number;
        sort?: string;
      }) => {
        const response = await api.get<ApiResponse<any>>('/learning/mentors', { params });
        return response.data;
      },
      get: async (id: number) => {
        const response = await api.get<ApiResponse<any>>(`/learning/mentors/${id}`);
        return response.data;
      },
      create: async (payload: {
        user_id: number;
        branch_id?: number | null;
        topic_ids: number[];
        bio?: string;
        experience_years?: number;
        cv_url?: string | null;
        employment_type?: string;
        is_active?: boolean;
      }) => {
        const response = await api.post<ApiResponse<any>>('/learning/mentors', payload);
        return response.data;
      },
      update: async (id: number, payload: {
        branch_id?: number | null;
        topic_ids?: number[];
        bio?: string;
        experience_years?: number;
        cv_url?: string | null;
        employment_type?: string;
        phone?: string | null;
        is_active?: boolean;
      }) => {
        const response = await api.put<ApiResponse<any>>(`/learning/mentors/${id}`, payload);
        return response.data;
      },
      updateStatus: async (id: number, isActive: boolean) => {
        const response = await api.post<ApiResponse<any>>(`/learning/mentors/${id}/status`, {
          is_active: isActive,
          status: isActive ? 'active' : 'inactive',
        });
        return response.data;
      },
      candidates: async () => {
        const response = await api.get<ApiResponse<Array<{
          id: number;
          name: string;
          email: string;
          phone?: string | null;
          branch_id?: number | null;
          branch?: { id: number; name: string; code?: string } | null;
          roles: Array<{ id: number; name: string }>;
        }>>>('/learning/mentor-candidates');
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete(`/learning/mentors/${id}`);
        return response.data;
      },
    },
    availableTimes: {
      list: async (params?: {
        mentor_id?: number | string;
        mentor_branch_id?: number | string;
        branch_id?: number | string;
        teaching_mode?: string;
        source_flow?: string;
        slot_status?: string;
        learning_topic?: string;
        start_date?: string;
        end_date?: string;
        page?: number;
        per_page?: number;
      }) => {
        const response = await api.get<ApiResponse<any> & { stats?: any; meta?: any }>('/learning/available-times', { params });
        return response.data;
      },
      create: async (data: Record<string, unknown>) => {
        const response = await api.post<ApiResponse<any>>('/learning/available-times', data);
        return response.data;
      },
      bulkGenerate: async (data: {
        mentor_id: number;
        branch_id?: number | null;
        physical_room_id?: number | null;
        learning_topic: string;
        start_date: string;
        end_date: string;
        repeat_type?: 'daily' | 'weekly' | 'monthly';
        repeat_interval?: number;
        days_of_week?: number[];
        start_time: string;
        end_time: string;
        duration_minutes: number;
        break_minutes?: number;
        teaching_mode?: 'ONLINE' | 'OFFLINE' | 'HYBRID';
        source_flow?: 'admin_to_mentor' | 'mentor_to_admin';
        location?: string | null;
        notes?: string;
        slot_status?: string;
      }) => {
        const response = await api.post<ApiResponse<any>>('/learning/available-times/bulk-generate', data);
        return response.data;
      },
      forwardToStudent: async (id: number, data?: { notes?: string }) => {
        const response = await api.post<ApiResponse<any>>(`/learning/available-times/${id}/forward-to-student`, data);
        return response.data;
      },
      update: async (id: number, data: Record<string, unknown>) => {
        const response = await api.patch<ApiResponse<any>>(`/learning/available-times/${id}`, data);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<any>>(`/learning/available-times/${id}`);
        return response.data;
      },
    },
    scheduleComponents: {
      list: async (params?: { session_mode?: string; search?: string; page?: number; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/learning/components/schedules', { params });
        return response.data;
      },
      get: async (id: number) => {
        const response = await api.get<ApiResponse<any>>(`/learning/components/schedules/${id}`);
        return response.data;
      },
      create: async (data: Record<string, unknown>) => {
        const response = await api.post<ApiResponse<any>>('/learning/components/schedules', data);
        return response.data;
      },
      update: async (id: number, data: Record<string, unknown>) => {
        const response = await api.put<ApiResponse<any>>(`/learning/components/schedules/${id}`, data);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<any>>(`/learning/components/schedules/${id}`);
        return response.data;
      },
    },
    classSessions: {
      list: async (params?: { program_id?: number; branch_id?: number; status?: string; page?: number; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/learning/class-sessions', { params });
        return response.data;
      },
      create: async (data: Record<string, unknown>) => {
        const response = await api.post<ApiResponse<any>>('/learning/class-sessions', data);
        return response.data;
      },
      start: async (sessionId: number) => {
        const response = await api.post<ApiResponse<any>>(`/learning/sessions/${sessionId}/start`);
        return response.data;
      },
      checkIn: async (sessionId: number, data: { pin?: string; token?: string; student_id?: number }) => {
        const response = await api.post<ApiResponse<any>>(`/learning/sessions/${sessionId}/check-in`, data);
        return response.data;
      },
      reschedule: async (sessionId: number, data: { student_id: number; reason: string; new_start?: string; new_end?: string; admin_override?: boolean }) => {
        const response = await api.post<ApiResponse<any>>(`/learning/sessions/${sessionId}/reschedule`, data);
        return response.data;
      },
      overrideAttendance: async (sessionId: number, data: { student_id: number; attendance_status: string; override_reason: string }) => {
        const response = await api.post<ApiResponse<any>>(`/learning/sessions/${sessionId}/override-attendance`, data);
        return response.data;
      },
      uploadDocumentation: async (sessionId: number, formData: FormData) => {
        const response = await api.post<ApiResponse<any>>(`/learning/sessions/${sessionId}/documentation`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
      },
      submitFeedback: async (sessionId: number, data: {
        student_id: number;
        feedback_rating?: number;
        feedback_criteria?: { discipline?: number; delivery?: number; mastery?: number; communication?: number };
        feedback_notes?: string;
        mentor_evaluation_notes?: string;
      }) => {
        const response = await api.post<ApiResponse<any>>(`/learning/sessions/${sessionId}/feedback`, data);
        return response.data;
      },
    },
    scheduleEvaluations: {
      list: async (params?: { branch_id?: number; program_id?: number; status?: string }) => {
        const response = await api.get<ApiResponse<any>>('/learning/schedule-evaluations', { params });
        return response.data;
      },
    },
    externalLinks: {
      list: async (params?: { program_id?: number; is_locked_by_installment?: boolean; search?: string; page?: number; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/learning/components/links', { params });
        return response.data;
      },
      create: async (data: Record<string, unknown>) => {
        const response = await api.post<ApiResponse<any>>('/learning/components/links', data);
        return response.data;
      },
      update: async (id: number, data: Record<string, unknown>) => {
        const response = await api.put<ApiResponse<any>>(`/learning/components/links/${id}`, data);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<any>>(`/learning/components/links/${id}`);
        return response.data;
      },
    },
    schedules: {
      remove: async (mentorId: number, scheduleId: number) => {
        const response = await api.delete(`/learning/mentors/${mentorId}/schedules/${scheduleId}`);
        return response.data;
      },
    },
    curriculum: {
      list: async (programId: number) => {
        const response = await api.get<ApiResponse<ProgramModule[]>>(`/learning/programs/${programId}/curriculum`);
        return response.data;
      },
      modules: {
        create: async (programId: number, payload: { title: string; description?: string | null; order?: number; is_published?: boolean; reason: string }) => {
          const response = await api.post<ApiResponse<ProgramModule>>(`/learning/programs/${programId}/modules`, payload);
          return response.data;
        },
        update: async (id: number, payload: { title?: string; description?: string | null; order?: number; is_published?: boolean; reason: string }) => {
          const response = await api.put<ApiResponse<ProgramModule>>(`/learning/modules/${id}`, payload);
          return response.data;
        },
        remove: async (id: number, reason: string) => {
          const response = await api.delete(`/learning/modules/${id}`, { data: { reason } });
          return response.data;
        },
      },
      lessons: {
        create: async (moduleId: number, payload: Record<string, unknown>) => {
          const response = await api.post<ApiResponse<ProgramLesson>>(`/learning/modules/${moduleId}/lessons`, payload);
          return response.data;
        },
        update: async (id: number, payload: Record<string, unknown>) => {
          const response = await api.put<ApiResponse<ProgramLesson>>(`/learning/lessons/${id}`, payload);
          return response.data;
        },
        remove: async (id: number, reason: string) => {
          const response = await api.delete(`/learning/lessons/${id}`, { data: { reason } });
          return response.data;
        },
      },
    },
  },

  // Finance endpoints
  finance: {
    transactions: {
      remove: async (id: number) => {
        const response = await api.delete(`/finance/transactions/${id}`);
        return response.data;
      },
    },
    invoices: {
      remove: async (id: number) => {
        const response = await api.delete(`/finance/invoices/${id}`);
        return response.data;
      },
    },
    orders: {
      list: async (params?: { status?: string; search?: string; page?: number; per_page?: number }) => {
        const response = await api.get<{
          success: boolean;
          message: string;
          data: any[];
          meta?: {
            current_page: number;
            last_page: number;
            per_page: number;
            total: number;
          };
        }>('/finance/orders', { params });
        return response.data;
      },
      confirmPaid: async (id: number) => {
        const response = await api.post<ApiResponse<any>>(`/finance/orders/${id}/confirm`);
        return response.data;
      },
      updateStatus: async (id: number, status: 'pending' | 'failed' | 'expired') => {
        const response = await api.patch<ApiResponse<any>>(`/finance/orders/${id}/status`, { status });
        return response.data;
      },
    },
  },

  // Theme endpoints
  theme: {
    palettes: {
      list: async () => {
        const response = await api.get<ColorPalette[]>('/admin/theme/palettes');
        return response.data;
      },
      active: async () => {
        const response = await api.get<ColorPalette>('/theme/palettes/active');
        return response.data;
      },
      create: async (payload: ColorPaletteFormData) => {
        const response = await api.post<ColorPalette>('/admin/theme/palettes', payload);
        return response.data;
      },
      update: async (id: number, payload: ColorPaletteFormData) => {
        const response = await api.put<ColorPalette>(`/admin/theme/palettes/${id}`, payload);
        return response.data;
      },
      setDefault: async (id: number) => {
        const response = await api.post<ColorPalette>(`/admin/theme/palettes/${id}/default`);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete(`/admin/theme/palettes/${id}`);
        return response.data;
      },
    },
  },

  // Admin endpoints
  admin: {
    programs: {
      list: async (params?: Record<string, unknown>) => {
        const response = await deduplicatedGet<ApiResponse<PaginatedResponse<Program>>>(
          '/admin/programs',
          { params },
        );
        return response.data;
      },
      get: async (id: number) => {
        const response = await api.get<ApiResponse<Program>>(`/admin/programs/${id}`);
        return response.data;
      },
      create: async (payload: ProgramMutationPayload) => {
        const response = await api.post<ApiResponse<Program>>('/admin/programs', payload);
        return response.data;
      },
      update: async (id: number, payload: ProgramMutationPayload) => {
        const response = await api.put<ApiResponse<Program>>(`/admin/programs/${id}`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        await api.delete(`/admin/programs/${id}`);
      },
      transition: async (id: number, action: 'publish' | 'unpublish' | 'archive' | 'restore', reason: string) => {
        const response = await api.post<ApiResponse<Program>>(
          `/admin/programs/${id}/${action}`,
          { reason },
        );
        return response.data;
      },
      syncTags: async (id: number, tagIds: number[], reason: string) => {
        const response = await api.put<ApiResponse<ProgramTag[]>>(
          `/admin/programs/${id}/tags`,
          { tag_ids: tagIds, reason },
        );
        return response.data;
      },
      syncComponents: async (id: number, components: ProgramWizardPayload['components'], reason: string) => {
        const response = await api.put<ApiResponse<Program['components']>>(
          `/admin/programs/${id}/components`,
          { components, reason },
        );
        return response.data;
      },
      syncRelations: async (id: number, children: ProgramWizardPayload['children'], reason: string) => {
        const response = await api.put<ApiResponse<Program['children']>>(
          `/admin/programs/${id}/relations`,
          { children, reason },
        );
        return response.data;
      },
      mentorOptions: async () => {
        const response = await api.get<ApiResponse<MentorOption[]>>('/admin/mentor-options');
        return response.data;
      },
        batches: {
        list: async (programId: number) => {
          const response = await api.get<ApiResponse<ProgramBatch[]>>(
            `/admin/programs/${programId}/batches`,
          );
          return response.data;
        },
          create: async (programId: number, payload: ProgramWizardPayload['batches'][number]) => {
          const response = await api.post<ApiResponse<ProgramBatch>>(
            `/admin/programs/${programId}/batches`,
            payload,
          );
            return response.data;
          },
          update: async (programId: number, batchId: number, payload: ProgramWizardPayload['batches'][number]) => {
            const response = await api.put<ApiResponse<ProgramBatch>>(
              `/admin/programs/${programId}/batches/${batchId}`,
              payload,
            );
            return response.data;
          },
          remove: async (programId: number, batchId: number) => {
            await api.delete(`/admin/programs/${programId}/batches/${batchId}`);
          },
          sessions: {
            list: async (programId: number, batchId: number) => {
              const response = await api.get<ApiResponse<ProgramSession[]>>(`/admin/programs/${programId}/batches/${batchId}/sessions`);
              return response.data;
            },
            create: async (programId: number, batchId: number, payload: ProgramSessionPayload) => {
              const response = await api.post<ApiResponse<ProgramSession>>(`/admin/programs/${programId}/batches/${batchId}/sessions`, payload);
              return response.data;
            },
            update: async (programId: number, batchId: number, sessionId: number, payload: ProgramSessionPayload) => {
              const response = await api.put<ApiResponse<ProgramSession>>(`/admin/programs/${programId}/batches/${batchId}/sessions/${sessionId}`, payload);
              return response.data;
            },
            remove: async (programId: number, batchId: number, sessionId: number) => {
              await api.delete(`/admin/programs/${programId}/batches/${batchId}/sessions/${sessionId}`);
            },
            transition: async (programId: number, batchId: number, sessionId: number, status: ProgramSession['status'], reason: string) => {
              const response = await api.post<ApiResponse<ProgramSession>>(`/admin/programs/${programId}/batches/${batchId}/sessions/${sessionId}/transition`, { status, reason });
              return response.data;
            },
            assignMentor: async (programId: number, batchId: number, sessionId: number, mentorId: number, capacity?: number | null) => {
              const response = await api.post(`/admin/programs/${programId}/batches/${batchId}/sessions/${sessionId}/mentor-assignments`, {
                mentor_id: mentorId,
                role: 'lead',
                capacity: capacity ?? null,
                reason: 'Menetapkan mentor melalui administrasi Program',
              });
              return response.data;
            },
            endMentorAssignment: async (programId: number, batchId: number, sessionId: number, assignmentId: number) => {
              await api.delete(`/admin/programs/${programId}/batches/${batchId}/sessions/${sessionId}/mentor-assignments/${assignmentId}`, {
                data: { reason: 'Mengakhiri assignment mentor melalui administrasi Program' },
              });
            },
          },
        },
    },
    tags: {
      list: async (params?: { search?: string; include_archived?: boolean }) => {
        const response = await api.get<ApiResponse<ProgramTag[]>>('/admin/tags', { params });
        return response.data;
      },
      create: async (payload: Omit<ProgramTag, 'id'>) => {
        const response = await api.post<ApiResponse<ProgramTag>>('/admin/tags', payload);
        return response.data;
      },
      update: async (id: number, payload: Partial<ProgramTag>) => {
        const response = await api.put<ApiResponse<ProgramTag>>(`/admin/tags/${id}`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        await api.delete(`/admin/tags/${id}`);
      },
    },
    componentDefinitions: {
      list: async (params?: { search?: string; include_archived?: boolean }) => {
        const response = await api.get<ApiResponse<ComponentDefinition[]>>(
          '/admin/component-definitions', { params },
        );
        return response.data;
      },
      create: async (payload: ComponentDefinitionPayload) => {
        const response = await api.post<ApiResponse<ComponentDefinition>>('/admin/component-definitions', payload);
        return response.data;
      },
      update: async (id: number, payload: Partial<ComponentDefinitionPayload>) => {
        const response = await api.put<ApiResponse<ComponentDefinition>>(`/admin/component-definitions/${id}`, payload);
        return response.data;
      },
      archive: async (id: number, reason: string) => {
        await api.delete(`/admin/component-definitions/${id}`, { data: { reason } });
      },
      restore: async (id: number, reason: string) => {
        const response = await api.post<ApiResponse<ComponentDefinition>>(`/admin/component-definitions/${id}/restore`, { reason });
        return response.data;
      },
      forceDelete: async (id: number, reason: string) => {
        await api.delete(`/admin/component-definitions/${id}/force`, { data: { reason } });
      },
    },
    programContents: {
      list: async (programId: number, componentId: number, params?: { include_archived?: boolean }) => {
        const response = await api.get<ApiResponse<ProgramComponentContent[]>>(`/admin/programs/${programId}/components/${componentId}/contents`, { params });
        return response.data;
      },
      create: async (programId: number, componentId: number, payload: ProgramComponentContentPayload) => {
        const response = await api.post<ApiResponse<ProgramComponentContent>>(`/admin/programs/${programId}/components/${componentId}/contents`, payload);
        return response.data;
      },
      update: async (programId: number, componentId: number, contentId: number, payload: Partial<ProgramComponentContentPayload>) => {
        const response = await api.put<ApiResponse<ProgramComponentContent>>(`/admin/programs/${programId}/components/${componentId}/contents/${contentId}`, payload);
        return response.data;
      },
      archive: async (programId: number, componentId: number, contentId: number, reason: string) => {
        await api.delete(`/admin/programs/${programId}/components/${componentId}/contents/${contentId}`, { data: { reason } });
      },
      restore: async (programId: number, componentId: number, contentId: number, reason: string) => {
        const response = await api.post<ApiResponse<ProgramComponentContent>>(`/admin/programs/${programId}/components/${componentId}/contents/${contentId}/restore`, { reason });
        return response.data;
      },
    },
    mediaAssets: {
      list: async (programId: number) => {
        const response = await api.get<ApiResponse<MediaAsset[]>>(`/admin/programs/${programId}/media-assets`);
        return response.data;
      },
      upload: async (programId: number, file: File, reason: string, onProgress?: (percent: number) => void) => {
        const form = new FormData();
        form.append('file', file);
        form.append('reason', reason);
        const response = await api.post<ApiResponse<MediaAsset>>(`/admin/programs/${programId}/media-assets`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (event) => onProgress?.(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
        });
        return response.data;
      },
      remove: async (programId: number, mediaAssetId: number, reason: string) => {
        await api.delete(`/admin/programs/${programId}/media-assets/${mediaAssetId}`, { data: { reason } });
      },
    },
    mediaLibrary: {
      list: async (params?: {
        search?: string;
        program_id?: number | string;
        type?: string;
        folder?: string;
        learning_topic_id?: number | string;
        page?: number;
        limit?: number;
        per_page?: number;
      }) => {
        const response = await api.get<ApiResponse<MediaAsset[]> & { meta?: { total_storage_bytes?: number; total_storage_mb?: number; total_estimated_seconds?: number } }>(
          '/admin/media-library',
          { params }
        );
        return response.data;
      },
      addLink: async (data: {
        title: string;
        media_type: string;
        source_url: string;
        estimated_seconds?: number;
        learning_topic_id?: number | null;
        program_id?: number | null;
        folder?: string;
        is_downloadable?: boolean;
      }) => {
        const response = await api.post<ApiResponse<any>>('/admin/media-library/link', data);
        return response.data;
      },
      update: async (id: number, data: Record<string, any>) => {
        const response = await api.put<ApiResponse<any>>(`/admin/media-library/${id}`, data);
        return response.data;
      },
      upload: async (
        file: File,
        options?: {
          program_id?: number;
          folder?: string;
          reason?: string;
          title?: string;
          media_type?: string;
          learning_topic_id?: number | null;
          estimated_seconds?: number;
          is_downloadable?: boolean;
        },
        reasonOrProgress?: string | ((percent: number) => void),
        maybeProgress?: (percent: number) => void
      ) => {
        let finalReason = options?.reason || 'Unggah materi ke Media Library Cloud';
        let onProgress: ((percent: number) => void) | undefined;

        if (typeof reasonOrProgress === 'string') {
          finalReason = reasonOrProgress;
          onProgress = maybeProgress;
        } else if (typeof reasonOrProgress === 'function') {
          onProgress = reasonOrProgress;
        }

        const form = new FormData();
        form.append('file', file);
        form.append('reason', finalReason);
        if (options?.program_id) form.append('program_id', String(options.program_id));
        if (options?.folder) form.append('folder', options.folder);
        if (options?.title) form.append('title', options.title);
        if (options?.media_type) form.append('media_type', options.media_type);
        if (options?.learning_topic_id) form.append('learning_topic_id', String(options.learning_topic_id));
        if (options?.estimated_seconds !== undefined) form.append('estimated_seconds', String(options.estimated_seconds));
        if (options?.is_downloadable !== undefined) form.append('is_downloadable', String(options.is_downloadable));
        const response = await api.post<ApiResponse<MediaAsset>>('/admin/media-library/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (event) => onProgress?.(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
        });
        return response.data;
      },
      remove: async (mediaAssetId: number, reason: string) => {
        await api.delete(`/admin/media-library/${mediaAssetId}`, { data: { reason } });
      },
    },
    branches: {
      list: async (params?: {
        search?: string;
        status?: 'all' | 'active' | 'inactive';
        type?: 'all' | 'Core' | 'Chapter' | 'Partnership';
        sort?: string;
      }) => {
        const response = await api.get<ApiResponse<any[]>>('/admin/branches', { params });
        return response.data;
      },
      get: async (id: number) => {
        const response = await api.get<ApiResponse<any>>(`/admin/branches/${id}`);
        return response.data;
      },
      create: async (payload: {
        code: string;
        name: string;
        type?: 'Core' | 'Chapter' | 'Partnership';
        province?: string | null;
        city?: string | null;
        address?: string | null;
        maps_url?: string | null;
        front_photo_url?: string | null;
        phone?: string | null;
        operational_whatsapp?: string | null;
        operational_email?: string | null;
        pj_name?: string | null;
        pj_phone?: string | null;
        pj_email?: string | null;
        expires_at?: string | null;
        manager_id?: number | null;
        row_status?: 0 | 1;
        is_active?: boolean;
      }) => {
        const response = await api.post<ApiResponse<any>>('/admin/branches', payload);
        return response.data;
      },
      update: async (
        id: number,
        payload: {
          code?: string;
          name?: string;
          type?: 'Core' | 'Chapter' | 'Partnership';
          province?: string | null;
          city?: string | null;
          address?: string | null;
          maps_url?: string | null;
          front_photo_url?: string | null;
          phone?: string | null;
          operational_whatsapp?: string | null;
          operational_email?: string | null;
          pj_name?: string | null;
          pj_phone?: string | null;
          pj_email?: string | null;
          expires_at?: string | null;
          manager_id?: number | null;
          row_status?: 0 | 1;
          is_active?: boolean;
        }
      ) => {
        const response = await api.put<ApiResponse<any>>(`/admin/branches/${id}`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<{ id: number; deleted: boolean }>>(`/admin/branches/${id}`);
        return response.data;
      },
      uploadPhoto: async (file: File) => {
        const formData = new FormData();
        formData.append('photo', file);
        const response = await api.post<
          ApiResponse<{ url: string; original_name?: string; mime_type?: string }>
        >('/admin/branches/upload-photo', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
      },
      assignStaff: async (
        branchId: number,
        payload: {
          role: string;
          user_id?: number;
          name?: string;
          email?: string;
          phone?: string | null;
        }
      ) => {
        const response = await api.post<ApiResponse<any>>(
          `/admin/branches/${branchId}/staff`,
          payload
        );
        return response.data;
      },
      removeStaff: async (branchId: number, userId: number, role: string) => {
        const response = await api.delete<ApiResponse<any>>(
          `/admin/branches/${branchId}/staff/${userId}`,
          { params: { role } }
        );
        return response.data;
      },
    },
    users: {
      list: async (params?: {
        page?: number;
        limit?: number;
        per_page?: number;
        search?: string;
        role?: string;
        branch_id?: number;
        status?: string;
        verified?: string;
        inactive_6m?: boolean | string;
        sort?: string;
        fields?: string;
      }) => {
        const response = await api.get<ApiResponse<any>>('/admin/users', { params });
        return response.data;
      },
      create: async (payload: any) => {
        const response = await api.post<ApiResponse<any>>('/admin/users', payload);
        return response.data;
      },
      get: async (id: number) => {
        const response = await api.get<ApiResponse<any>>(`/admin/users/${id}`);
        return response.data;
      },
      update: async (id: number, payload: any) => {
        const response = await api.put<ApiResponse<any>>(`/admin/users/${id}`, payload);
        return response.data;
      },
      updateStatus: async (id: number, status: 'active' | 'suspend' | 'non_active') => {
        const response = await api.post<ApiResponse<any>>(`/admin/users/${id}/status`, { status });
        return response.data;
      },
      updateVerify: async (id: number, is_verified?: boolean) => {
        const response = await api.post<ApiResponse<any>>(`/admin/users/${id}/verify`, { is_verified });
        return response.data;
      },
      resetPassword: async (id: number, payload: { use_default?: boolean; password?: string }) => {
        const response = await api.post<ApiResponse<any>>(`/admin/users/${id}/reset-password`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<any>>(`/admin/users/${id}`);
        return response.data;
      },
    },
    menus: {
      list: async (params?: { layout?: 'users' | 'admin'; section?: 'topbar' | 'bottomnavigation' | 'sidebar' | 'header' }) => {
        const response = await api.get<ApiResponse<Menu[]>>('/admin/menus', { params });
        return response.data;
      },
      create: async (payload: Partial<Menu>) => {
        const response = await api.post<ApiResponse<Menu>>('/admin/menus', payload);
        return response.data;
      },
      update: async (id: number, payload: Partial<Menu>) => {
        const response = await api.put<ApiResponse<Menu>>(`/admin/menus/${id}`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete(`/admin/menus/${id}`);
        return response.data;
      },
    },
    roles: {
      list: async (params?: { guard_name?: 'web' | 'sanctum' }) => {
        const response = await api.get<ApiResponse<any[]>>('/admin/roles', { params });
        return response.data;
      },
      create: async (payload: { name: string; permissions?: string[] }) => {
        const response = await api.post<ApiResponse<any>>('/admin/roles', payload);
        return response.data;
      },
      update: async (id: number, payload: { name?: string; permissions?: string[] }) => {
        const response = await api.put<ApiResponse<any>>(`/admin/roles/${id}`, payload);
        return response.data;
      },
      remove: async (id: number) => {
        const response = await api.delete<ApiResponse<any>>(`/admin/roles/${id}`);
        return response.data;
      },
      permissions: {
        list: async () => {
          const response = await api.get<ApiResponse<any[]>>('/admin/permissions');
          return response.data;
        }
      }
    },
    transactions: {
      approve: async (id: number) => {
        const response = await api.post<ApiResponse<any>>(`/admin/transactions/${id}/approve`);
        return response.data;
      },
      reject: async (id: number, reason?: string, refundToWallet: boolean = true) => {
        const response = await api.post<ApiResponse<any>>(`/admin/transactions/${id}/reject`, {
          reason,
          refund_to_wallet: refundToWallet,
        });
        return response.data;
      },
    },
    withdrawals: {
      list: async (params?: { status?: string; search?: string; page?: number; limit?: number; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/admin/withdrawals', { params });
        return response.data;
      },
      approve: async (id: number, payload: { transfer_reference: string; proof_url?: string }) => {
        const response = await api.post<ApiResponse<any>>(`/admin/withdrawals/${id}/approve`, payload);
        return response.data;
      },
      reject: async (id: number, reason: string) => {
        const response = await api.post<ApiResponse<any>>(`/admin/withdrawals/${id}/reject`, { reason });
        return response.data;
      },
    },
    mentorApplications: {
      list: async (params?: { status?: string; search?: string; page?: number; limit?: number; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/admin/mentor-applications', { params });
        return response.data;
      },
      get: async (id: number) => {
        const response = await api.get<ApiResponse<any>>(`/admin/mentor-applications/${id}`);
        return response.data;
      },
      updateStatus: async (id: number, payload: {
        status: string;
        written_test_score?: number;
        interview_notes?: string;
        assigned_role?: string;
      }) => {
        const response = await api.patch<ApiResponse<any>>(`/admin/mentor-applications/${id}/status`, payload);
        return response.data;
      },
    },
    store: {
      products: async (params?: { category?: string; search?: string; page?: number; limit?: number; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/admin/store/products', { params });
        return response.data;
      },
      createProduct: async (data: any) => {
        const response = await api.post<ApiResponse<any>>('/admin/store/products', data);
        return response.data;
      },
      updateProduct: async (id: number, data: any) => {
        const response = await api.put<ApiResponse<any>>(`/admin/store/products/${id}`, data);
        return response.data;
      },
      deleteProduct: async (id: number) => {
        const response = await api.delete<ApiResponse<any>>(`/admin/store/products/${id}`);
        return response.data;
      },
      orders: async (params?: { status?: string; search?: string; page?: number; limit?: number; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/admin/store/orders', { params });
        return response.data;
      },
      updateOrderStatus: async (id: number, status: string, trackingNumber?: string) => {
        const response = await api.patch<ApiResponse<any>>(`/admin/store/orders/${id}/status`, {
          status,
          tracking_number: trackingNumber,
        });
        return response.data;
      },
    },
    ams: {
      consolidation: async () => {
        const response = await api.get<ApiResponse<any>>('/admin/ams/consolidation');
        return response.data;
      },
    },
    programAccesses: {
      grant: async (payload: {
        user_id: number;
        program_id: number;
        program_batch_id?: number | null;
        starts_at?: string;
        ends_at?: string;
        reason: string;
        idempotency_key: string;
        allow_repeat?: boolean;
      }) => {
        const response = await api.post<ApiResponse<any>>('/admin/program-accesses/grant', payload);
        return response.data;
      },
      activate: async (accessId: number, reason: string) => {
        const response = await api.post<ApiResponse<any>>(`/admin/program-accesses/${accessId}/activate`, { reason });
        return response.data;
      },
      suspend: async (accessId: number, reason: string) => {
        const response = await api.post<ApiResponse<any>>(`/admin/program-accesses/${accessId}/suspend`, { reason });
        return response.data;
      },
      restore: async (accessId: number, reason: string) => {
        const response = await api.post<ApiResponse<any>>(`/admin/program-accesses/${accessId}/restore`, { reason });
        return response.data;
      },
      revoke: async (accessId: number, reason: string) => {
        const response = await api.post<ApiResponse<any>>(`/admin/program-accesses/${accessId}/revoke`, { reason });
        return response.data;
      },
      extend: async (accessId: number, ends_at: string, reason: string) => {
        const response = await api.post<ApiResponse<any>>(`/admin/program-accesses/${accessId}/extend`, { ends_at, reason });
        return response.data;
      },
    },
    certificates: {
      templates: async (params?: { program_id?: number; search?: string; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/admin/certificates/templates', { params });
        return response.data;
      },
      createTemplate: async (payload: any) => {
        const response = await api.post<ApiResponse<any>>('/admin/certificates/templates', payload);
        return response.data;
      },
      updateTemplate: async (id: number, payload: any) => {
        const response = await api.put<ApiResponse<any>>(`/admin/certificates/templates/${id}`, payload);
        return response.data;
      },
      deleteTemplate: async (id: number) => {
        const response = await api.delete<ApiResponse<any>>(`/admin/certificates/templates/${id}`);
        return response.data;
      },
      list: async (params?: { approval_status?: string; program_id?: number; search?: string; page?: number; per_page?: number }) => {
        const response = await api.get<ApiResponse<any>>('/admin/certificates', { params });
        return response.data;
      },
      issueManual: async (payload: { program_access_id: number; certificate_template_id?: number; notes?: string }) => {
        const response = await api.post<ApiResponse<any>>('/admin/certificates/issue-manual', payload);
        return response.data;
      },
      approve: async (id: number) => {
        const response = await api.post<ApiResponse<any>>(`/admin/certificates/${id}/approve`);
        return response.data;
      },
      revoke: async (id: number, reason: string) => {
        const response = await api.post<ApiResponse<any>>(`/admin/certificates/${id}/revoke`, { reason });
        return response.data;
      },
      restore: async (id: number) => {
        const response = await api.post<ApiResponse<any>>(`/admin/certificates/${id}/restore`);
        return response.data;
      },
    },
  },

  // Certificates (Public Verification & Workspace Access)
  certificates: {
    verify: async (certificateNumber: string) => {
      const response = await api.get<ApiResponse<{
        certificate_number: string;
        is_valid: boolean;
        status: string;
        student_name: string;
        program_name: string;
        batch_name: string;
        issued_at: string;
        revoked_at: string | null;
        verification_url: string;
      }>>(`/certificates/verify/${certificateNumber}`);
      return response.data;
    },
    getForAccess: async (accessId: number) => {
      const response = await api.get<ApiResponse<{
        is_eligible: boolean;
        criteria: {
          cbt_score: number;
          cbt_passing_grade: number;
          cbt_passed: boolean;
          attendance_rate: number;
          attendance_min_required: number;
          attendance_passed: boolean;
          total_sessions: number;
          present_sessions: number;
        };
        certificate: any | null;
      }>>(`/workspace/certificates/${accessId}`);
      return response.data;
    },
    myCertificates: async () => {
      const response = await api.get<ApiResponse<any[]>>('/workspace/my-certificates');
      return response.data;
    },
  },

  // Gamification Points
  points: {
    me: async () => {
      const response = await api.get<ApiResponse<{
        balance: number;
        total_earned: number;
        total_spent: number;
        has_pin?: boolean;
        transactions: any;
      }>>('/points/me');
      return response.data;
    },
    setPin: async (pin: string) => {
      const response = await api.post<ApiResponse<{ has_pin: boolean }>>('/points/pin', { pin });
      return response.data;
    },
    leaderboard: async () => {
      const response = await api.get<ApiResponse<Array<{
        user_id: number;
        name: string;
        avatar_url?: string;
        total_earned: number;
        balance: number;
      }>>>('/points/leaderboard');
      return response.data;
    },
  },

  // Missions, EXP, Study Streak, Badges & Rank
  missions: {
    me: async () => {
      const response = await api.get<ApiResponse<{
        exp: number;
        current_rank: { id: number; key: string; title: string; min_exp: number; description: string };
        next_rank: { id: number; key: string; title: string; min_exp: number; description: string } | null;
        rank_progress_pct: number;
        ranks: Array<{ id: number; key: string; title: string; min_exp: number; description: string }>;
        streak: {
          current_streak: number;
          best_streak: number;
          last_study_date: string | null;
          total_study_days: number;
          checked_in_today: boolean;
        };
        badges: Array<{
          id: number;
          badge_key: string;
          title: string;
          description: string;
          category: 'cbt' | 'streak' | 'mentor' | 'special';
          icon: string;
          accent_color: string;
          rarity: 'common' | 'rare' | 'epic' | 'legendary';
          mission_id: number | null;
          mission_title: string | null;
          mission_can_claim: boolean;
          progress: number;
          target: number;
          unlocked: boolean;
          unlocked_at: string | null;
        }>;
        badges_unlocked_count: number;
        badges_total_count: number;
        active_mission: {
          id: number;
          title: string;
          description: string;
          category: 'daily' | 'weekly' | 'milestone' | 'special';
          exp_reward: number;
          point_reward: number;
          badge_id?: number | null;
          badge?: {
            id: number;
            badge_key: string;
            title: string;
            icon: string;
            accent_color: string;
            rarity: string;
          } | null;
          target: number;
          progress: number;
          is_completed: boolean;
          is_claimed: boolean;
          can_claim: boolean;
          cta_label: string;
          cta_href: string;
        } | null;
        missions: Array<{
          id: number;
          title: string;
          description: string;
          category: 'daily' | 'weekly' | 'milestone' | 'special';
          exp_reward: number;
          point_reward: number;
          badge_id?: number | null;
          badge?: {
            id: number;
            badge_key: string;
            title: string;
            icon: string;
            accent_color: string;
            rarity: string;
          } | null;
          target: number;
          progress: number;
          is_completed: boolean;
          is_claimed: boolean;
          can_claim: boolean;
          cta_label: string;
          cta_href: string;
        }>;
        claimed_count: number;
        claimable_count: number;
      }>>('/missions/me');
      return response.data;
    },
    checkInStreak: async () => {
      const response = await api.post<ApiResponse<{
        exp: number;
        current_rank: { id: number; key: string; title: string; min_exp: number; description: string };
        next_rank: { id: number; key: string; title: string; min_exp: number; description: string } | null;
        rank_progress_pct: number;
        ranks: Array<{ id: number; key: string; title: string; min_exp: number; description: string }>;
        streak: {
          current_streak: number;
          best_streak: number;
          last_study_date: string | null;
          total_study_days: number;
          checked_in_today: boolean;
        };
        badges: any[];
        badges_unlocked_count: number;
        badges_total_count: number;
        missions: any[];
        claimed_count: number;
        claimable_count: number;
        bonus_exp: number;
        leveled_up: boolean;
        previous_rank: { id: number; key: string; title: string; min_exp: number; description: string };
      }>>('/missions/streak/check-in');
      return response.data;
    },
    claim: async (missionId: number) => {
      const response = await api.post<ApiResponse<{
        exp: number;
        current_rank: { id: number; key: string; title: string; min_exp: number; description: string };
        next_rank: { id: number; key: string; title: string; min_exp: number; description: string } | null;
        rank_progress_pct: number;
        ranks: Array<{ id: number; key: string; title: string; min_exp: number; description: string }>;
        streak: {
          current_streak: number;
          best_streak: number;
          last_study_date: string | null;
          total_study_days: number;
          checked_in_today: boolean;
        };
        badges: any[];
        badges_unlocked_count: number;
        badges_total_count: number;
        active_mission: any;
        missions: any[];
        claimed_count: number;
        claimable_count: number;
        unlocked_badge?: { id: number; badge_key: string; title: string } | null;
        leveled_up: boolean;
        previous_rank: { id: number; key: string; title: string; min_exp: number; description: string };
      }>>(`/missions/${missionId}/claim`);
      return response.data;
    },
  },

  // Achievements (Stats, Student Leaderboard, Logs & Certificates)
  achievements: {
    summary: async () => {
      const response = await api.get<ApiResponse<{
        authenticated: boolean;
        stats: {
          exp: number;
          current_rank: { id: number; key: string; title: string; min_exp: number; description: string };
          next_rank: { id: number; key: string; title: string; min_exp: number; description: string } | null;
          rank_progress_pct: number;
          missions_completed: number;
          missions_total: number;
          badges_unlocked: number;
          badges_total: number;
          certificates_count: number;
          certificates_total: number;
          current_streak: number;
          best_streak: number;
          total_study_days: number;
          points_earned: number;
          points_balance: number;
          leaderboard_rank_global: number | null;
          leaderboard_rank_branch: number | null;
          total_students_global: number;
          total_students_branch: number;
          branch_name: string;
        } | null;
        platform_totals: {
          total_students: number;
          total_missions: number;
          total_badges: number;
          total_issued_certificates: number;
        };
        ranks: Array<{ id: number; key: string; title: string; min_exp: number; description: string }>;
        my_certificates: Array<{
          id: number;
          certificate_number: string;
          program_name: string;
          batch_name: string;
          student_name: string;
          approval_status: string;
          status: string;
          issued_at: string;
          revoked_at: string | null;
          notes?: string;
        }>;
        leaderboard: Array<{
          position: number;
          user_id: number;
          name: string;
          avatar_url: string | null;
          branch_id: number | null;
          branch_name: string;
          exp: number;
          points_earned: number;
          points_balance: number;
          rank_key: string;
          rank_title: string;
          missions_completed: number;
          badges_count: number;
          certificates_count: number;
          best_streak: number;
          current_streak: number;
        }>;
        logs: Array<{
          id: number;
          user_id: number;
          user_name: string;
          avatar_url: string | null;
          branch_id: number | null;
          branch_name: string;
          rank_title: string;
          rank_key: string;
          event_type: 'mission_completed' | 'rank_up' | 'badge_unlocked' | 'certificate_issued' | 'streak_milestone';
          title: string;
          description: string;
          exp_delta: number;
          point_delta: number;
          reference_type: string | null;
          reference_id: number | null;
          created_at: string;
        }>;
      }>>('/achievements/summary');
      return response.data;
    },
    leaderboard: async (params?: { scope?: 'global' | 'branch'; limit?: number }) => {
      const response = await api.get<ApiResponse<{
        scope: 'global' | 'branch';
        branch_id: number | null;
        leaderboard: Array<{
          position: number;
          user_id: number;
          name: string;
          avatar_url: string | null;
          branch_id: number | null;
          branch_name: string;
          exp: number;
          points_earned: number;
          points_balance: number;
          rank_key: string;
          rank_title: string;
          missions_completed: number;
          badges_count: number;
          certificates_count: number;
          best_streak: number;
          current_streak: number;
        }>;
        logs: Array<{
          id: number;
          user_id: number;
          user_name: string;
          avatar_url: string | null;
          branch_id: number | null;
          branch_name: string;
          rank_title: string;
          rank_key: string;
          event_type: 'mission_completed' | 'rank_up' | 'badge_unlocked' | 'certificate_issued' | 'streak_milestone';
          title: string;
          description: string;
          exp_delta: number;
          point_delta: number;
          reference_type: string | null;
          reference_id: number | null;
          created_at: string;
        }>;
      }>>('/achievements/leaderboard', { params });
      return response.data;
    },
  },

  // Store (Public & Student)
  store: {
    products: async (params?: { category?: string; search?: string; page?: number }) => {
      const response = await api.get<ApiResponse<any>>('/store/products', { params });
      return response.data;
    },
    productDetail: async (slug: string) => {
      const response = await api.get<ApiResponse<any>>(`/store/products/${slug}`);
      return response.data;
    },
    checkout: async (data: {
      items: Array<{ product_id: number; quantity: number }>;
      payment_method: 'points' | 'cash' | 'mixed' | 'manual' | 'duitku';
      payment_channel?: string;
      shipping_method?: string;
      shipping_name: string;
      shipping_phone: string;
      shipping_address: string;
      shipping_city?: string;
      shipping_postal_code?: string;
      promo_code?: string;
      shipping_voucher_code?: string;
      notes?: string;
    }) => {
      const response = await api.post<ApiResponse<any>>('/store/orders', data);
      return response.data;
    },
    orders: async (params?: { page?: number }) => {
      const response = await api.get<ApiResponse<any>>('/store/orders', { params });
      return response.data;
    },
    orderDetail: async (id: number | string) => {
      const response = await api.get<ApiResponse<any>>(`/store/orders/${id}`);
      return response.data;
    },
    cancelOrder: async (id: number | string, reason?: string) => {
      const response = await api.post<ApiResponse<any>>(`/store/orders/${id}/cancel`, { reason });
      return response.data;
    },
    confirmReceived: async (id: number | string) => {
      const response = await api.post<ApiResponse<any>>(`/store/orders/${id}/confirm-received`);
      return response.data;
    },
    requestRefund: async (id: number | string, reason?: string) => {
      const response = await api.post<ApiResponse<any>>(`/store/orders/${id}/refund`, { reason });
      return response.data;
    },
  },

  // Unified Checkout Config & Voucher Validation (Public + Private)
  checkout: {
    getConfig: async (scope: 'program' | 'store' | 'all' = 'all') => {
      const response = await api.get<ApiResponse<{
        payment_gateway: { manual_enabled: boolean; duitku_enabled: boolean; duitku_mode: string };
        payment_methods: Array<{
          code: string;
          name: string;
          group: 'manual' | 'duitku';
          provider: string;
          category: string;
          description: string;
          fee: number;
          enabled: boolean;
          sort_order: number;
        }>;
        public_promo_vouchers: Array<{
          id: number;
          code: string;
          title: string;
          description: string;
          type: 'promo' | 'shipping';
          visibility: 'public' | 'private';
          applies_to: 'all' | 'program' | 'store';
          discount_type: 'percent' | 'fixed';
          discount_value: number;
          max_discount?: number | null;
          min_purchase?: number;
        }>;
        public_shipping_vouchers: Array<{
          id: number;
          code: string;
          title: string;
          description: string;
          type: 'promo' | 'shipping';
          visibility: 'public' | 'private';
          applies_to: 'all' | 'program' | 'store';
          discount_type: 'percent' | 'fixed';
          discount_value: number;
          max_discount?: number | null;
          min_purchase?: number;
        }>;
        shipping_options: Array<{
          code: string;
          name: string;
          eta: string;
          cost: number;
        }>;
      }>>('/checkout/config', { params: { scope } });
      return response.data;
    },
    validateVoucher: async (payload: {
      code: string;
      type: 'promo' | 'shipping';
      scope: 'program' | 'store' | 'all';
      subtotal: number;
      shipping_cost?: number;
    }) => {
      const response = await api.post<ApiResponse<{
        code: string;
        title: string;
        description: string;
        type: 'promo' | 'shipping';
        visibility: 'public' | 'private';
        applies_to: 'all' | 'program' | 'store';
        discount_type: 'percent' | 'fixed';
        discount_value: number;
        discount_amount: number;
      }>>('/checkout/validate-voucher', payload);
      return response.data;
    },
  },

  // CBT Layer 1: Assessment Tools (Context Bank & Question Bank)
  assessment: {
    // Context Topics (separate taxonomy from Question Tags)
    getContextTopics: async () => {
      const response = await api.get<ApiResponse<any[]>>('/assessment/context-topics');
      return response.data;
    },
    createContextTopic: async (data: { name: string }) => {
      const response = await api.post<ApiResponse<any>>('/assessment/context-topics', data);
      return response.data;
    },
    updateContextTopic: async (id: number, data: { name: string }) => {
      const response = await api.put<ApiResponse<any>>(`/assessment/context-topics/${id}`, data);
      return response.data;
    },
    deleteContextTopic: async (id: number) => {
      const response = await api.delete<ApiResponse<null>>(`/assessment/context-topics/${id}`);
      return response.data;
    },

    // Question Tags (separate taxonomy from Context Topics)
    getQuestionTags: async () => {
      const response = await api.get<ApiResponse<any[]>>('/assessment/question-tags');
      return response.data;
    },
    createQuestionTag: async (data: { name: string }) => {
      const response = await api.post<ApiResponse<any>>('/assessment/question-tags', data);
      return response.data;
    },
    updateQuestionTag: async (id: number, data: { name: string }) => {
      const response = await api.put<ApiResponse<any>>(`/assessment/question-tags/${id}`, data);
      return response.data;
    },
    deleteQuestionTag: async (id: number) => {
      const response = await api.delete<ApiResponse<null>>(`/assessment/question-tags/${id}`);
      return response.data;
    },

    // Context Bank
    getContexts: async (params?: {
      search?: string;
      topic_id?: string | number;
      media_type?: string;
      relation?: 'all' | 'linked' | 'unlinked';
      page?: number;
      limit?: number;
      per_page?: number | string;
      all?: number;
    }) => {
      const response = await api.get<ApiResponse<any> & { stats?: any; meta?: any }>('/assessment/contexts', { params });
      return response.data;
    },
    getContext: async (id: number) => {
      const response = await api.get<ApiResponse<any>>(`/assessment/contexts/${id}`);
      return response.data;
    },
    createContext: async (data: {
      title: string;
      topic_id?: number | null;
      body_content: string;
      content_format?: string;
      media_url?: string | null;
      media_type?: string | null;
    }) => {
      const response = await api.post<ApiResponse<any>>('/assessment/contexts', data);
      return response.data;
    },
    updateContext: async (
      id: number,
      data: Partial<{
        title: string;
        topic_id: number | null;
        body_content: string;
        content_format: string;
        media_url: string | null;
        media_type: string | null;
      }>
    ) => {
      const response = await api.put<ApiResponse<any>>(`/assessment/contexts/${id}`, data);
      return response.data;
    },
    deleteContext: async (id: number) => {
      const response = await api.delete<ApiResponse<any>>(`/assessment/contexts/${id}`);
      return response.data;
    },

    // Question Bank (Layer 1 CBT)
    getQuestions: async (params?: {
      search?: string;
      bank_id?: number;
      context_id?: string | number;
      learning_topic_id?: string | number;
      tag_id?: string | number;
      difficulty?: string;
      type?: string;
      status?: string;
      page?: number;
      limit?: number;
      per_page?: number;
    }) => {
      const response = await api.get<PaginatedApiResponse<any[]> & { stats?: any }>('/assessment/questions', { params });
      return response.data;
    },
    getQuestionBanks: async (params?: { include_archived?: boolean }) => {
      const response = await api.get<ApiResponse<Array<{ id: number; name: string; level: string; subject: string; row_status: number }>>>('/assessment/question-banks', { params });
      return response.data;
    },
    createQuestionBank: async (data: { name: string; level: string; subject: string }) => {
      const response = await api.post<ApiResponse<{ id: number; name: string; level: string; subject: string; row_status: number }>>('/assessment/question-banks', data);
      return response.data;
    },
    updateQuestionBank: async (id: number, data: { name: string; level: string; subject: string }) => {
      const response = await api.put<ApiResponse<{ id: number; name: string; level: string; subject: string; row_status: number }>>(`/assessment/question-banks/${id}`, data);
      return response.data;
    },
    archiveQuestionBank: async (id: number) => {
      const response = await api.delete<ApiResponse<null>>(`/assessment/question-banks/${id}`);
      return response.data;
    },
    restoreQuestionBank: async (id: number) => {
      const response = await api.post<ApiResponse<{ id: number; name: string; level: string; subject: string; row_status: number }>>(`/assessment/question-banks/${id}/restore`);
      return response.data;
    },
    getQuestion: async (id: number) => {
      const response = await api.get<ApiResponse<any>>(`/assessment/questions/${id}`);
      return response.data;
    },
    createQuestion: async (data: any) => {
      const response = await api.post<ApiResponse<any>>('/assessment/questions', data);
      return response.data;
    },
    updateQuestion: async (id: number, data: any) => {
      const response = await api.put<ApiResponse<any>>(`/assessment/questions/${id}`, data);
      return response.data;
    },
    deleteQuestion: async (id: number) => {
      const response = await api.delete<ApiResponse<any>>(`/assessment/questions/${id}`);
      return response.data;
    },
    submitQuestionReview: async (id: number) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/questions/${id}/submit-review`);
      return response.data;
    },
    approveQuestion: async (id: number, data?: { points_rewarded?: number; review_notes?: string }) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/questions/${id}/approve`, data);
      return response.data;
    },
    rejectQuestion: async (id: number, data: { review_notes: string }) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/questions/${id}/reject`, data);
      return response.data;
    },
    bulkReviewQuestions: async (data: { question_ids: number[]; action: 'approve' | 'reject'; points_rewarded?: number; review_notes?: string }) => {
      const response = await api.post<ApiResponse<any>>('/assessment/questions/bulk-review', data);
      return response.data;
    },

    // Blueprint Builder (Layer 2 CBT)
    getBlueprints: async (params?: {
      search?: string;
      visual_mode?: string;
      scoring_mode?: string;
      page?: number;
      limit?: number;
      per_page?: number;
    }) => {
      const response = await api.get<ApiResponse<any>>('/assessment/blueprints', { params });
      return response.data;
    },
    getBlueprint: async (id: number) => {
      const response = await api.get<ApiResponse<any>>(`/assessment/blueprints/${id}`);
      return response.data;
    },
    createBlueprint: async (data: any) => {
      const response = await api.post<ApiResponse<any>>('/assessment/blueprints', data);
      return response.data;
    },
    updateBlueprint: async (id: number, data: any) => {
      const response = await api.put<ApiResponse<any>>(`/assessment/blueprints/${id}`, data);
      return response.data;
    },
    deleteBlueprint: async (id: number) => {
      const response = await api.delete<ApiResponse<any>>(`/assessment/blueprints/${id}`);
      return response.data;
    },
    // Layer 4 Live Proctoring & IRT Engine
    getLiveAttempts: async (params?: { package_id?: number; status?: string; search?: string; page?: number; limit?: number; per_page?: number }) => {
      const response = await api.get<ApiResponse<any>>('/assessment/proctor/live', { params });
      return response.data;
    },
    generateProctorToken: async (data: { package_id: number; session_id?: number; ttl_minutes?: number }) => {
      const response = await api.post<ApiResponse<any>>('/assessment/proctor/tokens/generate', data);
      return response.data;
    },
    getActiveProctorTokens: async () => {
      const response = await api.get<ApiResponse<any>>('/assessment/proctor/tokens/active');
      return response.data;
    },
    // Separate Assessment Tags (Component Tools > Assessment)
    getTags: async () => {
      const response = await api.get<ApiResponse<any[]>>('/assessment/tags');
      return response.data;
    },
    createTag: async (data: { name: string; color_token?: string }) => {
      const response = await api.post<ApiResponse<any>>('/assessment/tags', data);
      return response.data;
    },
    updateTag: async (id: number, data: { name?: string; color_token?: string }) => {
      const response = await api.put<ApiResponse<any>>(`/assessment/tags/${id}`, data);
      return response.data;
    },
    deleteTag: async (id: number) => {
      const response = await api.delete<ApiResponse<null>>(`/assessment/tags/${id}`);
      return response.data;
    },
    attemptProctorAction: async (attemptId: number, data: { action: string; reason?: string; minutes?: number }) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/proctor/attempts/${attemptId}/action`, data);
      return response.data;
    },
    getProctorIncidents: async (params?: { severity?: string; page?: number; limit?: number; per_page?: number }) => {
      const response = await api.get<ApiResponse<any>>('/assessment/proctor/incidents', { params });
      return response.data;
    },
    getItemAnalysis: async (packageId: number) => {
      const response = await api.get<ApiResponse<any>>(`/assessment/analysis/${packageId}`);
      return response.data;
    },
    calculateItemAnalysis: async (packageId: number, payload?: { engine?: 'irt' | 'ctt'; model?: '1pl' | '2pl' | '3pl' | 'proportional'; output_scale?: '0_100' | '100_1000' }) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/analysis/${packageId}/calculate`, payload ?? {});
      return response.data;
    },
    dropItemQuestion: async (packageId: number, data: { question_id: number; drop_policy?: 'exclude' | 'bonus_credit'; policy?: 'exclude' | 'bonus_credit'; reason?: string }) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/analysis/${packageId}/drop-question`, data);
      return response.data;
    },
    publishResults: async (packageId: number) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/analysis/${packageId}/publish`);
      return response.data;
    },
    getAssessmentResults: async (packageId: number, params?: { search?: string; page?: number; limit?: number; per_page?: number }) => {
      const response = await api.get<ApiResponse<any>>(`/assessment/results/${packageId}`, { params });
      return response.data;
    },

    // Component Tools: Forum (WA Group Link Queue)
    getForums: async (params?: { search?: string; status?: string; program_id?: number | string }) => {
      const response = await api.get<ApiResponse<any[]> & { meta?: { summary?: any } }>('/admin/component-forums', { params });
      return response.data;
    },
    createForum: async (data: { student_id: number; program_id: number; title: string; whatsapp_group_link?: string }) => {
      const response = await api.post<ApiResponse<any>>('/admin/component-forums', data);
      return response.data;
    },
    updateForum: async (id: number, data: { title?: string; whatsapp_group_link?: string; notify_student?: boolean }) => {
      const response = await api.put<ApiResponse<any>>(`/admin/component-forums/${id}`, data);
      return response.data;
    },
    deleteForum: async (id: number) => {
      const response = await api.delete<ApiResponse<null>>(`/admin/component-forums/${id}`);
      return response.data;
    },

    // Component Tools: Participant (Single/Double, Leader/Member, Invite Code)
    getParticipants: async (params?: { search?: string; enrollment_type?: string; group_role?: string; program_id?: number | string }) => {
      const response = await api.get<ApiResponse<any[]> & { meta?: { summary?: any } }>('/admin/component-participants', { params });
      return response.data;
    },
    createParticipant: async (data: Record<string, any>) => {
      const response = await api.post<ApiResponse<any>>('/admin/component-participants', data);
      return response.data;
    },
    updateParticipant: async (id: number, data: Record<string, any>) => {
      const response = await api.put<ApiResponse<any>>(`/admin/component-participants/${id}`, data);
      return response.data;
    },
    regenerateParticipantCode: async (id: number) => {
      const response = await api.post<ApiResponse<any>>(`/admin/component-participants/${id}/regenerate-code`);
      return response.data;
    },
    deleteParticipant: async (id: number) => {
      const response = await api.delete<ApiResponse<null>>(`/admin/component-participants/${id}`);
      return response.data;
    },

    // Schedule Fallback Transfer & Documentation Photo
    transferSessionMentor: async (sessionId: number, data: { mentor_id: number; reason?: string }) => {
      const response = await api.post<ApiResponse<any>>(`/learning/class-sessions/${sessionId}/transfer-mentor`, data);
      return response.data;
    },
    saveSessionDocPhoto: async (sessionId: number, data: { photo_url: string }) => {
      const response = await api.post<ApiResponse<any>>(`/learning/class-sessions/${sessionId}/documentation-photo`, data);
      return response.data;
    },

    // Layer 4 Assessment Sessions & Roster
    getSessions: async (params?: {
      search?: string;
      branch_id?: number;
      package_id?: number;
      status?: string;
      delivery_type?: string;
      page?: number;
      per_page?: number;
    }) => {
      const response = await api.get<ApiResponse<any>>('/assessment/sessions', { params });
      return response.data;
    },
    getSession: async (id: number) => {
      const response = await api.get<ApiResponse<any>>(`/assessment/sessions/${id}`);
      return response.data;
    },
    createSession: async (data: any) => {
      const response = await api.post<ApiResponse<any>>('/assessment/sessions', data);
      return response.data;
    },
    updateSession: async (id: number, data: any) => {
      const response = await api.put<ApiResponse<any>>(`/assessment/sessions/${id}`, data);
      return response.data;
    },
    deleteSession: async (id: number) => {
      const response = await api.delete<ApiResponse<any>>(`/assessment/sessions/${id}`);
      return response.data;
    },
    assignProctor: async (sessionId: number, data: { user_id: number; role?: string; assigned_notes?: string }) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/sessions/${sessionId}/proctors`, data);
      return response.data;
    },
    removeProctor: async (sessionId: number, assignmentId: number) => {
      const response = await api.delete<ApiResponse<any>>(`/assessment/sessions/${sessionId}/proctors/${assignmentId}`);
      return response.data;
    },
    bulkRosterAssign: async (sessionId: number, data?: { program_id?: number; batch_id?: number; user_ids?: number[] }) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/sessions/${sessionId}/roster/bulk-assign`, data ?? {});
      return response.data;
    },
    getSessionRoster: async (sessionId: number, params?: { attendance_status?: string; page?: number; per_page?: number }) => {
      const response = await api.get<ApiResponse<any>>(`/assessment/sessions/${sessionId}/roster`, { params });
      return response.data;
    },
    generateSessionToken: async (sessionId: number) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/sessions/${sessionId}/token/generate`);
      return response.data;
    },
    checkInSession: async (sessionId: number, data: { token: string }) => {
      const response = await api.post<ApiResponse<any>>(`/assessment/sessions/${sessionId}/check-in`, data);
      return response.data;
    },
  },

  // Installments & Drip Lock
  installments: {
    getTrackers: async (params?: { status?: string; program_id?: number; search?: string; page?: number; limit?: number; per_page?: number }) => {
      const response = await api.get<ApiResponse<any>>('/admin/enrollments/installments', { params });
      return response.data;
    },
    bypass: async (trackerId: number, data: { reason: string }) => {
      const response = await api.post<ApiResponse<any>>(`/admin/enrollments/installments/${trackerId}/bypass`, data);
      return response.data;
    },
    markPaid: async (trackerId: number, data?: { amount_paid?: number }) => {
      const response = await api.post<ApiResponse<any>>(`/admin/enrollments/installments/${trackerId}/mark-paid`, data);
      return response.data;
    },
    updateQuotas: async (accessId: number, quotas: Array<{ tracker_id: number; session_quota_unlock: number }>) => {
      const response = await api.patch<ApiResponse<any>>(`/admin/enrollments/${accessId}/installment-quotas`, { quotas });
      return response.data;
    },
  },

  // Booking Approvals (Mandatory Admin Gate)
  bookingApprovals: {
    list: async (params?: { status?: string; search?: string }) => {
      const response = await api.get<ApiResponse<any>>('/admin/booking-requests', { params });
      return response.data;
    },
    review: async (id: number, payload: {
      decision: 'approve' | 'reject';
      mentor_id?: number;
      student_fee?: number;
      mentor_fee?: number;
      admin_note?: string;
    }) => {
      const response = await api.post<ApiResponse<any>>(`/admin/booking-requests/${id}/review`, payload);
      return response.data;
    },
  },

  // Physical Rooms (Branch Classrooms)
  physicalRooms: {
    list: async (params?: { branch_id?: number | string; type?: string; is_active?: boolean; search?: string; page?: number; limit?: number; per_page?: number | string; all?: number }) => {
      const response = await api.get<ApiResponse<any> & { stats?: any; meta?: any }>('/admin/physical-rooms', { params });
      return response.data;
    },
    create: async (data: any) => {
      const response = await api.post<ApiResponse<any>>('/admin/physical-rooms', data);
      return response.data;
    },
    update: async (id: number, data: any) => {
      const response = await api.put<ApiResponse<any>>(`/admin/physical-rooms/${id}`, data);
      return response.data;
    },
    delete: async (id: number) => {
      const response = await api.delete<ApiResponse<any>>(`/admin/physical-rooms/${id}`);
      return response.data;
    },
  },

  // Wallet Holds (Hold Balance & Disputes)
  walletHolds: {
    list: async (params?: { status?: string; search?: string; page?: number; limit?: number; per_page?: number }) => {
      const response = await api.get<ApiResponse<any>>('/finance/holds', { params });
      return response.data;
    },
    create: async (data: { user_id: number; amount: number; reason: string; release_condition?: string }) => {
      const response = await api.post<ApiResponse<any>>('/finance/holds', data);
      return response.data;
    },
    release: async (id: number) => {
      const response = await api.post<ApiResponse<any>>(`/finance/holds/${id}/release`);
      return response.data;
    },
    forfeit: async (id: number) => {
      const response = await api.post<ApiResponse<any>>(`/finance/holds/${id}/forfeit`);
      return response.data;
    },
  },

  // Database Manager
  databaseManager: {
    getMetrics: async () => {
      const response = await api.get<ApiResponse<any>>('/admin/database/metrics');
      return response.data;
    },
    executeAction: async (action: string) => {
      const response = await api.post<ApiResponse<any>>('/admin/database/execute', { action });
      return response.data;
    },
  },

  // Public Parent-Facing User Progress Statistics (no auth, no private contact fields)
  publicUserStatistics: {
    get: async (id: number | string) => {
      const response = await api.get<ApiResponse<any>>(`/public/users/${id}/statistics`);
      return response.data;
    },
  },

  // Public Static Content Pages & Live Landing Layout (no auth)
  publicPages: {
    list: async () => {
      const response = await api.get<ApiResponse<any[]>>('/public/pages');
      return response.data;
    },
    getBySlug: async (slug: string) => {
      const response = await api.get<ApiResponse<any>>(`/public/pages/${encodeURIComponent(slug)}`);
      return response.data;
    },
  },
  publicLandingLayout: {
    get: async () => {
      const response = await api.get<ApiResponse<any>>('/public/landing-layout');
      return response.data;
    },
  },
};



export const apiService = apiClient;

export default api;

