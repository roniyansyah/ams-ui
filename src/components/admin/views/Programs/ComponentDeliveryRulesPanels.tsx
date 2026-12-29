'use client';

import { useEffect, useState } from 'react';
import {
  Award,
  CalendarRange,
  Link2,
  Lock,
  MessageSquare,
  PackageCheck,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { apiClient } from '@/lib/api';
import type {
  CertificateDeliveryRules,
  ForumDeliveryRules,
  LinkDeliveryRules,
  ParticipantDeliveryRules,
  ScheduleDeliveryRules,
  ShippingDeliveryRules,
} from './wizard-types';

interface CertificateOption {
  id: number;
  name: string;
  serial_prefix?: string;
  min_cbt_score?: number;
  min_attendance_percentage?: number;
  requires_manual_approval?: boolean;
  is_active?: boolean;
}

interface MentorSimpleOption {
  id: number;
  name: string;
}

export function CertificateDeliveryRulesPanel({
  value,
  onChange,
}: {
  value: CertificateDeliveryRules;
  onChange: (next: CertificateDeliveryRules) => void;
}) {
  const [templates, setTemplates] = useState<CertificateOption[]>([]);

  useEffect(() => {
    apiClient.admin.certificates
      .templates({ per_page: 50 })
      .then((res) => setTemplates(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setTemplates([]));
  }, []);

  const patch = (updates: Partial<CertificateDeliveryRules>) => {
    onChange({ ...value, ...updates });
  };

  const handleSelectTemplate = (rawId: string) => {
    const id = rawId ? Number(rawId) : null;
    const tpl = templates.find((t) => t.id === id);
    patch({
      template_id: id,
      ...(tpl
        ? {
            min_cbt_score: tpl.min_cbt_score ?? value.min_cbt_score ?? 60,
            min_attendance_percentage:
              tpl.min_attendance_percentage ?? value.min_attendance_percentage ?? 80,
            requires_manual_approval:
              tpl.requires_manual_approval ?? value.requires_manual_approval ?? true,
          }
        : {}),
    });
  };

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-chart-4/30 bg-chart-4/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Award className="size-4 text-chart-4" />
          <div>
            <h5 className="text-xs font-bold text-foreground">
              Certificate Rules (Layer 3: Program)
            </h5>
            <p className="text-[11px] text-muted-foreground">
              Tautkan template dari Component Tools &gt; Certificate lalu tentukan syarat nilai dan persetujuan terbit.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="text-[10px] border-chart-4/30 text-chart-4">
          Template → Program
        </Badge>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold">
          Pilih Template Sertifikat (Component Tools &gt; Certificate)
        </Label>
        <select
          value={value.template_id ?? ''}
          onChange={(e) => handleSelectTemplate(e.target.value)}
          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
        >
          <option value="">-- Pilih Template Sertifikat --</option>
          {templates.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              {tpl.serial_prefix ? `[${tpl.serial_prefix}] ` : ''}
              {tpl.name} {tpl.is_active === false ? '(Nonaktif)' : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Minimal Skor CBT</Label>
          <Input
            type="number"
            min={0}
            max={100}
            value={value.min_cbt_score ?? 60}
            onChange={(e) => patch({ min_cbt_score: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
            className="h-8 text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Minimal Kehadiran (%)</Label>
          <Input
            type="number"
            min={0}
            max={100}
            value={value.min_attendance_percentage ?? 80}
            onChange={(e) =>
              patch({ min_attendance_percentage: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })
            }
            className="h-8 text-xs tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-lg border border-border bg-background p-3">
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Wajib Approval Manual Admin</span>
          <Switch
            checked={value.requires_manual_approval ?? true}
            onCheckedChange={(v) => patch({ requires_manual_approval: v })}
          />
        </label>
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Terbit Otomatis Saat Lulus</span>
          <Switch
            checked={Boolean(value.auto_issue_on_complete)}
            onCheckedChange={(v) => patch({ auto_issue_on_complete: v })}
          />
        </label>
      </div>
    </div>
  );
}

export function ForumDeliveryRulesPanel({
  value,
  onChange,
}: {
  value: ForumDeliveryRules;
  onChange: (next: ForumDeliveryRules) => void;
}) {
  const patch = (updates: Partial<ForumDeliveryRules>) => {
    onChange({ ...value, ...updates });
  };

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-chart-3/30 bg-chart-3/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 text-chart-3" />
          <div>
            <h5 className="text-xs font-bold text-foreground">
              Forum &amp; Grup WhatsApp Rules (Layer 3: Program)
            </h5>
            <p className="text-[11px] text-muted-foreground">
              Atur tautan grup WhatsApp default atau masukkan siswa ke antrean aktivasi di Component Tools &gt; Forum.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="text-[10px] border-chart-3/30 text-chart-3">
          Forum Queue
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Nama Grup Kelas</Label>
          <Input
            placeholder="Contoh: Grup WhatsApp SNBT Batch 1"
            value={value.group_title ?? ''}
            onChange={(e) => patch({ group_title: e.target.value })}
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Link Grup WhatsApp Default (Opsional)</Label>
          <Input
            type="url"
            placeholder="https://chat.whatsapp.com/..."
            value={value.whatsapp_group_link ?? ''}
            onChange={(e) => patch({ whatsapp_group_link: e.target.value })}
            className="h-8 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-lg border border-border bg-background p-3">
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Otomatis Masuk Antrean Forum</span>
          <Switch
            checked={value.auto_create_queue !== false}
            onCheckedChange={(v) => patch({ auto_create_queue: v })}
          />
        </label>
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Kirim Notifikasi Saat Enroll Aktif</span>
          <Switch
            checked={value.notify_on_enroll !== false}
            onCheckedChange={(v) => patch({ notify_on_enroll: v })}
          />
        </label>
      </div>
    </div>
  );
}

export function ParticipantDeliveryRulesPanel({
  value,
  onChange,
}: {
  value: ParticipantDeliveryRules;
  onChange: (next: ParticipantDeliveryRules) => void;
}) {
  const patch = (updates: Partial<ParticipantDeliveryRules>) => {
    onChange({ ...value, ...updates });
  };

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-chart-2/30 bg-chart-2/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-chart-2" />
          <div>
            <h5 className="text-xs font-bold text-foreground">
              Participant &amp; Entitlement Rules (Layer 3: Program)
            </h5>
            <p className="text-[11px] text-muted-foreground">
              Selaras dengan Component Tools &gt; Participant: mode Single/Double, peran Leader/Member, kuota, dan masa aktif akses.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="text-[10px] border-chart-2/30 text-chart-2">
          Single / Double
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Tipe Peserta</Label>
          <select
            value={value.enrollment_type ?? 'single'}
            onChange={(e) =>
              patch({ enrollment_type: e.target.value as 'single' | 'double' })
            }
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="single">Single (Individu)</option>
            <option value="double">Double (Berpasangan)</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Role Default</Label>
          <select
            value={value.default_group_role ?? 'leader'}
            onChange={(e) =>
              patch({ default_group_role: e.target.value as 'leader' | 'member' })
            }
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="leader">Leader</option>
            <option value="member">Member</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Batas Kuota Batch</Label>
          <Input
            type="number"
            min={1}
            value={value.max_enrolled_limit ?? 30}
            onChange={(e) => patch({ max_enrolled_limit: Math.max(1, Number(e.target.value) || 1) })}
            className="h-8 text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Masa Aktif Akses</Label>
          <select
            value={value.access_lifetime_type ?? '90d'}
            onChange={(e) =>
              patch({ access_lifetime_type: e.target.value as '30d' | '90d' | 'lifetime' })
            }
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="30d">30 Hari</option>
            <option value="90d">90 Hari</option>
            <option value="lifetime">Lifetime</option>
          </select>
        </div>
      </div>

      {value.enrollment_type === 'double' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-border bg-background p-3">
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Metode Pairing Pasangan</Label>
            <select
              value={value.match_method ?? 'invitation_code'}
              onChange={(e) =>
                patch({
                  match_method: e.target.value as 'auto' | 'invitation_code' | 'whatsapp_manual',
                })
              }
              className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="invitation_code">Kode Invitasi (ARK-DBL-XXXX)</option>
              <option value="whatsapp_manual">Matching Manual via WhatsApp</option>
              <option value="auto">Otomatis</option>
            </select>
          </div>
          <label className="flex items-center justify-between text-xs cursor-pointer gap-2 self-end pb-1">
            <span className="font-medium text-foreground">Auto-Generate Kode Invitasi Leader</span>
            <Switch
              checked={value.auto_generate_invite_code !== false}
              onCheckedChange={(v) => patch({ auto_generate_invite_code: v })}
            />
          </label>
        </div>
      )}
    </div>
  );
}

export function ScheduleDeliveryRulesPanel({
  value,
  onChange,
}: {
  value: ScheduleDeliveryRules;
  onChange: (next: ScheduleDeliveryRules) => void;
}) {
  const patch = (updates: Partial<ScheduleDeliveryRules>) => {
    onChange({ ...value, ...updates });
  };

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-chart-4/30 bg-chart-4/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <CalendarRange className="size-4 text-chart-4" />
          <div>
            <h5 className="text-xs font-bold text-foreground">
              Schedule &amp; Session Rules (Layer 3: Program)
            </h5>
            <p className="text-[11px] text-muted-foreground">
              Konfigurasi default pertemuan, penugasan mentor, pengalihan mentor pengganti, dan dokumentasi sesi.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="text-[10px] border-chart-4/30 text-chart-4">
          Schedule Tool
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Mode Pelaksanaan Default</Label>
          <select
            value={value.delivery_mode ?? 'ONLINE'}
            onChange={(e) =>
              patch({ delivery_mode: e.target.value as 'ONLINE' | 'OFFLINE' | 'HYBRID' })
            }
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="ONLINE">ONLINE (Live Zoom / Meet)</option>
            <option value="OFFLINE">OFFLINE (Tatap Muka Cabang)</option>
            <option value="HYBRID">HYBRID</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Mode Pemilihan Mentor</Label>
          <select
            value={value.mentor_assignment_mode ?? 'ADMIN'}
            onChange={(e) =>
              patch({ mentor_assignment_mode: e.target.value as 'ADMIN' | 'STUDENT' | 'HYBRID' })
            }
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="ADMIN">Ditentukan Admin</option>
            <option value="STUDENT">Dipilih Siswa (Reservasi Slot)</option>
            <option value="HYBRID">Hybrid</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Durasi Sesi (Menit)</Label>
          <Input
            type="number"
            min={15}
            step={15}
            value={value.default_duration_minutes ?? 90}
            onChange={(e) =>
              patch({ default_duration_minutes: Math.max(15, Number(e.target.value) || 90) })
            }
            className="h-8 text-xs tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 rounded-lg border border-border bg-background p-3">
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Izinkan Fallback Mentor</span>
          <Switch
            checked={value.allow_fallback_mentor_transfer !== false}
            onCheckedChange={(v) => patch({ allow_fallback_mentor_transfer: v })}
          />
        </label>
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Wajib Foto Dokumentasi</span>
          <Switch
            checked={Boolean(value.require_doc_photo)}
            onCheckedChange={(v) => patch({ require_doc_photo: v })}
          />
        </label>
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Wajib Presensi Sesi</span>
          <Switch
            checked={value.attendance_required !== false}
            onCheckedChange={(v) => patch({ attendance_required: v })}
          />
        </label>
      </div>
    </div>
  );
}

export function LinkDeliveryRulesPanel({
  value,
  onChange,
}: {
  value: LinkDeliveryRules;
  onChange: (next: LinkDeliveryRules) => void;
}) {
  const [mentors, setMentors] = useState<MentorSimpleOption[]>([]);

  useEffect(() => {
    apiClient.learning.mentors
      .list({ per_page: 100 })
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : (res?.data as { data?: unknown[] })?.data ?? [];
        setMentors(
          (Array.isArray(raw) ? raw : []).map((m: Record<string, any>) => ({
            id: Number(m.user?.id || m.user_id || m.id),
            name: String(m.user?.name || m.name || `Mentor #${m.id}`),
          }))
        );
      })
      .catch(() => setMentors([]));
  }, []);

  const patch = (updates: Partial<LinkDeliveryRules>) => {
    onChange({ ...value, ...updates });
  };

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-chart-5/30 bg-chart-5/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Link2 className="size-4 text-chart-5" />
          <div>
            <h5 className="text-xs font-bold text-foreground">
              External Link &amp; Installment Lock (Layer 3: Program)
            </h5>
            <p className="text-[11px] text-muted-foreground">
              Selaras dengan Component Tools &gt; Link: kendalikan penguncian otomatis cicilan dan visibilitas siswa.
            </p>
          </div>
        </div>
        {value.is_locked_by_installment ? (
          <Badge variant="destructive" className="text-[10px] gap-1">
            <Lock className="size-3" /> Kunci Cicilan
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[10px] border-chart-5/30 text-chart-5">
            Terbuka
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Mentor Pemilik Sumber (Opsional)</Label>
          <select
            value={value.mentor_id ?? ''}
            onChange={(e) => patch({ mentor_id: e.target.value ? Number(e.target.value) : null })}
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="">-- Umum / Semua Mentor --</option>
            {mentors.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Urutan Tampilan</Label>
          <Input
            type="number"
            min={0}
            value={value.sort_order ?? 1}
            onChange={(e) => patch({ sort_order: Math.max(0, Number(e.target.value) || 0) })}
            className="h-8 text-xs tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 rounded-lg border border-border bg-background p-3">
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Kunci Jika Cicilan Belum Lunas</span>
          <Switch
            checked={Boolean(value.is_locked_by_installment)}
            onCheckedChange={(v) => patch({ is_locked_by_installment: v })}
          />
        </label>
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Tampilkan ke Siswa</span>
          <Switch
            checked={value.visible_to_students !== false}
            onCheckedChange={(v) => patch({ visible_to_students: v })}
          />
        </label>
        <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
          <span className="font-medium text-foreground">Buka di Tab Baru</span>
          <Switch
            checked={value.open_in_new_tab !== false}
            onCheckedChange={(v) => patch({ open_in_new_tab: v })}
          />
        </label>
      </div>
    </div>
  );
}

export function ShippingDeliveryRulesPanel({
  value,
  onChange,
}: {
  value: ShippingDeliveryRules;
  onChange: (next: ShippingDeliveryRules) => void;
}) {
  const patch = (updates: Partial<ShippingDeliveryRules>) => {
    onChange({ ...value, ...updates });
  };

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-chart-2/30 bg-chart-2/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <PackageCheck className="size-4 text-chart-2" />
          <div>
            <h5 className="text-xs font-bold text-foreground">
              Shipping &amp; Fulfillment Rules (Layer 3: Program)
            </h5>
            <p className="text-[11px] text-muted-foreground">
              Prasyarat pengiriman produk fisik (modul cetak/buku/merchandise) untuk program ini.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="text-[10px] border-chart-2/30 text-chart-2">
          Fulfillment
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Mode Fulfillment</Label>
          <select
            value={value.fulfillment_mode ?? 'courier'}
            onChange={(e) =>
              patch({
                fulfillment_mode: e.target.value as 'branch_pickup' | 'courier' | 'both',
              })
            }
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="courier">Ekspedisi / Kurir</option>
            <option value="branch_pickup">Ambil di Cabang</option>
            <option value="both">Keduanya</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Kode SKU Produk</Label>
          <Input
            placeholder="Contoh: MOD-SNBT-26"
            value={value.sku_code ?? ''}
            onChange={(e) => patch({ sku_code: e.target.value })}
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Estimasi Berat (gram)</Label>
          <Input
            type="number"
            min={0}
            value={value.weight_grams ?? 0}
            onChange={(e) => patch({ weight_grams: Math.max(0, Number(e.target.value) || 0) })}
            className="h-8 text-xs tabular-nums"
          />
        </div>
      </div>

      <label className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-xs cursor-pointer gap-2">
        <span className="font-medium text-foreground">Wajib Alamat Pengiriman Saat Checkout</span>
        <Switch
          checked={value.require_shipping_address !== false}
          onCheckedChange={(v) => patch({ require_shipping_address: v })}
        />
      </label>
    </div>
  );
}
