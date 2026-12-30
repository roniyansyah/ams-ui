'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { ScheduleCalendarView } from '@/components/workspace/ScheduleCalendarView';
import { ScheduleWorkspaceShell } from '@/components/workspace/ScheduleWorkspaceShell';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';

function isSameLocalDate(iso: string | undefined, ref: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

function getSessionDurationMinutes(session: any): number {
  if (typeof session?.duration_minutes === 'number' && session.duration_minutes > 0) {
    return session.duration_minutes;
  }
  const start = session?.start_time ? new Date(session.start_time).getTime() : NaN;
  const end = session?.end_time ? new Date(session.end_time).getTime() : NaN;
  if (!Number.isNaN(start) && !Number.isNaN(end) && end > start) {
    return Math.round((end - start) / 60000);
  }
  return 0;
}

export function MentorWorkspaceView() {
  const [schedules, setSchedules] = useState<any[]>([]);
  const [sessionLogs, setSessionLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [schedRes, logRes] = await Promise.allSettled([
        apiClient.mentor.schedules(),
        apiClient.mentor.sessionLogs(),
      ]);

      if (schedRes.status === 'fulfilled' && schedRes.value.data) {
        setSchedules(schedRes.value.data);
      }
      if (logRes.status === 'fulfilled') {
        const logs = logRes.value.data?.data || logRes.value.data;
        if (Array.isArray(logs)) {
          setSessionLogs(logs);
        }
      }
    } catch (err) {
      alertActions.error('Gagal memuat workspace mentor', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, []);

  const stats = useMemo(() => {
    const today = new Date();
    const todayCount = schedules.filter(
      (s) => !s.is_cancelled && isSameLocalDate(s.start_time || s.date, today)
    ).length;
    const upcomingCount = schedules.filter((s) => !s.is_logged && !s.is_cancelled).length;
    const completedCount = sessionLogs.length;

    const loggedMinutes = sessionLogs.reduce(
      (sum, log) => sum + (Number(log?.duration_minutes) || 0),
      0
    );
    const fallbackMinutes =
      loggedMinutes > 0
        ? loggedMinutes
        : schedules
            .filter((s) => s.is_logged || s.is_completed)
            .reduce((sum, s) => sum + getSessionDurationMinutes(s), 0);

    const teachingHours = fallbackMinutes / 60;

    return {
      todayCount,
      upcomingCount,
      completedCount,
      teachingHoursLabel: teachingHours.toFixed(1).replace('.', ','),
    };
  }, [schedules, sessionLogs]);

  if (loading && schedules.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm">Memuat jadwal pengajar…</p>
      </div>
    );
  }

  return (
    <ScheduleWorkspaceShell
      role="mentor"
      onRefreshCalendar={() => void fetchData()}
      calendarNode={
        <div className="space-y-6">
          {/* Non-Financial Mentor Teaching Summary */}
          <div className="grid grid-cols-2 gap-3 border-b border-chart-2/25 pb-5 lg:grid-cols-4">
            <div className="rounded-xl border border-primary/20 bg-card p-3.5 transition-colors hover:border-primary/40">
              <div className="flex items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                  <Calendar className="size-4" />
                </span>
                <span className="text-xs font-medium text-muted-foreground">Jadwal Hari Ini</span>
              </div>
              <p className="mt-2.5 text-2xl font-semibold tabular-nums text-foreground">
                {stats.todayCount}{' '}
                <span className="text-sm font-normal text-primary">sesi</span>
              </p>
            </div>

            <div className="rounded-xl border border-chart-4/20 bg-card p-3.5 transition-colors hover:border-chart-4/40">
              <div className="flex items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-chart-4/12 text-chart-4">
                  <Calendar className="size-4" />
                </span>
                <span className="text-xs font-medium text-muted-foreground">Jadwal Mendatang</span>
              </div>
              <p className="mt-2.5 text-2xl font-semibold tabular-nums text-foreground">
                {stats.upcomingCount}{' '}
                <span className="text-sm font-normal text-chart-4">sesi</span>
              </p>
            </div>

            <div className="rounded-xl border border-chart-3/20 bg-card p-3.5 transition-colors hover:border-chart-3/40">
              <div className="flex items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-chart-3/12 text-chart-3">
                  <CheckCircle2 className="size-4" />
                </span>
                <span className="text-xs font-medium text-muted-foreground">Sesi Terselesaikan</span>
              </div>
              <p className="mt-2.5 text-2xl font-semibold tabular-nums text-foreground">
                {stats.completedCount}{' '}
                <span className="text-sm font-normal text-chart-3">sesi</span>
              </p>
            </div>

            <div className="rounded-xl border border-chart-2/20 bg-card p-3.5 transition-colors hover:border-chart-2/40">
              <div className="flex items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-chart-2/12 text-chart-2">
                  <Clock className="size-4" />
                </span>
                <span className="text-xs font-medium text-muted-foreground">Total Jam Mengajar</span>
              </div>
              <p className="mt-2.5 text-2xl font-semibold tabular-nums text-foreground">
                {stats.teachingHoursLabel}{' '}
                <span className="text-sm font-normal text-chart-2">jam</span>
              </p>
            </div>
          </div>

          {/* Mentor Teaching Calendar */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                <span className="size-2.5 shrink-0 rounded-sm bg-chart-2" aria-hidden="true" />
                Kalender Jadwal Mengajar
              </h2>
              <span className="text-xs font-medium text-chart-2">
                Jadwal mengajar mentor
              </span>
            </div>

            <ScheduleCalendarView
              mode="mentor"
              externalSessions={schedules}
              externalLoading={loading}
              onRefreshExternal={fetchData}
            />
          </div>
        </div>
      }
    />
  );
}
