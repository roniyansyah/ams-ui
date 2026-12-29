import { AlertTriangle } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import type { ProgramStepProps } from './wizard-types';
import {
  summarizeComponentRules,
  validateComponentDependencies,
} from './component-dependencies';

export function ProgramReviewStep({ state, setState, tags, definitions }: ProgramStepProps) {
  const isScheduleActive = state.components.some((c) => {
    if (!c.isEnabled) return false;
    const def = definitions.find((d) => d.id === c.componentDefinitionId);
    return def?.code?.toLowerCase().includes('schedule') || def?.code?.toLowerCase().includes('meeting');
  });

  const activeComponents = state.components.filter((c) => c.isEnabled);
  const dependencyIssues = validateComponentDependencies(state, definitions);

  return (
    <div className="grid gap-6">
      {dependencyIssues.length > 0 && (
        <div className="rounded-xl border border-chart-4/40 bg-chart-4/5 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <AlertTriangle className="size-4 text-chart-4 shrink-0" />
            <span>Catatan Validasi Komponen (FR-COMP-003)</span>
          </div>
          <ul className="space-y-1 text-xs text-muted-foreground list-disc list-inside">
            {dependencyIssues.map((issue) => (
              <li key={issue.id}>
                <span className="font-medium text-foreground">{issue.sourceLabel}:</span>{' '}
                {issue.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3.5 rounded-xl border border-border bg-card p-5 text-sm">
        <dt className="text-muted-foreground">Program</dt>
        <dd className="font-semibold text-foreground">{state.name || 'Belum diisi'}</dd>

        <dt className="text-muted-foreground">Mode Belajar</dt>
        <dd>
          <Badge variant={isScheduleActive ? 'default' : 'secondary'} className="text-xs">
            {isScheduleActive ? 'Mode Kelas Terjadwal (Live/Offline)' : 'Mode Course Mandiri (Self-Paced)'}
          </Badge>
        </dd>

        <dt className="text-muted-foreground">Harga Dasar</dt>
        <dd className="font-semibold text-foreground">Rp {Number(state.basePrice || 0).toLocaleString('id-ID')}</dd>

        <dt className="text-muted-foreground">Tag Terpilih</dt>
        <dd className="font-medium text-foreground">
          {tags.filter((tag) => state.tagIds.includes(tag.id)).map((tag) => tag.name).join(', ') || (state.tagIds.length > 0 ? `${state.tagIds.length} tag terpilih` : 'Tanpa tag')}
        </dd>

        <dt className="text-muted-foreground">Komponen ({activeComponents.length})</dt>
        <dd className="font-medium text-foreground">
          {activeComponents.length > 0 ? (
            <div className="flex flex-col gap-2">
              {activeComponents.map((c, idx) => {
                const def = definitions.find((d) => d.id === c.componentDefinitionId);
                const ruleChips = summarizeComponentRules(c, def?.code);
                return (
                  <div key={c.instanceKey || idx} className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-xs text-foreground">
                      {c.label || def?.name || 'Komponen'}
                    </span>
                    {ruleChips.map((chip) => (
                      <Badge key={chip} variant="outline" className="text-[10px] py-0 px-1.5 font-normal">
                        {chip}
                      </Badge>
                    ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <span className="text-muted-foreground italic">Belum ada komponen aktif</span>
          )}
        </dd>

        <dt className="text-muted-foreground">Collection</dt>
        <dd className="font-medium text-foreground">{state.childIds.length} program turunan</dd>

        <dt className="text-muted-foreground">Batch baru</dt>
        <dd className="font-medium text-foreground">{state.batches.filter((batch) => !batch.id).length}</dd>
      </dl>

      <div className="grid gap-2">
        <Label htmlFor="program-reason" className="text-foreground">Alasan perubahan konfigurasi</Label>
        <textarea
          id="program-reason"
          required
          minLength={5}
          maxLength={1000}
          className="min-h-24 w-full rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          value={state.reason}
          onChange={(event) => setState((current) => ({ ...current, reason: event.target.value }))}
          placeholder="Masukkan catatan alasan pembuatan/perubahan program untuk audit log..."
        />
        <p className="text-xs text-muted-foreground">Alasan akan dicatat pada audit untuk komposisi Program.</p>
      </div>
    </div>
  );
}
