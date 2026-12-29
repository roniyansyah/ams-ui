'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Calendar, FileQuestion, Home, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { type ContentFormat, SafeHtmlRenderer } from '@/lib/safe-html';
import { cn } from '@/lib/utils';

type PublicPageData = {
  id: number;
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  content_format?: ContentFormat;
  template: 'default' | 'centered' | 'full-width';
  meta_title?: string;
  meta_description?: string;
  author_name?: string;
  updated_at?: string;
  created_at?: string;
};

function formatDateId(iso?: string) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function DynamicContentPage() {
  const params = useParams();
  const slug = String(params?.slug || '').trim().toLowerCase();

  const [page, setPage] = useState<PublicPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  useEffect(() => {
    if (!slug) {
      setNotFoundError(true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotFoundError(false);

    apiClient.publicPages
      .getBySlug(slug)
      .then((res) => {
        if (cancelled) return;
        const data = res?.data;
        if (!data || !data.slug) {
          setNotFoundError(true);
        } else {
          setPage(data);
          if (typeof document !== 'undefined') {
            document.title = data.meta_title || data.title;
            const metaDesc = document.querySelector('meta[name="description"]');
            if (metaDesc && (data.meta_description || data.excerpt)) {
              metaDesc.setAttribute('content', data.meta_description || data.excerpt || '');
            }
          }
        }
      })
      .catch(() => {
        if (!cancelled) setNotFoundError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-24">
        <Spinner className="mb-3 size-7 text-chart-3" />
        <p className="text-sm text-muted-foreground">Memuat halaman...</p>
      </div>
    );
  }

  if (notFoundError || !page) {
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
        <div className="mb-5 flex size-16 items-center justify-center rounded-2xl border border-border bg-muted text-muted-foreground">
          <FileQuestion className="size-8" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          Halaman dengan alamat <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">/{slug}</code> tidak
          tersedia atau masih berstatus draft.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Button asChild className="bg-chart-3 text-white hover:bg-chart-3/90 dark:text-slate-950">
            <Link href="/">
              <Home className="mr-2 size-4" />
              Kembali ke Beranda
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/programs">Lihat Program</Link>
          </Button>
        </div>
      </div>
    );
  }

  const containerClass =
    page.template === 'full-width'
      ? 'max-w-6xl'
      : page.template === 'default'
        ? 'max-w-4xl'
        : 'max-w-3xl';

  return (
    <div className="min-h-[70vh] bg-background px-4 pb-16 pt-24 sm:px-6 md:pt-28">
      <div className={cn('mx-auto', containerClass)}>
        <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Beranda
          </Link>
          <span>/</span>
          <span className="truncate font-mono text-foreground/80">/{page.slug}</span>
        </div>

        <Card className="overflow-hidden border-chart-3/30 bg-card shadow-sm">
          <div className="border-b border-chart-3/25 bg-chart-3/10 px-6 py-6 sm:px-8 sm:py-8">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl md:text-4xl">
              {page.title}
            </h1>
            {page.excerpt && (
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {page.excerpt}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <User className="size-3.5 text-chart-3" />
                {page.author_name || 'Tim Arkanin'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 text-chart-3" />
                Diperbarui {formatDateId(page.updated_at)}
              </span>
            </div>
          </div>

          <article className="px-6 py-7 sm:px-8 sm:py-9">
            <SafeHtmlRenderer html={page.content} format={page.content_format || 'auto'} />
          </article>
        </Card>
      </div>
    </div>
  );
}
