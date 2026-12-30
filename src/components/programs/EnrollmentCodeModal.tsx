'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Gift, KeyRound, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';

interface EnrollmentCodeModalProps {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  programName?: string | null;
}

const SAMPLE_CODES = ['ARKANIN2026', 'TRYOUTGRATIS'] as const;

export function EnrollmentCodeModal({
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  programName,
}: EnrollmentCodeModalProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    controlledOnOpenChange?.(next);
  };

  const handleRedeem = async () => {
    const trimmed = code.trim();
    if (!trimmed) return;

    setLoading(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      const response = await apiClient.access.redeem('enrollment-code', trimmed, idempotencyKey);
      alertActions.success('Berhasil!', 'Kode pendaftaran berhasil diklaim. Menuju Workspace…');
      setOpen(false);
      setCode('');
      const accessId = response.data?.id;
      if (accessId) {
        router.push(`/workspace/accesses/${accessId}`);
      } else {
        router.push('/workspace');
      }
    } catch (err) {
      alertActions.error(
        'Gagal mengklaim kode',
        getErrorMessage(err, 'Kode tidak valid atau sudah kedaluwarsa.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!isControlled && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button
              variant="outline"
              size="sm"
              className="gap-2 rounded-xl border-primary/30 bg-primary/10 font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
            >
              <Gift className="size-4" />
              Punya Kode Pendaftaran?
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md gap-0 overflow-y-auto rounded-2xl border border-primary/30 bg-card p-0 text-card-foreground shadow-2xl">
        {/* Dynamic Color Palette Top Accent Bar */}
        <div
          className="h-1.5 w-full shrink-0 bg-gradient-to-r from-primary via-chart-2 to-chart-4"
          aria-hidden="true"
        />

        {/* Tinted Header */}
        <DialogHeader className="space-y-3 border-b border-primary/20 bg-gradient-to-br from-primary/12 via-card to-chart-2/10 px-5 pb-4 pr-12 pt-5 text-left sm:px-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary shadow-sm">
              <KeyRound className="size-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <DialogTitle className="text-base font-bold leading-snug tracking-tight text-foreground sm:text-lg">
                Klaim Kode Pendaftaran
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {programName
                  ? `Masukkan enrollment code untuk membuka akses ${programName} di Workspace.`
                  : 'Masukkan kode pendaftaran (enrollment code) yang Anda miliki untuk mengakses program secara gratis.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="grid gap-3.5 bg-gradient-to-b from-card to-chart-2/6 px-5 py-5 sm:px-6">
          <div className="space-y-2">
            <Label htmlFor="enrollment-code" className="text-xs font-semibold text-foreground sm:text-sm">
              Enrollment Code
            </Label>
            <Input
              id="enrollment-code"
              placeholder="Contoh: ARKANIN2026"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && code.trim()) void handleRedeem();
              }}
              disabled={loading}
              className="min-h-12 rounded-xl border-primary/25 bg-background font-mono text-sm font-semibold uppercase tracking-widest text-foreground shadow-sm placeholder:font-normal placeholder:tracking-normal focus-visible:border-primary focus-visible:ring-primary/30"
              autoFocus
            />
          </div>

          <div className="space-y-1.5 rounded-xl border border-chart-2/25 bg-chart-2/10 p-3">
            <p className="text-[11px] font-semibold text-chart-2">
              Contoh kode simulasi (ketuk untuk mengisi):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_CODES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  disabled={loading}
                  onClick={() => setCode(sample)}
                  className="rounded-lg border border-chart-2/35 bg-card px-2.5 py-1 font-mono text-[11px] font-bold text-foreground transition-colors hover:border-chart-2 hover:bg-chart-2 hover:text-primary-foreground disabled:opacity-50"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="flex flex-col-reverse gap-2 border-t border-border/70 bg-muted/40 px-5 py-4 sm:flex-row sm:justify-end sm:space-x-0 sm:px-6">
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={loading}
            className="min-h-11 w-full rounded-xl border-border bg-background font-medium sm:min-h-10 sm:w-auto sm:px-5"
          >
            Batal
          </Button>
          <Button
            onClick={() => void handleRedeem()}
            disabled={loading || !code.trim()}
            className="min-h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 sm:min-h-10 sm:w-auto sm:px-6"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Memproses…
              </>
            ) : (
              'Klaim Kode'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
