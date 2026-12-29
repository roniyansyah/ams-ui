import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ExamMeta, Question } from '@/types/cbt';

interface ExamState {
  attemptId: number | null;
  questions: Question[];
  meta: ExamMeta | null;
  currentQuestionIndex: number;
  timeLeft: number; // in seconds
  elapsedSeconds: number;

  setAttemptId: (attemptId: number | null) => void;
  setQuestions: (questions: Question[]) => void;
  setMeta: (meta: ExamMeta | null) => void;
  setCurrentQuestionIndex: (index: number) => void;
  setAnswer: (questionAnswerId: number, answer: any) => void;
  toggleFlag: (questionAnswerId: number) => void;
  setTimeLeft: (time: number) => void;
  decrementTime: () => void;
  incrementElapsed: () => void;
  reset: () => void;
}

export const useExamStore = create<ExamState>()(
  persist(
    (set) => ({
      attemptId: null,
      questions: [],
      meta: null,
      currentQuestionIndex: 0,
      timeLeft: 0,
      elapsedSeconds: 0,

      setAttemptId: (attemptId) => set({ attemptId }),

      setQuestions: (questions) => set({ questions }),

      setMeta: (meta) => set({ meta }),

      setCurrentQuestionIndex: (index) => set({ currentQuestionIndex: index }),

      setAnswer: (id, answer) =>
        set((state) => ({
          questions: state.questions.map((q) =>
            q.id === id ? { ...q, user_answer: answer } : q
          ),
        })),

      toggleFlag: (id) =>
        set((state) => ({
          questions: state.questions.map((q) =>
            q.id === id ? { ...q, flagged: !q.flagged } : q
          ),
        })),

      setTimeLeft: (time) => set({ timeLeft: Math.max(0, time) }),

      decrementTime: () => set((state) => ({ timeLeft: Math.max(0, state.timeLeft - 1) })),

      incrementElapsed: () => set((state) => ({ elapsedSeconds: state.elapsedSeconds + 1 })),

      reset: () =>
        set({
          attemptId: null,
          questions: [],
          meta: null,
          currentQuestionIndex: 0,
          timeLeft: 0,
          elapsedSeconds: 0,
        }),
    }),
    {
      name: 'exam-storage',
    }
  )
);
