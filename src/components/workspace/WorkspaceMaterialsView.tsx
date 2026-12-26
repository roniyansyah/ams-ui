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
import { apiClient } from '@/lib/api';
import type { CurriculumLesson, CurriculumModule, WorkspaceAccess } from '@/types/workspace';

interface ProgramCurriculumGroup {
  access: WorkspaceAccess;
  modules: CurriculumModule[];
}

type MaterialKindFilter = 'ALL' | 'VIDEO' | 'INFORMATION' | 'EXTERNAL_LINK';

const KIND_FILTERS: Array<{ id: MaterialKindFilter; label: string }> = [
  { id: 'ALL', label: 'Semua' },
  { id: 'VIDEO', label: 'Video' },
  { id: 'INFORMATION', label: 'Bacaan' },
  { id: 'EXTERNAL_LINK', label: 'Tautan' },
];

function getLessonIcon(kind: string) {
  switch (kind) {
    case 'VIDEO':
      return <PlayCircle className="size-4 shrink-0 text-sky-600 dark:text-sky-400" />;
    case 'EXTERNAL_LINK':
      return <ExternalLink className="size-4 shrink-0 text-violet-600 dark:text-violet-400" />;
    case 'INFORMATION':
    case 'EMBEDDED_PAGE':
      return <FileText className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />;
    default:
      return <BookOpen className="size-4 shrink-0 text-primary" />;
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
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<MaterialKindFilter>('ALL');

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      if (accessesLoading) return;
      if (!accesses.length) {
        if (active) {
          setGroups([]);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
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
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value.modules.length > 0) {
          loaded.push(r.value);
        }
      }
      setGroups(loaded);
      setLoading(false);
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

  if (accessesLoading || loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm">Memuat daftar materi belajar dari program Anda…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Info note that materials aggregate from enrolled programs */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul materi, modul, atau nama program…"
            className="h-10 pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {KIND_FILTERS.map((f) => (
            <Button
              key={f.id}
              type="button"
              size="sm"
              variant={kindFilter === f.id ? 'default' : 'outline'}
              onClick={() => setKindFilter(f.id)}
              className="h-9 rounded-lg text-xs"
            >
              {f.label}
            </Button>
          ))}
          <span className="ml-1 text-xs text-muted-foreground tabular-nums">
            {totalLessons} materi
          </span>
        </div>
      </div>

      {filteredGroups.length === 0 ? (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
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
            {groups.length === 0 && (
              <Button asChild size="sm" className="mt-3">
                <Link href="/programs">Jelajahi Program</Link>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredGroups.map(({ access, modules }) => (
            <section key={access.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-semibold text-foreground sm:text-xl">
                      {access.program.name}
                    </h2>
                    {access.batch?.code && (
                      <Badge variant="outline" className="text-[11px]">
                        {access.batch.code}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {modules.length} modul ·{' '}
                    {modules.reduce((acc, m) => acc + m.lessons.length, 0)} materi tersedia
                  </p>
                </div>
                <Button asChild variant="outline" size="sm" className="h-9 rounded-lg text-xs">
                  <Link href={`/workspace/accesses/${access.id}#material`}>
                    Buka Ruang Kelas
                    <ExternalLink className="ml-1.5 size-3.5" />
                  </Link>
                </Button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {modules.map((mod) => (
                  <Card key={mod.id} className="border-border bg-card shadow-none">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base font-semibold leading-snug">
                        {mod.title}
                      </CardTitle>
                      {mod.description && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {mod.description}
                        </p>
                      )}
                    </CardHeader>
                    <CardContent className="grid gap-2.5">
                      {mod.lessons.map((lesson) => (
                        <div
                          key={lesson.id}
                          className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-muted/30 p-3 text-xs sm:text-sm"
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex min-w-0 items-start gap-2.5">
                              <span className="mt-0.5">{getLessonIcon(lesson.content_kind)}</span>
                              <div className="min-w-0">
                                <p className="font-medium leading-snug text-foreground">
                                  {lesson.title}
                                </p>
                                {lesson.duration_minutes ? (
                                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                    <Clock3 className="size-3" />
                                    {lesson.duration_minutes} menit
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <Badge variant="secondary" className="shrink-0 text-[10px]">
                              {lesson.content_kind}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {(lesson.content_kind === 'EXTERNAL_LINK' ||
                              lesson.content_kind === 'VIDEO') &&
                              lesson.external_url && (
                                <Button
                                  asChild
                                  variant="outline"
                                  size="sm"
                                  className="h-8 rounded-lg text-xs"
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
                                label={lesson.content_kind === 'VIDEO' ? 'Putar Video' : 'Unduh File'}
                              />
                            )}
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className="ml-auto h-8 px-2.5 text-xs text-primary"
                            >
                              <Link href={`/workspace/accesses/${access.id}#material`}>
                                Detail
                              </Link>
                            </Button>
                          </div>
                        </div>
                      ))}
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
