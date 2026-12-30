'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Info, KeyRound, Mail, Send } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/loaders';
import { buildAuthHref, getSafeRedirectPath } from '@/lib/safe-redirect';
import { alertActions } from '@/store/useAlertStore';

const forgotSchema = z.object({
  email: z.string().min(1, 'Email wajib diisi').email('Format email tidak valid'),
});

type ForgotPasswordFormData = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const [redirectPath, setRedirectPath] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    setRedirectPath(getSafeRedirectPath(params.get('redirect')));
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotSchema),
  });

  const loginHref = buildAuthHref('/auth/login', redirectPath);

  const onSubmit = async (data: ForgotPasswordFormData) => {
    setSubmitting(true);
    try {
      // Frontend UI preview: actual email dispatch endpoint will be wired during Laravel 11 migration.
      await new Promise((resolve) => setTimeout(resolve, 450));
      setSubmittedEmail(data.email.trim());
      alertActions.info(
        'Permintaan tercatat (UI)',
        'Form reset password sudah siap. Pengiriman email otomatis akan aktif setelah integrasi endpoint backend Laravel 11.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      variant="forgot"
      backHref={loginHref}
      backLabel="Ke Halaman Login"
      badgeText="Reset Password"
      title={submittedEmail ? 'Periksa Status Permintaan' : 'Lupa Password?'}
      description={
        submittedEmail
          ? 'Permintaan reset password Anda telah disiapkan untuk alamat email berikut.'
          : 'Masukkan email yang terdaftar pada akun Arkanin untuk mengatur ulang kata sandi Anda.'
      }
      icon={
        submittedEmail ? (
          <CheckCircle2 className="size-5 text-chart-3" />
        ) : (
          <KeyRound className="size-5" />
        )
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Ingat password Anda?{' '}
          <Link
            href={loginHref}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Kembali masuk
          </Link>
        </p>
      }
    >
      {submittedEmail ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-chart-3/30 bg-chart-3/12 p-4 text-center">
            <Mail className="mx-auto mb-2 size-7 text-chart-3" />
            <p className="text-xs font-semibold uppercase tracking-wide text-chart-3">
              Email Tujuan
            </p>
            <p className="mt-1 break-all text-sm font-bold text-foreground">
              {submittedEmail}
            </p>
          </div>

          <Alert variant="info">
            <Info className="size-4" />
            <AlertTitle>Tahap Integrasi Backend</AlertTitle>
            <AlertDescription>
              Tampilan form reset password ini sudah siap digunakan. Pengiriman tautan reset email sungguhan akan dihubungkan saat migrasi backend ke Laravel 11.
            </AlertDescription>
          </Alert>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1 rounded-xl border-primary/30 bg-primary/8 font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
              onClick={() => {
                setSubmittedEmail(null);
                reset();
              }}
            >
              Ganti Email
            </Button>
            <Button
              asChild
              className="min-h-11 flex-1 rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
            >
              <Link href={loginHref}>
                <ArrowLeft className="mr-2 size-4" />
                Kembali ke Login
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <Alert variant="info">
            <Info className="size-4" />
            <AlertTitle>Info Reset Password</AlertTitle>
            <AlertDescription>
              Masukkan alamat email aktif akun Anda. Form ini disiapkan untuk integrasi pengiriman tautan reset pada backend Laravel 11.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="forgot-email" className="text-sm font-semibold text-foreground">
              Email Terdaftar
            </Label>
            <Input
              id="forgot-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoFocus
              placeholder="nama@email.com"
              className="min-h-11 rounded-xl border-border bg-background text-sm text-foreground shadow-sm placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-primary/30"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs font-medium text-destructive">{errors.email.message}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
          >
            {submitting ? (
              <>
                <Spinner size="sm" variant="white" className="mr-2" />
                Memproses…
              </>
            ) : (
              <>
                <Send className="mr-2 size-4" />
                Kirim Permintaan Reset
              </>
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
