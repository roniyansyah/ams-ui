'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  Compass,
  Inbox,
  ListTree,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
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
  const [dockOpen, setDockOpen] = useState(false);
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

  // Close floating dock on outside click or Escape key
  useEffect(() => {
    if (!dockOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setDockOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDockOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dockOpen]);

  // Scroll-spy to highlight current section in the floating navigation panel
  useEffect(() => {
    const handleScroll = () => {
      const probeY = 180;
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
    setDockOpen(false);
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

  const activeIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSectionId)
  );

  return (
    <div className="space-y-12 pb-24">
      {/* Section 1: Calendar (Student or Mentor) */}
      <section id="schedule-calendar" className="scroll-mt-24">
        {calendarNode}
      </section>

      {role === 'student' ? (
        <>
          {/* Section 2: Quota & Scenario A */}
          <section
            id="schedule-request"
            className="scroll-mt-24 border-t border-border/70 pt-10"
          >
            <ScheduleQuotaAndRequestPanel
              refreshTrigger={syncVersion}
              onRequestCreated={handleStudentRequestCreated}
            />
          </section>

          {/* Section 3: Browse Mentor Slots (Scenario B) */}
          <section
            id="schedule-slots"
            className="scroll-mt-24 border-t border-border/70 pt-10"
          >
            <BrowseMentorSlotsPanel onRequestCreated={handleStudentRequestCreated} />
          </section>

          {/* Section 4: Request History & Escrow */}
          <section
            id="schedule-history"
            className="scroll-mt-24 border-t border-border/70 pt-10"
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
            className="scroll-mt-24 border-t border-border/70 pt-10"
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

      {/* Mobile backdrop only when floating panel is open */}
      <AnimatePresence>
        {dockOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] md:hidden"
            aria-hidden="true"
            onClick={() => setDockOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Bottom-Left Floating Page Navigation Dock (matches Program Detail, /programs, /orders, /wallet, /workspace) */}
      <div
        ref={dockRef}
        aria-label="Navigasi bagian halaman Schedule"
        className="fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6"
      >
        <AnimatePresence>
          {dockOpen && (
            <motion.div
              key="schedule-page-nav-panel"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-full left-0 mb-3 flex max-h-[68vh] w-[calc(100vw-24px)] max-w-[320px] flex-col overflow-hidden rounded-2xl border border-border bg-card/98 shadow-2xl backdrop-blur-md"
            >
              {/* Panel Header */}
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ListTree className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold leading-tight text-foreground">
                      Navigasi Halaman
                    </h3>
                    <p className="truncate text-[11px] leading-tight text-muted-foreground tabular-nums">
                      {role === 'mentor' ? 'Schedule Mentor' : 'Schedule Student'} · {sections.length}{' '}
                      bagian
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  aria-label="Tutup panel navigasi"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Panel Body — In-Page Anchor Links */}
              <div className="space-y-1.5 overflow-y-auto p-3">
                {sections.map((sec, idx) => {
                  const isActive = activeSectionId === sec.id;
                  const Icon = sec.icon;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => jumpToSection(sec.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-primary/35 bg-primary/5'
                          : 'border-border/60 bg-background/50 hover:bg-muted/60'
                      }`}
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold tabular-nums ${
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              isActive ? 'font-semibold text-foreground' : 'font-medium text-foreground/90'
                            }`}
                          >
                            {idx + 1}. {sec.label}
                          </p>
                          {Boolean(sec.badge && sec.badge > 0) && (
                            <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-zinc-950 tabular-nums">
                              {sec.badge}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {sec.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mentor quick shortcut for Teaching Available Time */}
              {role === 'mentor' && (
                <div className="border-t border-border bg-muted/20 p-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDockOpen(false);
                      setAvailableDialogOpen(true);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <CrossedToolsIcon className="size-3.5 text-primary" />
                    Atur Teaching Available Time
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom-Left Trigger Button */}
        <div className="flex flex-col items-stretch gap-1 rounded-2xl border border-border/90 bg-card/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-expanded={dockOpen}
            aria-label="Buka navigasi halaman Schedule"
            title="Navigasi Halaman Schedule"
            className={`relative flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              dockOpen
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground hover:bg-muted'
            }`}
          >
            {dockOpen ? (
              <X className="size-4 shrink-0" />
            ) : (
              <ListTree className="size-4 shrink-0" />
            )}
            <span className="text-[11px] font-semibold tabular-nums">
              {dockOpen ? 'Tutup' : `${activeIndex + 1}/${sections.length}`}
            </span>
            {!dockOpen && pendingCount > 0 && (
              <span className="absolute -right-1 -top-1 inline-flex size-4 items-center justify-center rounded-full bg-amber-500 text-[9px] font-bold text-zinc-950 tabular-nums shadow-sm">
                {pendingCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
