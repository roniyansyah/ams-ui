'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  Compass,
  Inbox,
} from 'lucide-react';
import {
  BrowseMentorSlotsPanel,
  MentorBookingInboxPanel,
  ScheduleQuotaAndRequestPanel,
  StudentBookingRequestsPanel,
} from '@/components/workspace/BookingRequestUI';
import {
  CrossedToolsIcon,
  TeachingAvailableTimeDialog,
} from '@/components/workspace/TeachingAvailableTimeDialog';
import { apiClient } from '@/lib/api';

interface PageSectionItem {
  id: string;
  label: string;
  description: string;
  icon: typeof CalendarDays;
  badge?: number;
}

interface ScheduleWorkspaceShellProps {
  role: 'student' | 'mentor';
  calendarNode: React.ReactNode;
  onRefreshCalendar?: () => void;
}

/**
 * Renders all Schedule sections stacked vertically on a single scrollable page,
 * paired with the app-standard bottom-left floating page-navigation dock
 * (consistent with /programs, /orders, /wallet, /workspace, and Program Detail).
 */
export function ScheduleWorkspaceShell({
  role,
  calendarNode,
  onRefreshCalendar,
}: ScheduleWorkspaceShellProps) {
  const [activeSectionId, setActiveSectionId] = useState('schedule-calendar');
  const [availableDialogOpen, setAvailableDialogOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncVersion, setSyncVersion] = useState(0);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const sections = useMemo<PageSectionItem[]>(() => {
    if (role === 'mentor') {
      return [
        {
          id: 'schedule-calendar',
          label: 'Kalender Mengajar',
          description: 'Ringkasan aktivitas & tabel jadwal',
          icon: CalendarDays,
        },
        {
          id: 'schedule-mentor-inbox',
          label: 'Pengajuan Masuk',
          description: 'Konfirmasi booking & honor final',
          icon: Inbox,
          badge: pendingCount,
        },
      ];
    }
    return [
      {
        id: 'schedule-calendar',
        label: 'Kalender Jadwal',
        description: 'Agenda belajar lintas program',
        icon: CalendarDays,
      },
      {
        id: 'schedule-request',
        label: 'Kuota & Ajukan Jadwal',
        description: 'Usulan hari, jam & biaya (Skenario A)',
        icon: CalendarPlus,
      },
      {
        id: 'schedule-slots',
        label: 'Cari Slot Mentor',
        description: 'Pilih slot & ajukan biaya (Skenario B)',
        icon: Compass,
      },
      {
        id: 'schedule-history',
        label: 'Pengajuan & Escrow',
        description: 'Status approval & saldo ditahan',
        icon: Inbox,
        badge: pendingCount,
      },
    ];
  }, [role, pendingCount]);

  // Load initial pending badge count
  useEffect(() => {
    let active = true;
    const loadBadge = async () => {
      try {
        if (role === 'mentor') {
          const res = await apiClient.mentor.bookingRequests();
          const list = Array.isArray(res.data) ? res.data : [];
          if (active) {
            setPendingCount(
              list.filter((r: any) => r.status === 'PENDING_MENTOR_CONFIRMATION').length
            );
          }
        } else {
          const res = await apiClient.workspace.bookingRequests();
          const list = Array.isArray(res.data) ? res.data : [];
          if (active) {
            setPendingCount(
              list.filter((r: any) =>
                ['PENDING_ADMIN_REVIEW', 'PENDING_MENTOR_CONFIRMATION'].includes(r.status)
              ).length
            );
          }
        }
      } catch {
        // Silent badge refresh failure
      }
    };
    void loadBadge();
    return () => {
      active = false;
    };
  }, [role]);

  // Scroll-spy to highlight current section in the floating rail
  useEffect(() => {
    const handleScroll = () => {
      const probeY = 200;
      let current = sections[0]?.id ?? 'schedule-calendar';
      for (const sec of sections) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY) {
          current = sec.id;
        }
      }
      setActiveSectionId(current);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [sections]);

  const jumpToSection = useCallback((id: string) => {
    setActiveSectionId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleStudentRequestCreated = useCallback(() => {
    setSyncVersion((v) => v + 1);
    setPendingCount((c) => c + 1);
    const el = document.getElementById('schedule-history');
    if (el) {
      setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  }, []);

  return (
    <div className="space-y-10 pb-24">
      {/* Section 1: Calendar (Student or Mentor) */}
      <section id="schedule-calendar" className="scroll-mt-40">
        {calendarNode}
      </section>

      {role === 'student' ? (
        <>
          {/* Section 2: Quota & Scenario A */}
          <section
            id="schedule-request"
            className="scroll-mt-40 border-t border-border/70 pt-8"
          >
            <ScheduleQuotaAndRequestPanel
              refreshTrigger={syncVersion}
              onRequestCreated={handleStudentRequestCreated}
            />
          </section>

          {/* Section 3: Browse Mentor Slots (Scenario B) */}
          <section
            id="schedule-slots"
            className="scroll-mt-40 border-t border-border/70 pt-8"
          >
            <BrowseMentorSlotsPanel onRequestCreated={handleStudentRequestCreated} />
          </section>

          {/* Section 4: Request History & Escrow */}
          <section
            id="schedule-history"
            className="scroll-mt-40 border-t border-border/70 pt-8"
          >
            <StudentBookingRequestsPanel
              refreshTrigger={syncVersion}
              onCountChange={setPendingCount}
            />
          </section>
        </>
      ) : (
        <>
          {/* Section 2 (Mentor): Admin-approved Booking Inbox */}
          <section
            id="schedule-mentor-inbox"
            className="scroll-mt-40 border-t border-border/70 pt-8"
          >
            <MentorBookingInboxPanel
              onCountChange={setPendingCount}
              onBookingChanged={() => {
                onRefreshCalendar?.();
              }}
            />
          </section>

          <TeachingAvailableTimeDialog
            open={availableDialogOpen}
            onOpenChange={setAvailableDialogOpen}
          />
        </>
      )}

      {/* Bottom-Left Separate Floating Rail Buttons (exact match with /programs & /store) */}
      <nav
        ref={dockRef}
        aria-label="Navigasi bagian halaman Schedule"
        className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 z-40 md:bottom-6 md:left-6"
      >
        <div className="flex flex-col items-start gap-2">
          {sections.map((sec) => {
            const isActive = activeSectionId === sec.id;
            const Icon = sec.icon;
            const tone =
              sec.id === 'schedule-calendar'
                ? {
                    active: 'border-chart-2 bg-chart-2 text-primary-foreground',
                    idleIcon: 'text-chart-2',
                    shortLabel: 'Kalender',
                  }
                : sec.id === 'schedule-request'
                  ? {
                      active: 'border-primary bg-primary text-primary-foreground',
                      idleIcon: 'text-primary',
                      shortLabel: 'Kuota',
                    }
                  : sec.id === 'schedule-slots'
                    ? {
                        active: 'border-chart-3 bg-chart-3 text-primary-foreground',
                        idleIcon: 'text-chart-3',
                        shortLabel: 'Slot',
                      }
                    : {
                        active: 'border-chart-4 bg-chart-4 text-primary-foreground',
                        idleIcon: 'text-chart-4',
                        shortLabel: role === 'mentor' ? 'Inbox' : 'Escrow',
                      };

            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpToSection(sec.id)}
                aria-current={isActive ? 'location' : undefined}
                aria-label={sec.label}
                title={sec.label}
                className={`group relative flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-xs font-medium shadow-md backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive
                    ? tone.active
                    : 'border-border bg-card/95 text-foreground hover:bg-card'
                }`}
              >
                <Icon
                  className={`size-4 shrink-0 ${isActive ? 'text-primary-foreground' : tone.idleIcon}`}
                />
                <span className="ml-0 max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 md:group-hover:ml-2 md:group-hover:max-w-[110px] md:group-hover:opacity-100">
                  {tone.shortLabel}
                </span>
                {Boolean(sec.badge && sec.badge > 0) && (
                  <span
                    className="absolute -right-1 -top-1 inline-flex size-[18px] items-center justify-center rounded-full border-2 border-card bg-foreground text-[10px] font-bold text-background tabular-nums"
                    aria-label={`${sec.badge} menunggu`}
                  >
                    {sec.badge}
                  </span>
                )}
              </button>
            );
          })}

          {role === 'mentor' && (
            <button
              type="button"
              onClick={() => setAvailableDialogOpen(true)}
              aria-label="Atur Teaching Available Time"
              title="Teaching Available Time"
              className={`group relative flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-xs font-medium shadow-md backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                availableDialogOpen
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card/95 text-foreground hover:bg-card'
              }`}
            >
              <CrossedToolsIcon
                className={`size-4 shrink-0 ${availableDialogOpen ? 'text-primary-foreground' : 'text-primary'}`}
              />
              <span className="ml-0 max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 md:group-hover:ml-2 md:group-hover:max-w-[120px] md:group-hover:opacity-100">
                Waktu Mengajar
              </span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
