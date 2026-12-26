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
      <div className="py-20 flex flex-col items-center justify-center text-zinc-400 gap-3">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm">Memuat jadwal pengajar A-Teams…</p>
      </div>
    );
  }

  return (
    <ScheduleWorkspaceShell
      role="mentor"
      onRefreshCalendar={() => void fetchData()}
      calendarNode={
        <div className="space-y-6">
          {/* Non-Financial Mentor Teaching Summary (consolidated from /dashboard) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 border-b border-border/70 pb-5">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Calendar className="size-3.5 text-primary" />
                <span>Jadwal Hari Ini</span>
              </div>
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {stats.todayCount}{' '}
                <span className="text-sm font-medium text-muted-foreground">Sesi</span>
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Calendar className="size-3.5 text-amber-500" />
                <span>Jadwal Mendatang</span>
              </div>
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {stats.upcomingCount}{' '}
                <span className="text-sm font-medium text-muted-foreground">Sesi</span>
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <CheckCircle2 className="size-3.5 text-emerald-500" />
                <span>Sesi Terselesaikan</span>
              </div>
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {stats.completedCount}{' '}
                <span className="text-sm font-medium text-muted-foreground">Sesi</span>
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Clock className="size-3.5 text-sky-500" />
                <span>Total Jam Mengajar</span>
              </div>
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {stats.teachingHoursLabel}{' '}
                <span className="text-sm font-medium text-muted-foreground">Jam</span>
              </p>
            </div>
          </div>

          {/* Mentor Teaching Calendar */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold tracking-tight">Kalender Jadwal Mengajar</h2>
              <span className="text-xs font-medium text-muted-foreground">
                A-Teams Teaching Schedule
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
