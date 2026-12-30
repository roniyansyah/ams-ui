'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Clock3,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  PlayCircle,
  Search,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { WorkspaceMediaButton } from '@/components/workspace/ComponentContentRenderer';
import { getErrorMessage } from '@/lib/get-error-message';
import { apiClient } from '@/lib/api';
import type { CurriculumLesson, CurriculumModule, WorkspaceAccess } from '@/types/workspace';

interface ProgramCurriculumGroup {
  access: WorkspaceAccess;
  modules: CurriculumModule[];
}

type MaterialKindFilter = 'ALL' | 'VIDEO' | 'INFORMATION' | 'EXTERNAL_LINK';

const KIND_FILTERS: Array<{
  id: MaterialKindFilter;
  label: string;
  activeClass: string;
  idleClass: string;
}> = [
  {
    id: 'ALL',
    label: 'Semua',
    activeClass: 'bg-chart-3 text-primary-foreground',
    idleClass: 'bg-chart-3/10 text-chart-3 hover:bg-chart-3/20',
  },
  {
    id: 'VIDEO',
    label: 'Video',
    activeClass: 'bg-chart-2 text-primary-foreground',
    idleClass: 'bg-chart-2/10 text-chart-2 hover:bg-chart-2/20',
  },
  {
    id: 'INFORMATION',
    label: 'Bacaan',
    activeClass: 'bg-primary text-primary-foreground',
    idleClass: 'bg-primary/10 text-primary hover:bg-primary/20',
  },
  {
    id: 'EXTERNAL_LINK',
    label: 'Tautan',
    activeClass: 'bg-chart-5 text-primary-foreground',
    idleClass: 'bg-chart-5/10 text-chart-5 hover:bg-chart-5/20',
  },
];

function getLessonIconBox(kind: string) {
  switch (kind) {
    case 'VIDEO':
      return {
        wrap: 'bg-chart-2/12 text-chart-2',
        icon: <PlayCircle className="size-4 shrink-0" />,
      };
    case 'EXTERNAL_LINK':
      return {
        wrap: 'bg-chart-5/12 text-chart-5',
        icon: <ExternalLink className="size-4 shrink-0" />,
      };
    case 'INFORMATION':
    case 'EMBEDDED_PAGE':
      return {
        wrap: 'bg-chart-3/12 text-chart-3',
        icon: <FileText className="size-4 shrink-0" />,
      };
    default:
      return {
        wrap: 'bg-primary/12 text-primary',
        icon: <BookOpen className="size-4 shrink-0" />,
      };
  }
}

function getLessonKindLabel(kind: string): string {
  switch (kind) {
    case 'VIDEO':
      return 'Video';
    case 'EXTERNAL_LINK':
      return 'Tautan';
    case 'INFORMATION':
    case 'EMBEDDED_PAGE':
      return 'Bacaan';
    default:
      return 'Materi';
  }
}

function matchKind(lesson: CurriculumLesson, filter: MaterialKindFilter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'INFORMATION') {
    return lesson.content_kind === 'INFORMATION' || lesson.content_kind === 'EMBEDDED_PAGE';
  }
  return lesson.content_kind === filter;
}

