'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Check, UserPlus, X } from 'lucide-react';
import { AuthDivider, AuthShell } from '@/components/auth/AuthShell';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/loaders';
import { getErrorMessage } from '@/lib/get-error-message';
import { buildAuthHref, getSafeRedirectPath } from '@/lib/safe-redirect';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

const registerSchema = z
  .object({
    name: z.string().min(1, 'Nama wajib diisi').min(3, 'Nama minimal 3 karakter'),
    email: z.string().min(1, 'Email wajib diisi').email('Format email tidak valid'),
    password: z.string().min(8, 'Password minimal 8 karakter'),
    password_confirmation: z.string().min(1, 'Konfirmasi password wajib diisi'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'Password tidak sama',
    path: ['password_confirmation'],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

function evaluatePassword(password: string) {
  const checks = [
    { key: 'length', label: '8+ karakter', ok: password.length >= 8 },
    { key: 'upper', label: 'Huruf besar', ok: /[A-Z]/.test(password) },
    { key: 'number', label: 'Angka', ok: /\d/.test(password) },
    { key: 'symbol', label: 'Simbol', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.ok).length;
  const meta =
    score <= 1
      ? { label: 'Lemah', bar: 'bg-destructive', text: 'text-destructive' }
      : score === 2
        ? { label: 'Cukup', bar: 'bg-chart-4', text: 'text-chart-4' }
        : score === 3
          ? { label: 'Kuat', bar: 'bg-chart-2', text: 'text-chart-2' }
          : { label: 'Sangat Kuat', bar: 'bg-chart-3', text: 'text-chart-3' };

  return { checks, score, meta };
}

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerUser, isAuthenticated, isLoading, error, clearError } = useAuthStore();
  const [redirectPath, setRedirectPath] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const safeRedirect = getSafeRedirectPath(params.get('redirect'));
    if (safeRedirect) {
      setRedirectPath(safeRedirect);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    router.replace(redirectPath ?? '/dashboard');
  }, [isAuthenticated, redirectPath, router]);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const passwordValue = watch('password') ?? '';
  const confirmValue = watch('password_confirmation') ?? '';
  const strength = useMemo(() => evaluatePassword(passwordValue), [passwordValue]);
  const passwordsMatch = Boolean(confirmValue) && passwordValue === confirmValue;

  const onSubmit = async (data: RegisterFormData) => {
    clearError();
    try {
      await registerUser(data);
    } catch {
      // Error surfaced via auth store inline banner
    }
  };

  const handleGoogleSignup = async () => {
    setIsGoogleLoading(true);
    clearError();
    try {
      const response = await (await import('@/lib/api')).apiClient.auth.googleRedirect();
      if (response.success && response.data) {
        window.location.href = response.data;
        return;
      }
      throw new Error('Gagal mendapatkan URL Google');
    } catch (err) {
      setIsGoogleLoading(false);
      const message = getErrorMessage(err, 'Gagal menghubungi Google. Silakan coba lagi.');
      alertActions.error('Registrasi Google gagal', message);
    }
  };

  if (isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-chart-2/10 via-background to-chart-4/8">
        <Spinner size="xl" />
      </div>
    );
  }

  const loginHref = buildAuthHref('/auth/login', redirectPath);

  return (
    <AuthShell
      variant="register"
      backHref={redirectPath ?? '/'}
      backLabel={redirectPath ? 'Kembali' : 'Beranda'}
      badgeText="Daftar Akun"
      title="Buat Akun Baru"
      description="Lengkapi data singkat di bawah untuk mulai mengakses program Arkanin."
      icon={<UserPlus className="size-5" />}
      footer={
        <p className="text-sm text-muted-foreground">
          Sudah punya akun?{' '}
          <Link
            href={loginHref}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>Registrasi Gagal</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="register-name" className="text-sm font-semibold text-foreground">
            Nama Lengkap
          </Label>
          <Input
            id="register-name"
            type="text"
            autoComplete="name"
            autoFocus
            placeholder="Contoh: Budi Santoso"
            className="min-h-11 rounded-xl border-border bg-background text-sm text-foreground shadow-sm placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-primary/30"
            aria-invalid={Boolean(errors.name)}
            {...register('name')}
          />
          {errors.name && (
            <p className="text-xs font-medium text-destructive">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-email" className="text-sm font-semibold text-foreground">
            Email
          </Label>
          <Input
            id="register-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="nama@email.com"
            className="min-h-11 rounded-xl border-border bg-background text-sm text-foreground shadow-sm placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-primary/30"
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
          />
          {errors.email && (
            <p className="text-xs font-medium text-destructive">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-password" className="text-sm font-semibold text-foreground">
            Password
          </Label>
          <PasswordInput
            id="register-password"
            autoComplete="new-password"
            placeholder="Minimal 8 karakter"
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
          {errors.password && (
            <p className="text-xs font-medium text-destructive">{errors.password.message}</p>
          )}

          {/* Live Dynamic Color Palette Password Strength Meter */}
          {passwordValue.length > 0 && (
            <div className="space-y-2 rounded-xl border border-border/70 bg-muted/40 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-muted-foreground">Kekuatan password</span>
                <span className={cn('font-bold', strength.meta.text)}>{strength.meta.label}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      step <= strength.score ? strength.meta.bar : 'bg-border'
                    )}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {strength.checks.map((check) => (
                  <span
                    key={check.key}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold',
                      check.ok
                        ? 'border-chart-3/30 bg-chart-3/12 text-chart-3'
                        : 'border-border bg-background/70 text-muted-foreground'
                    )}
                  >
                    {check.ok ? <Check className="size-2.5" /> : <X className="size-2.5 opacity-60" />}
                    {check.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="register-password-confirm" className="text-sm font-semibold text-foreground">
              Konfirmasi Password
            </Label>
            {confirmValue.length > 0 && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold',
                  passwordsMatch
                    ? 'border-chart-3/30 bg-chart-3/12 text-chart-3'
                    : 'border-destructive/30 bg-destructive/12 text-destructive'
                )}
              >
                {passwordsMatch ? <Check className="size-2.5" /> : <X className="size-2.5" />}
                {passwordsMatch ? 'Cocok' : 'Belum cocok'}
              </span>
            )}
          </div>
          <PasswordInput
            id="register-password-confirm"
            autoComplete="new-password"
            placeholder="Ulangi password Anda"
            aria-invalid={Boolean(errors.password_confirmation)}
            {...register('password_confirmation')}
          />
          {errors.password_confirmation && (
            <p className="text-xs font-medium text-destructive">
              {errors.password_confirmation.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={isLoading || isGoogleLoading}
          className="mt-2 min-h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
        >
          {isLoading ? (
            <>
              <Spinner size="sm" variant="white" className="mr-2" />
              Mendaftar…
            </>
          ) : (
            'Daftar Sekarang'
          )}
        </Button>

        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
          Dengan mendaftar, Anda menyetujui ketentuan layanan dan kebijakan privasi Arkanin.
        </p>
      </form>

      <AuthDivider label="Atau daftar dengan" />

      <Button
        type="button"
        variant="outline"
        onClick={handleGoogleSignup}
        disabled={isGoogleLoading || isLoading}
        className="min-h-11 w-full rounded-xl border-border bg-background font-semibold text-foreground shadow-sm hover:border-primary/40 hover:bg-primary/8"
      >
        {isGoogleLoading ? (
          <>
            <Spinner size="sm" className="mr-2" />
            Menghubungi Google…
          </>
        ) : (
          <>
            <img
              src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
              className="mr-2 size-5"
              alt="Google"
            />
            Daftar dengan Google
          </>
        )}
      </Button>
    </AuthShell>
  );
}
