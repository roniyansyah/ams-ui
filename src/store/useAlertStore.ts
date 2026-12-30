import { create } from 'zustand';

export type AppAlertType = 'success' | 'error' | 'info';

export interface AppAlert {
  id: number;
  type: AppAlertType;
  title: string;
  message: string;
  durationMs?: number;
}

interface ShowAlertInput {
  type: AppAlertType;
  title: string;
  message: string;
}

interface AlertState {
  alert: AppAlert | null;
  showAlert: (input: ShowAlertInput) => void;
  showSuccess: (titleOrMessage: string, message?: string) => void;
  showInfo: (titleOrMessage: string, message?: string) => void;
  showError: (titleOrMessage: string, message?: string) => void;
  dismissAlert: () => void;
}

const AUTO_DISMISS_DURATION_MS = 5_000;

let nextAlertId = 1;
let autoDismissTimer: ReturnType<typeof setTimeout> | null = null;

function clearAutoDismissTimer(): void {
  if (autoDismissTimer) {
    clearTimeout(autoDismissTimer);
    autoDismissTimer = null;
  }
}

export const useAlertStore = create<AlertState>((set, get) => ({
  alert: null,

  showAlert: ({ type, title, message }) => {
    clearAutoDismissTimer();

    const id = nextAlertId++;
    const durationMs = type === 'error' ? undefined : AUTO_DISMISS_DURATION_MS;
    set({ alert: { id, type, title, message, durationMs } });

    if (durationMs) {
      autoDismissTimer = setTimeout(() => {
        if (get().alert?.id === id) {
          set({ alert: null });
        }
        autoDismissTimer = null;
      }, durationMs);
    }
  },

  showSuccess: (titleOrMessage, message) => {
    const title = message !== undefined ? titleOrMessage : 'Berhasil';
    const msg = message !== undefined ? message : titleOrMessage;
    get().showAlert({ type: 'success', title, message: msg });
  },

  showInfo: (titleOrMessage, message) => {
    const title = message !== undefined ? titleOrMessage : 'Informasi';
    const msg = message !== undefined ? message : titleOrMessage;
    get().showAlert({ type: 'info', title, message: msg });
  },

  showError: (titleOrMessage, message) => {
    const title = message !== undefined ? titleOrMessage : 'Terjadi Kesalahan';
    const msg = message !== undefined ? message : titleOrMessage;
    get().showAlert({ type: 'error', title, message: msg });
  },

  dismissAlert: () => {
    clearAutoDismissTimer();
    set({ alert: null });
  },
}));

export const alertActions = {
  success: (titleOrMessage: string, message?: string) =>
    useAlertStore.getState().showSuccess(titleOrMessage, message),
  info: (titleOrMessage: string, message?: string) =>
    useAlertStore.getState().showInfo(titleOrMessage, message),
  error: (titleOrMessage: string, message?: string) =>
    useAlertStore.getState().showError(titleOrMessage, message),
  dismiss: () => useAlertStore.getState().dismissAlert(),
};