export function WorkspaceMaterialsView({
  accesses,
  accessesLoading,
}: {
  accesses: WorkspaceAccess[];
  accessesLoading: boolean;
}) {
  const [groups, setGroups] = useState<ProgramCurriculumGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<MaterialKindFilter>('ALL');

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      if (accessesLoading) return;
      if (!accesses.length) {
        if (active) {
          setGroups([]);
          setError(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const results = await Promise.allSettled(
          accesses.map(async (access) => {
            const res = await apiClient.workspace.curriculum(access.id);
            return {
              access,
              modules: Array.isArray(res.data) ? res.data : [],
            };
          })
        );

        if (!active) return;
        const loaded: ProgramCurriculumGroup[] = [];
        let rejectedCount = 0;
        for (const r of results) {
          if (r.status === 'fulfilled' && r.value.modules.length > 0) {
            loaded.push(r.value);
          } else if (r.status === 'rejected') {
            rejectedCount += 1;
          }
        }
        setGroups(loaded);
        if (loaded.length === 0 && rejectedCount === results.length) {
          setError('Gagal memuat materi belajar dari program Anda.');
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadAll();
    return () => {
      active = false;
    };
  }, [accesses, accessesLoading]);

  const query = search.trim().toLocaleLowerCase('id-ID');

  const filteredGroups = useMemo(() => {
    return groups
      .map((group) => {
        const modules = group.modules
          .map((mod) => {
            const lessons = (mod.lessons || []).filter((lesson) => {
              if (!matchKind(lesson, kindFilter)) return false;
              if (!query) return true;
              return [
                group.access.program.name,
                mod.title,
                mod.description || '',
                lesson.title,
                lesson.content_body || '',
              ].some((text) => text.toLocaleLowerCase('id-ID').includes(query));
            });
            return { ...mod, lessons };
          })
          .filter((mod) => mod.lessons.length > 0);
        return { ...group, modules };
      })
      .filter((group) => group.modules.length > 0);
  }, [groups, kindFilter, query]);

  const totalLessons = useMemo(
    () =>
      filteredGroups.reduce(
        (sum, g) => sum + g.modules.reduce((mSum, m) => mSum + m.lessons.length, 0),
        0
      ),
    [filteredGroups]
  );

  const hasFilter = Boolean(search.trim()) || kindFilter !== 'ALL';

  if (accessesLoading || loading) {
    return (
      <div className="space-y-4">
        <div className="h-14 animate-pulse rounded-2xl border border-border bg-muted" />
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-48 animate-pulse rounded-2xl border border-border bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dynamic colored toolbar with search + vibrant per-kind segmented filter */}
      <div className="flex flex-col gap-3 border-b border-chart-3/25 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-chart-3" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul materi, modul, atau program…"
            className="h-10 rounded-xl border-chart-3/30 bg-card pl-9 text-sm focus-visible:ring-chart-3"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Filter jenis materi"
            className="inline-flex items-center gap-1 rounded-xl border border-chart-3/25 bg-card p-1"
          >
            {KIND_FILTERS.map((f) => {
              const isActive = kindFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setKindFilter(f.id)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive ? f.activeClass : f.idleClass
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            <strong className="font-semibold text-chart-3">{totalLessons}</strong> materi
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {filteredGroups.length === 0 ? (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <div className="max-w-md space-y-2">
            <FolderOpen className="mx-auto size-10 text-muted-foreground" />
            <h2 className="text-lg font-semibold text-foreground">
              {groups.length === 0 ? 'Belum ada materi belajar' : 'Materi tidak ditemukan'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {groups.length === 0
                ? 'Materi terbit dari setiap program yang Anda ikuti akan dikumpulkan otomatis di tab Materials ini.'
                : 'Coba ubah kata kunci pencarian atau filter jenis materi.'}
            </p>
            <div className="pt-2">
              {groups.length === 0 ? (
                <Button asChild size="sm">
                  <Link href="/programs">Jelajahi Program</Link>
                </Button>
              ) : hasFilter ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setKindFilter('ALL');
                  }}
                >
                  Reset filter
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredGroups.map(({ access, modules }) => (
            <section key={access.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-chart-3/30 pb-3">
                <div className="min-w-0">
                  <h2 className="flex items-center gap-2 truncate text-lg font-semibold text-foreground sm:text-xl">
                    <span className="size-2.5 shrink-0 rounded-sm bg-chart-3" aria-hidden="true" />
                    <span className="truncate">{access.program.name}</span>
                  </h2>
                  <p className="mt-0.5 pl-4.5 text-xs text-muted-foreground tabular-nums">
                    {access.batch?.code ? `${access.batch.code} · ` : ''}
                    {modules.length} modul ·{' '}
                    <span className="font-medium text-chart-3">
                      {modules.reduce((acc, m) => acc + m.lessons.length, 0)} materi
                    </span>{' '}
                    tersedia
                  </p>
                </div>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 rounded-lg border-chart-3/35 bg-chart-3/10 text-xs text-chart-3 hover:border-chart-3 hover:bg-chart-3 hover:text-primary-foreground"
                >
                  <Link href={`/workspace/accesses/${access.id}#material`}>
                    Buka Ruang Kelas
                    <ExternalLink className="ml-1.5 size-3.5" />
                  </Link>
                </Button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {modules.map((mod) => (
                  <Card
                    key={mod.id}
                    className="overflow-hidden border-border bg-card shadow-none transition-colors hover:border-chart-3/40"
                  >
                    <CardHeader className="border-b border-chart-3/20 bg-muted/35 pb-3">
                      <CardTitle className="text-base font-semibold leading-snug text-foreground">
                        {mod.title}
                      </CardTitle>
                      {mod.description && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {mod.description}
                        </p>
                      )}
                    </CardHeader>
                    <CardContent className="p-0">
                      <ul className="divide-y divide-border/70">
                        {mod.lessons.map((lesson) => {
                          const iconBox = getLessonIconBox(lesson.content_kind);
                          return (
                            <li
                              key={lesson.id}
                              className="flex flex-col gap-2 px-4 py-3 text-xs transition-colors hover:bg-muted/40 sm:px-5 sm:text-sm"
                            >
                              <div className="flex items-start gap-2.5">
                                <span
                                  className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${iconBox.wrap}`}
                                >
                                  {iconBox.icon}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium leading-snug text-foreground">
                                    {lesson.title}
                                  </p>
                                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                                    <span>{getLessonKindLabel(lesson.content_kind)}</span>
                                    {lesson.duration_minutes ? (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="inline-flex items-center gap-1">
                                          <Clock3 className="size-3" />
                                          {lesson.duration_minutes} menit
                                        </span>
                                      </>
                                    ) : null}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pl-10">
                                {(lesson.content_kind === 'EXTERNAL_LINK' ||
                                  lesson.content_kind === 'VIDEO') &&
                                  lesson.external_url && (
                                    <Button
                                      asChild
                                      variant="outline"
                                      size="sm"
                                      className="h-8 rounded-lg border-border bg-card text-xs hover:border-chart-3 hover:bg-chart-3 hover:text-primary-foreground"
                                    >
                                      <a
                                        href={lesson.external_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        Buka {lesson.content_kind === 'VIDEO' ? 'Video' : 'Tautan'}
                                        <ExternalLink className="ml-1.5 size-3" />
                                      </a>
                                    </Button>
                                  )}
                                {lesson.media_asset && (
                                  <WorkspaceMediaButton
                                    asset={lesson.media_asset}
                                    label={
                                      lesson.content_kind === 'VIDEO' ? 'Putar Video' : 'Unduh File'
                                    }
                                  />
                                )}
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="sm"
                                  className="ml-auto h-8 px-2.5 text-xs font-medium text-chart-3 hover:bg-chart-3/10 hover:text-chart-3"
                                >
                                  <Link href={`/workspace/accesses/${access.id}#material`}>
                                    Detail
                                  </Link>
                                </Button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
