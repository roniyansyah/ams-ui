'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Gift, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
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
      alertActions.error('Gagal mengklaim kode', getErrorMessage(err, 'Kode tidak valid atau sudah kedaluwarsa.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!isControlled && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button variant="outline" size="sm" className="gap-2">
              <Gift className="size-4" />
              Punya Kode Pendaftaran?
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="border-border bg-card text-card-foreground sm:max-w-md sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle>Klaim Kode Pendaftaran</DialogTitle>
          <DialogDescription>
            {programName
              ? `Masukkan enrollment code untuk membuka akses ${programName} di Workspace.`
              : 'Masukkan kode pendaftaran (enrollment code) yang Anda miliki untuk mengakses program secara gratis.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <Label htmlFor="enrollment-code">Enrollment Code</Label>
          <Input
            id="enrollment-code"
            placeholder="Contoh: ARKANIN2026"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === 'Enter' && code.trim()) void handleRedeem(); }}
            disabled={loading}
            className="min-h-11 bg-background font-mono uppercase tracking-wide"
            autoFocus
          />
          <p className="text-[11px] text-muted-foreground">
            Contoh kode simulasi: <span className="font-mono font-medium text-foreground">ARKANIN2026</span> atau <span className="font-mono font-medium text-foreground">TRYOUTGRATIS</span>
          </p>
        </div>
        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={loading}
            className="min-h-11 sm:min-h-10"
          >
            Batal
          </Button>
          <Button
            onClick={() => void handleRedeem()}
            disabled={loading || !code.trim()}
            className="min-h-11 sm:min-h-10"
          >
            {loading ? <><Loader2 className="mr-2 size-4 animate-spin" />Memproses…</> : 'Klaim Kode'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
