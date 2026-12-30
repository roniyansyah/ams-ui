'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Clock, LogIn } from 'lucide-react';
import { AuthDivider, AuthShell } from '@/components/auth/AuthShell';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/loaders';
import { getErrorMessage } from '@/lib/get-error-message';
import {
  buildAuthHref,
  getDefaultPostLoginPath,
  getSafeRedirectPath,
} from '@/lib/safe-redirect';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

const loginSchema = z.object({
  email: z.string().min(1, 'Email wajib diisi').email('Format email tidak valid'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading, error, clearError, user } = useAuthStore();
  const [redirectPath, setRedirectPath] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const safeRedirect = getSafeRedirectPath(params.get('redirect'));
    if (safeRedirect) {
      setRedirectPath(safeRedirect);
    }

    if (params.get('reason') === 'session_expired') {
      setSessionExpired(true);
      clearError();
      const nextUrl = buildAuthHref('/auth/login', safeRedirect);
      router.replace(nextUrl);
    }
  }, [clearError, router]);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const target = redirectPath ?? getDefaultPostLoginPath(user.roles);
    router.replace(target);
  }, [isAuthenticated, user, redirectPath, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setSessionExpired(false);
    clearError();
    try {
      await login(data);
    } catch {
      // Error surfaced via auth store inline banner
    }
  };

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    setSessionExpired(false);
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
      alertActions.error('Login Google gagal', message);
    }
  };

  if (isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-chart-2/10 via-background to-chart-4/8">
        <Spinner size="xl" />
      </div>
    );
  }

  const registerHref = buildAuthHref('/auth/register', redirectPath);
  const forgotHref = buildAuthHref('/auth/forgot-password', redirectPath);

  return (
    <AuthShell
      variant="login"
      backHref={redirectPath ?? '/'}
      backLabel={redirectPath ? 'Kembali' : 'Beranda'}
      badgeText="Masuk Akun"
      title="Selamat Datang Kembali"
      description="Masuk menggunakan akun Arkanin Anda untuk melanjutkan belajar."
      icon={<LogIn className="size-5" />}
      footer={
        <p className="text-sm text-muted-foreground">
          Belum punya akun?{' '}
          <Link
            href={registerHref}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Daftar sekarang
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {sessionExpired && !error && (
          <Alert variant="info">
            <Clock className="size-4" />
            <AlertTitle>Sesi Telah Berakhir</AlertTitle>
            <AlertDescription>
              Demi keamanan akun, silakan masuk kembali untuk melanjutkan aktivitas Anda.
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>Gagal Masuk</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="login-email" className="text-sm font-semibold text-foreground">
            Email
          </Label>
          <Input
            id="login-email"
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

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="login-password" className="text-sm font-semibold text-foreground">
              Password
            </Label>
            <Link
              href={forgotHref}
              className="text-xs font-semibold text-primary underline-offset-4 transition-colors hover:underline"
            >
              Lupa password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Masukkan password Anda"
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
          {errors.password && (
            <p className="text-xs font-medium text-destructive">{errors.password.message}</p>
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
              Memproses…
            </>
          ) : (
            'Masuk'
          )}
        </Button>
      </form>

      <AuthDivider label="Atau lanjutkan dengan" />

      <Button
        type="button"
        variant="outline"
        onClick={handleGoogleLogin}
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
            Masuk dengan Google
          </>
        )}
      </Button>
    </AuthShell>
  );
}
