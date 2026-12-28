'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Landmark, Loader2, Save } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';

export function MentorWithdrawalChannelSection() {
  const user = useAuthStore((state) => state.user);
  const isMentor = Boolean(
    user?.mentor ||
      user?.roles?.some((r) => ['mentor', 'mentor_utama', 'mentor_harian'].includes(r))
  );

  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!isMentor) return;
    let active = true;
    setLoading(true);
    apiClient.wallet.withdrawalChannels
      .list()
      .then((res) => {
        if (!active) return;
        const primary = Array.isArray(res.data) ? res.data[0] : null;
        if (primary) {
          setBankName(primary.bank_name || '');
          setAccountNumber(primary.bank_account_number || '');
          setAccountName(primary.bank_account_name || '');
          setSavedAt(primary.updated_at || null);
        }
      })
      .catch(() => {
        // ignore silent load error
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isMentor]);

  if (!isMentor) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName.trim() || !accountNumber.trim() || !accountName.trim()) {
      alertActions.error(
        'Data belum lengkap',
        'Mohon isi nama bank, nomor rekening, dan nama pemilik rekening.'
      );
      return;
    }
    try {
      setSaving(true);
      const res = await apiClient.wallet.withdrawalChannels.save({
        bank_name: bankName.trim(),
        bank_account_number: accountNumber.trim(),
        bank_account_name: accountName.trim(),
      });
      setSavedAt(res.data?.updated_at || new Date().toISOString());
      alertActions.success(
        'Withdrawal Channel tersimpan',
        'Rekening penarikan honor Anda telah diperbarui dan akan otomatis muncul saat Tarik Honor.'
      );
    } catch (err) {
      alertActions.error('Gagal menyimpan rekening', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="settings-withdrawal-channel"
      className="scroll-mt-24 space-y-4 border-t border-border/70 pt-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
            <Landmark className="size-4 text-primary" />
            Rekening Penarikan Honor (Withdrawal Channel)
          </h2>
          <p className="text-xs text-muted-foreground">
            Khusus akun Mentor. Data ini disinkronkan dengan fitur{' '}
            <Link href="/wallet" className="font-medium text-primary underline underline-offset-2">
              Saldo Wallet → Tarik Honor
            </Link>{' '}
            dan hanya terlihat oleh tim Admin/Keuangan.
          </p>
        </div>
        {savedAt && (
          <Badge variant="outline" className="border-chart-3/40 bg-chart-3/10 text-[11px] text-chart-3">
            <CheckCircle2 className="mr-1 size-3" />
            Tersimpan
          </Badge>
        )}
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-border bg-card p-5"
      >
        {loading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Memuat data rekening penarikan...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-bank-name">Nama Bank / E-Wallet</Label>
                <Input
                  id="settings-bank-name"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Contoh: BCA / Mandiri / BNI / BRI"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-bank-number">Nomor Rekening</Label>
                <Input
                  id="settings-bank-number"
                  inputMode="numeric"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Contoh: 8730192831"
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="settings-bank-owner">Nama Pemilik Rekening</Label>
              <Input
                id="settings-bank-owner"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Sesuai buku tabungan"
                required
              />
            </div>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-muted-foreground">
                Data rekening Anda tidak pernah ditampilkan pada profil publik.
              </p>
              <Button
                type="submit"
                disabled={saving}
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto"
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 size-4" />
                    Simpan Rekening
                  </>
                )}
              </Button>
            </div>
          </>
        )}
      </form>
    </section>
  );
}
