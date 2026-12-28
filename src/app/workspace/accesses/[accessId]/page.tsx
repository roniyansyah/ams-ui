'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  UserRound,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import { ProgramLearningPathView } from '@/components/programs/ProgramLearningPathView';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ComponentContentRenderer,
  WorkspaceMediaButton,
} from '@/components/workspace/ComponentContentRenderer';
import { apiClient } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import type {
  CurriculumModule,
  WorkspaceComponent,
  WorkspaceSessionUpdate,
} from '@/types/workspace';

function formatFullDate(value?: string | null): string {
  return value
    ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeStyle: 'short' }).format(
        new Date(value)
      )
    : 'Belum dijadwalkan';
}

const componentRoutes: Record<string, (accessId: number) => string> = {
  assessment: (accessId) => `/exams?program_access_id=${accessId}`,
  meeting: () => '#next-session',
  certificate: () => '#certificate',
};

export default function WorkspaceDetailPage() {
  const params = useParams<{ accessId: string }>();
  const accessId = Number(params.accessId);
  const { currentAccess, loading, error, fetchAccess, restore } = useWorkspaceStore();
  const [curriculum, setCurriculum] = useState<CurriculumModule[]>([]);
  const [curriculumLoading, setCurriculumLoading] = useState(false);
  const [completingLesson, setCompletingLesson] = useState<number | null>(null);
  const [sessionUpdates, setSessionUpdates] = useState<WorkspaceSessionUpdate[]>([]);
  const [reservingMentor, setReservingMentor] = useState<number | null>(null);
  const [activeGenericComponent, setActiveGenericComponent] =
    useState<WorkspaceComponent | null>(null);

  useEffect(() => {
    if (Number.isInteger(accessId)) void fetchAccess(accessId);
  }, [accessId, fetchAccess]);

  useEffect(() => {
    if (!currentAccess?.components?.some((component) => component.code === 'material')) return;
    setCurriculumLoading(true);
    void apiClient.workspace
      .curriculum(currentAccess.id)
      .then((response) => setCurriculum(response.data ?? []))
      .catch(() => setCurriculum([]))
      .finally(() => setCurriculumLoading(false));
  }, [currentAccess]);

  useEffect(() => {
    if (!currentAccess) {
      setSessionUpdates([]);
      return;
    }
    void apiClient.workspace
      .sessionUpdates()
      .then((response) =>
        setSessionUpdates(
          (response.data ?? []).filter((update) => update.program_access_id === currentAccess.id)
        )
      )
      .catch(() => setSessionUpdates([]));
  }, [currentAccess?.id]);

  if (loading && !currentAccess) {
    return (
      <div className="mx-auto grid min-h-[60vh] max-w-6xl place-items-center px-4">
        <div className="size-10 animate-spin rounded-full border-4 border-zinc-200 border-t-primary" />
      </div>
    );
  }

  if (!currentAccess || error) {
    return (
      <div className="mx-auto grid min-h-[60vh] max-w-3xl place-items-center px-4 text-center">
        <div>
          <h1 className="text-2xl font-semibold">Enrollment tidak ditemukan</h1>
          <p className="mt-2 text-muted-foreground">
            {error || 'Akses ini tidak tersedia di Workspace Anda.'}
          </p>
          <Button asChild className="mt-5">
            <Link href="/workspace">Kembali ke Workspace</Link>
          </Button>
        </div>
      </div>
    );
  }

  const access = currentAccess;

  const handleRestore = async () => {
    try {
      await restore(access.id);
      await fetchAccess(access.id);
      alertActions.success(
        'Kartu dipulihkan',
        'Enrollment kembali tampil di Workspace utama.'
      );
    } catch {
      alertActions.error('Gagal memulihkan', 'Kartu tidak dapat dipulihkan.');
    }
  };

  const completeLesson = async (lessonId: number) => {
    setCompletingLesson(lessonId);
    try {
      await apiClient.workspace.completeLesson(
        access.id,
        lessonId,
        `lesson-${access.id}-${lessonId}`
      );
      await fetchAccess(access.id);
      alertActions.success('Progress tersimpan', 'Lesson ditandai selesai untuk enrollment ini.');
    } catch {
      alertActions.error(
        'Progress gagal disimpan',
        'Coba kembali setelah memastikan akses masih aktif.'
      );
    } finally {
      setCompletingLesson(null);
    }
  };

  const reserveMentor = async (assignmentId: number) => {
    if (!access.next_session) return;
    setReservingMentor(assignmentId);
    try {
      await apiClient.workspace.reserveMentor(
        access.id,
        access.next_session.id,
        assignmentId,
        `mentor:${access.id}:${access.next_session.id}:${assignmentId}`
      );
      await fetchAccess(access.id);
      alertActions.success('Mentor dipilih', 'Slot mentor untuk sesi ini berhasil diamankan.');
    } catch {
      alertActions.error(
        'Mentor tidak dapat dipilih',
        'Slot mungkin sudah penuh atau enrollment tidak lagi aktif.'
      );
    } finally {
      setReservingMentor(null);
    }
  };

  const acknowledgeUpdate = async (updateId: number) => {
    try {
      const response = await apiClient.workspace.acknowledgeSessionUpdate(updateId);
      setSessionUpdates((items) =>
        items.map((item) => (item.id === updateId ? (response.data ?? item) : item))
      );
    } catch {
      alertActions.error('Pembaruan belum ditandai', 'Coba lagi beberapa saat lagi.');
    }
  };

  const hasUnreadUpdates = sessionUpdates.some((update) => !update.acknowledged_at);

  return (
    <ProtectedRoute>
      <main className="mx-auto w-full max-w-6xl px-4 pb-36 pt-8 sm:px-6 lg:px-8 lg:pb-24 lg:pt-10">
        <Button asChild variant="ghost" className="mb-5 -ml-3">
          <Link href="/workspace">
            <ArrowLeft className="mr-2 size-4" />
            My Programs
          </Link>
        </Button>

        {/* Unified Program Header */}
        <section
          id="ringkasan-program"
          className="scroll-mt-24 grid gap-8 border-b border-border pb-8 lg:grid-cols-[1fr_320px]"
        >
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge>{access.status}</Badge>
              {access.batch && <Badge variant="outline">{access.batch.code}</Badge>}
              {access.program.category_type && (
                <Badge variant="outline">{access.program.category_type}</Badge>
              )}
              {access.program.tags.map((tag) => (
                <Badge key={tag.code} variant="secondary">
                  {tag.name}
                </Badge>
              ))}
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
              {access.program.name}
            </h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">
              {access.program.description ||
                access.program.short_description ||
                'Detail Program untuk enrollment ini.'}
            </p>
          </div>

          <Card className="self-start border-border bg-card shadow-none">
            <CardContent className="grid gap-4 p-5">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Enrollment
                </span>
                <p className="mt-1 text-sm font-medium text-foreground">
                  #{access.id} · {access.source_type}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Progress Belajar
                </span>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${access.progress.percent}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-primary">
                    {access.progress.percent}%
                  </span>
                </div>
              </div>
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Periode Akses
                </span>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {formatFullDate(access.starts_at)}
                  <br />
                  hingga {formatFullDate(access.ends_at)}
                </p>
              </div>
              {access.archived_at && (
                <Button variant="outline" size="sm" onClick={() => void handleRestore()}>
                  <RotateCcw className="mr-2 size-3.5" />
                  Pulihkan kartu
                </Button>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Session Reschedule Alerts */}
        {hasUnreadUpdates && (
          <section className="my-6 grid gap-3" aria-live="polite" aria-label="Pembaruan jadwal">
            {sessionUpdates
              .filter((update) => !update.acknowledged_at)
              .map((update) => (
                <div
                  key={update.id}
                  className="flex flex-col gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
                >
                  <Bell className="size-5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">Jadwal sesi diperbarui</p>
                    <p className="mt-0.5 text-xs sm:text-sm">
                      {update.payload.title} kini dijadwalkan{' '}
                      {formatFullDate(update.payload.starts_at)}.
                    </p>
                    {update.payload.reason && (
                      <p className="mt-0.5 text-xs opacity-80">{update.payload.reason}</p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void acknowledgeUpdate(update.id)}
                  >
                    Saya mengerti
                  </Button>
                </div>
              ))}
          </section>
        )}

        {/* Unified Learning Path & Collapsible Components (matching pre-checkout detail) */}
        <section className="mt-8">
          <ProgramLearningPathView
            components={access.components ?? []}
            mode="workspace"
            accessStatus={access.status}
            hasNextSession={Boolean(access.next_session)}
            hasCertificate={Boolean(access.certificate)}
            subheading="Ruang Belajar Program"
            heading="Learning Path & Komponen"
            emptyMessage="Belum ada komponen yang dapat diakses untuk status enrollment ini."
            defaultExpandAll={false}
            extraSections={[
              {
                id: 'ringkasan-program',
                label: 'Ringkasan Program',
                description: `Enrollment #${access.id} · ${access.progress.percent}% selesai`,
              },
            ]}
            renderComponentActions={(component, lockState) => {
              if (lockState.locked) return null;

              if (component.handler_template !== 'NATIVE') {
                return (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-lg text-xs"
                    onClick={() => setActiveGenericComponent(component)}
                  >
                    Buka isi
                  </Button>
                );
              }

              if (component.code === 'assessment') {
                return (
                  <Button asChild size="sm" className="h-8 rounded-lg text-xs font-medium">
                    <Link href={componentRoutes.assessment(access.id)}>
                      Buka CBT
                      <ExternalLink className="ml-1.5 size-3" />
                    </Link>
                  </Button>
                );
              }

              if (component.code === 'meeting' && access.next_session?.meeting_url) {
                return (
                  <Button asChild size="sm" className="h-8 rounded-lg text-xs font-medium">
                    <a
                      href={access.next_session.meeting_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Masuk sesi
                      <ExternalLink className="ml-1.5 size-3" />
                    </a>
                  </Button>
                );
              }

              if (component.code === 'certificate' && access.certificate) {
                return (
                  <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-xs">
                    <Link href={componentRoutes.certificate(access.id)}>
                      Lihat Sertifikat
                      <ExternalLink className="ml-1.5 size-3" />
                    </Link>
                  </Button>
                );
              }

              return null;
            }}
            renderComponentExpandedBody={(component, lockState) => {
              if (lockState.locked) return null;

              // Inline Next Session & Mentor Selection under Meeting component
              if (component.code === 'meeting' && access.next_session) {
                return (
                  <div
                    id="next-session"
                    className="scroll-mt-28 space-y-4 rounded-xl border border-primary/20 bg-primary/5 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <CalendarDays className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                          Sesi Berikutnya
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-foreground">
                          {access.next_session.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatFullDate(access.next_session.starts_at)} ·{' '}
                          {access.next_session.mode}
                        </p>
                      </div>
                    </div>

                    {access.next_session.mentor_assignment_mode !== 'ADMIN' &&
                      Boolean(access.next_session.mentor_assignments?.length) && (
                        <div className="border-t border-primary/15 pt-3">
                          <p className="mb-2 text-xs font-semibold text-foreground">
                            Pilih mentor sesi
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {access.next_session.mentor_assignments?.map((assignment) => {
                              const full =
                                assignment.capacity !== null &&
                                assignment.capacity !== undefined &&
                                assignment.reserved_count >= assignment.capacity;
                              return (
                                <button
                                  key={assignment.id}
                                  type="button"
                                  disabled={full || reservingMentor !== null}
                                  onClick={() => void reserveMentor(assignment.id)}
                                  className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3 text-left text-xs transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                                    <UserRound className="size-4" />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium text-foreground">
                                      {assignment.mentor.name}
                                    </span>
                                    <span className="block truncate text-[11px] text-muted-foreground">
                                      {assignment.mentor.specialization || assignment.role}
                                      {assignment.capacity
                                        ? ` · ${assignment.capacity - assignment.reserved_count} slot`
                                        : ' · tanpa batas'}
                                    </span>
                                  </span>
                                  <span className="shrink-0 font-semibold text-primary">
                                    {reservingMentor === assignment.id
                                      ? 'Memilih…'
                                      : full
                                        ? 'Penuh'
                                        : 'Pilih'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </div>
                );
              }

              // Inline Certificate Card under Certificate component
              if (component.code === 'certificate' && access.certificate) {
                return (
                  <div
                    id="certificate"
                    className="scroll-mt-28 flex items-center gap-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4"
                  >
                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white">
                      <Award className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                        Sertifikat kelulusan Terbit
                      </p>
                      <p className="mt-0.5 break-all font-mono text-xs text-foreground">
                        {access.certificate.certificate_number}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Terbit {formatFullDate(access.certificate.issued_at)}
                      </p>
                    </div>
                  </div>
                );
              }

              // Inline Curriculum Modules & Lessons under Material component
              if (component.code === 'material') {
                return (
                  <div id="material" className="scroll-mt-28 space-y-3">
                    {curriculumLoading ? (
                      <div className="h-24 animate-pulse rounded-xl bg-muted" />
                    ) : curriculum.length > 0 ? (
                      curriculum.map((module) => (
                        <Card
                          key={module.id}
                          className="overflow-hidden rounded-xl border-border bg-card shadow-none"
                        >
                          <CardHeader className="pb-2.5 pt-4">
                            <CardTitle className="text-sm font-semibold sm:text-base">
                              {module.title}
                            </CardTitle>
                            {module.description && (
                              <p className="text-xs text-muted-foreground">{module.description}</p>
                            )}
                          </CardHeader>
                          <CardContent className="grid gap-2.5 pb-4">
                            {module.lessons.map((lesson) => (
                              <article
                                key={lesson.id}
                                className="grid gap-2.5 rounded-xl bg-muted/45 px-3.5 py-3 text-xs sm:text-sm"
                              >
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <BookOpen className="size-4 shrink-0 text-primary" />
                                  <span className="min-w-0 flex-1 font-medium text-foreground">
                                    {lesson.title}
                                  </span>
                                  <Badge variant="outline" className="text-[10px]">
                                    {lesson.content_kind}
                                  </Badge>
                                  {access.status === 'ACTIVE' && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      className="h-8 rounded-lg text-xs"
                                      disabled={completingLesson === lesson.id}
                                      onClick={() => void completeLesson(lesson.id)}
                                    >
                                      {completingLesson === lesson.id ? (
                                        'Menyimpan...'
                                      ) : (
                                        <>
                                          <CheckCircle2 className="mr-1.5 size-3.5" />
                                          Tandai selesai
                                        </>
                                      )}
                                    </Button>
                                  )}
                                </div>

                                {(lesson.content_kind === 'INFORMATION' ||
                                  lesson.content_kind === 'EMBEDDED_PAGE') &&
                                  lesson.content_body && (
                                    <div className="whitespace-pre-wrap border-t border-border/70 pt-2.5 text-xs leading-6 text-muted-foreground sm:text-sm">
                                      {lesson.content_body}
                                    </div>
                                  )}

                                {(lesson.content_kind === 'EXTERNAL_LINK' ||
                                  lesson.content_kind === 'VIDEO') &&
                                  lesson.external_url && (
                                    <Button
                                      asChild
                                      variant="outline"
                                      size="sm"
                                      className="h-8 justify-self-start rounded-lg text-xs"
                                    >
                                      <a
                                        href={lesson.external_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        Buka materi
                                        <ExternalLink className="ml-1.5 size-3.5" />
                                      </a>
                                    </Button>
                                  )}

                                {lesson.media_asset && (
                                  <WorkspaceMediaButton
                                    asset={lesson.media_asset}
                                    label={
                                      lesson.content_kind === 'VIDEO'
                                        ? 'Buka video'
                                        : 'Unduh file'
                                    }
                                  />
                                )}
                              </article>
                            ))}
                          </CardContent>
                        </Card>
                      ))
                    ) : (
                      <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                        Materi terbit belum tersedia.
                      </p>
                    )}
                  </div>
                );
              }

              return null;
            }}
          />
        </section>

        {/* Active Generic Component Viewer */}
        {activeGenericComponent && (
          <ComponentContentRenderer
            accessId={access.id}
            component={activeGenericComponent}
            onClose={() => setActiveGenericComponent(null)}
          />
        )}
      </main>
    </ProtectedRoute>
  );
}
