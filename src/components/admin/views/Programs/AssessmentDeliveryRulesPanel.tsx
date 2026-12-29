'use client';

import { useEffect, useState } from 'react';
import { Award, ShieldCheck, Sliders, Trophy } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { apiService } from '@/lib/api';
import type { AssessmentDeliveryRules } from './wizard-types';

interface Props {
  value: AssessmentDeliveryRules;
  onChange: (next: AssessmentDeliveryRules) => void;
}

const DEFAULT_GRADES = [
  { label: 'A', min: 85, max: 100 },
  { label: 'B', min: 70, max: 84 },
  { label: 'C', min: 55, max: 69 },
  { label: 'D', min: 0, max: 54 },
];

export function AssessmentDeliveryRulesPanel({ value, onChange }: Props) {
  const [blueprints, setBlueprints] = useState<Array<{ id: number; code?: string; name: string; status?: string }>>([]);

  useEffect(() => {
    apiService.assessment
      .getBlueprints()
      .then((res) => setBlueprints(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setBlueprints([]));
  }, []);

  const security = value.security_checklist || {};
  const grades = value.grade_ranges && value.grade_ranges.length > 0 ? value.grade_ranges : DEFAULT_GRADES;

  const patch = (updates: Partial<AssessmentDeliveryRules>) => {
    onChange({ ...value, ...updates });
  };

  const patchSecurity = (updates: Partial<NonNullable<AssessmentDeliveryRules['security_checklist']>>) => {
    patch({ security_checklist: { ...security, ...updates } });
  };

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-chart-3/30 bg-chart-3/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="size-4 text-chart-3" />
          <div>
            <h5 className="text-xs font-bold text-foreground">Assessment Delivery Rules (Layer 3: Program)</h5>
            <p className="text-[11px] text-muted-foreground">
              Tautkan Master Blueprint lalu atur jadwal, batas attempt, KKM/grade, reward, dan anti-cheat untuk program ini.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="text-[10px] border-chart-3/30 text-chart-3">
          Blueprint → Program
        </Badge>
      </div>

      {/* Master Blueprint Link */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold">Pilih Paket Blueprint (Component Tools &gt; Assessment)</Label>
        <select
          value={value.blueprint_id ?? ''}
          onChange={(e) => patch({ blueprint_id: e.target.value ? Number(e.target.value) : null })}
          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
        >
          <option value="">-- Pilih Master Blueprint --</option>
          {blueprints.map((bp) => (
            <option key={bp.id} value={bp.id}>
              {bp.code ? `[${bp.code}] ` : ''}{bp.name} ({bp.status || 'draft'})
            </option>
          ))}
        </select>
      </div>

      {/* Access Window & Attempts */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Mode Akses</Label>
          <select
            value={value.access_mode || 'always_open'}
            onChange={(e) => patch({ access_mode: e.target.value as 'always_open' | 'scheduled_window' })}
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="always_open">Selalu Terbuka</option>
            <option value="scheduled_window">Jendela Jadwal</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Maks. Attempt</Label>
          <Input
            type="number"
            min={1}
            value={value.max_attempts ?? 1}
            onChange={(e) => patch({ max_attempts: Math.max(1, Number(e.target.value) || 1) })}
            className="h-8 text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Reset Attempt (Hari)</Label>
          <Input
            type="number"
            min={0}
            value={value.attempt_reset_days ?? 0}
            onChange={(e) => patch({ attempt_reset_days: Math.max(0, Number(e.target.value) || 0) })}
            className="h-8 text-xs tabular-nums"
          />
        </div>
      </div>

      {value.access_mode === 'scheduled_window' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Dibuka Mulai</Label>
            <Input
              type="datetime-local"
              value={value.starts_at || ''}
              onChange={(e) => patch({ starts_at: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Ditutup Pada</Label>
            <Input
              type="datetime-local"
              value={value.ends_at || ''}
              onChange={(e) => patch({ ends_at: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
        </div>
      )}

      {/* Result & Gamification */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold flex items-center gap-1">
            <Trophy className="size-3 text-chart-4" /> Tipe Hasil
          </Label>
          <select
            value={value.result_type || 'pass_fail'}
            onChange={(e) => patch({ result_type: e.target.value as AssessmentDeliveryRules['result_type'] })}
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="pass_fail">Pass / Fail (KKM)</option>
            <option value="grade">Grade (A–D)</option>
            <option value="point">Poin / Gamifikasi</option>
            <option value="score_only">Skor Saja</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Passing Score (KKM)</Label>
          <Input
            type="number"
            min={0}
            value={value.passing_score ?? 70}
            onChange={(e) => patch({ passing_score: Number(e.target.value) || 0 })}
            className="h-8 text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Reward Poin</Label>
          <Input
            type="number"
            min={0}
            value={value.reward_points ?? 50}
            onChange={(e) => patch({ reward_points: Number(e.target.value) || 0 })}
            className="h-8 text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">Kebijakan Pembahasan</Label>
          <select
            value={value.explanation_policy || 'immediate'}
            onChange={(e) => patch({ explanation_policy: e.target.value as AssessmentDeliveryRules['explanation_policy'] })}
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="immediate">Langsung Setelah Submit</option>
            <option value="after_window">Setelah Jendela Ditutup</option>
            <option value="manual">Rilis Manual Admin</option>
            <option value="hidden">Sembunyikan</option>
          </select>
        </div>
      </div>

      {value.result_type === 'grade' && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-lg border border-border bg-background p-2.5">
          {grades.map((g, idx) => (
            <div key={g.label} className="flex items-center gap-1.5 text-xs">
              <span className="font-bold w-4">{g.label}</span>
              <Input
                type="number"
                value={g.min}
                onChange={(e) => {
                  const next = grades.map((x, i) => (i === idx ? { ...x, min: Number(e.target.value) || 0 } : x));
                  patch({ grade_ranges: next });
                }}
                className="h-7 w-14 px-1.5 text-center text-[11px] tabular-nums"
              />
              <span className="text-muted-foreground">–</span>
              <Input
                type="number"
                value={g.max}
                onChange={(e) => {
                  const next = grades.map((x, i) => (i === idx ? { ...x, max: Number(e.target.value) || 0 } : x));
                  patch({ grade_ranges: next });
                }}
                className="h-7 w-14 px-1.5 text-center text-[11px] tabular-nums"
              />
            </div>
          ))}
        </div>
      )}

      {/* Certificate gate */}
      <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
        <div className="flex items-center gap-2 text-xs">
          <Award className="size-4 text-chart-4" />
          <span className="font-semibold text-foreground">Wajib Lulus untuk Syarat Sertifikat</span>
        </div>
        <Switch
          checked={Boolean(value.required_for_certificate)}
          onCheckedChange={(v) => patch({ required_for_certificate: v })}
        />
      </div>

      {/* Security & Anti-Cheat Checklist */}
      <div className="space-y-2 rounded-lg border border-border bg-background p-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <ShieldCheck className="size-3.5 text-chart-5" /> Checklist Keamanan &amp; Anti-Cheat (Live Proctoring)
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span>Wajib Token Proktor (6 karakter)</span>
            <Switch checked={Boolean(security.require_token)} onCheckedChange={(v) => patchSecurity({ require_token: v })} />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span>Paksa Mode Fullscreen</span>
            <Switch checked={Boolean(security.fullscreen)} onCheckedChange={(v) => patchSecurity({ fullscreen: v })} />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span>Deteksi Pindah Tab / Blur</span>
            <Switch checked={Boolean(security.block_tab_switch)} onCheckedChange={(v) => patchSecurity({ block_tab_switch: v })} />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span>Blokir Copy-Paste</span>
            <Switch checked={Boolean(security.block_copy_paste)} onCheckedChange={(v) => patchSecurity({ block_copy_paste: v })} />
          </label>
        </div>
      </div>
    </div>
  );
}
