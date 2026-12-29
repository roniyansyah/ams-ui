import type { ComponentDefinition } from '@/types/sales';
import type { ProgramComponentDraft, ProgramWizardState } from './wizard-types';

export type ComponentRuleKind =
  | 'assessment'
  | 'certificate'
  | 'forum'
  | 'participant'
  | 'schedule'
  | 'link'
  | 'shipping'
  | 'none';

export interface ComponentDependencyIssue {
  id: string;
  severity: 'error' | 'warning';
  sourceCode: string;
  sourceLabel: string;
  message: string;
  /** Optional prerequisite definition code to enable with one click */
  requiredDefinitionCodes?: string[];
  requiredLabel?: string;
}

export function resolveComponentRuleKind(code?: string | null): ComponentRuleKind {
  const c = String(code || '').toLowerCase();
  if (c.includes('assessment') || c.includes('exam') || c.includes('quiz')) return 'assessment';
  if (c.includes('certificate')) return 'certificate';
  if (c.includes('forum') || c.includes('discussion')) return 'forum';
  if (c.includes('participant')) return 'participant';
  if (c.includes('meeting') || c.includes('schedule') || c.includes('consultation')) return 'schedule';
  if (c.includes('link') || c.includes('external_resource') || c.includes('download')) return 'link';
  if (c.includes('shipping')) return 'shipping';
  return 'none';
}

export function validateComponentDependencies(
  state: Pick<ProgramWizardState, 'components' | 'completionMode' | 'batches'>,
  definitions: ComponentDefinition[]
): ComponentDependencyIssue[] {
  const issues: ComponentDependencyIssue[] = [];
  const active = state.components.filter((c) => c.isEnabled);

  const getDef = (comp: ProgramComponentDraft) =>
    definitions.find((d) => d.id === comp.componentDefinitionId);

  const activeCodes = active.map((comp) => ({
    comp,
    def: getDef(comp),
    code: String(getDef(comp)?.code || '').toLowerCase(),
  }));

  const hasSchedule =
    activeCodes.some((x) => x.code.includes('meeting') || x.code.includes('schedule')) ||
    state.batches.length > 0;
  const hasAttendance = activeCodes.some(
    (x) => x.code === 'attendance' || (x.code.includes('attendance') && !x.code.includes('qr'))
  );

  for (const item of activeCodes) {
    const label = item.comp.label || item.def?.name || item.code || 'Komponen';

    // FR-COMP-003: qr_attendance -> attendance
    if (item.code.includes('qr_attendance') && !hasAttendance) {
      issues.push({
        id: `dep-qr-${item.comp.instanceKey}`,
        severity: 'error',
        sourceCode: item.code,
        sourceLabel: label,
        message: 'QR Attendance memerlukan komponen Attendance aktif sebagai prasyarat.',
        requiredDefinitionCodes: ['attendance'],
        requiredLabel: 'Attendance',
      });
    }

    // FR-COMP-003: attendance -> meeting / schedule / batch
    if (
      (item.code === 'attendance' || (item.code.includes('attendance') && !item.code.includes('qr'))) &&
      !hasSchedule
    ) {
      issues.push({
        id: `dep-att-${item.comp.instanceKey}`,
        severity: 'error',
        sourceCode: item.code,
        sourceLabel: label,
        message: 'Attendance memerlukan komponen Jadwal Tatap Muka (Meeting/Schedule) atau minimal 1 Batch.',
        requiredDefinitionCodes: ['meeting', 'schedule'],
        requiredLabel: 'Jadwal Tatap Muka',
      });
    }

    // FR-COMP-003: consultation -> meeting / schedule / session
    if (item.code.includes('consultation') && !hasSchedule) {
      issues.push({
        id: `dep-consult-${item.comp.instanceKey}`,
        severity: 'error',
        sourceCode: item.code,
        sourceLabel: label,
        message: 'Consultation memerlukan komponen Meeting/Schedule atau slot Batch aktif.',
        requiredDefinitionCodes: ['meeting', 'schedule'],
        requiredLabel: 'Jadwal Tatap Muka',
      });
    }

    // FR-COMP-003: certificate -> completion rule & template
    if (item.code.includes('certificate')) {
      const cr = item.comp.configuration?.certificate_rules;
      const hasCompletionThreshold =
        state.completionMode !== 'NONE' ||
        Number(cr?.min_cbt_score ?? 0) > 0 ||
        Number(cr?.min_attendance_percentage ?? 0) > 0;
      if (!hasCompletionThreshold) {
        issues.push({
          id: `dep-cert-rule-${item.comp.instanceKey}`,
          severity: 'warning',
          sourceCode: item.code,
          sourceLabel: label,
          message: 'Sertifikat belum memiliki Completion Rule atau ambang nilai/kehadiran.',
        });
      }
      if (!cr?.template_id) {
        issues.push({
          id: `dep-cert-tpl-${item.comp.instanceKey}`,
          severity: 'warning',
          sourceCode: item.code,
          sourceLabel: label,
          message: 'Template sertifikat dari Component Tools belum ditautkan.',
        });
      }
    }

    // FR-COMP-003: shipping -> address & fulfillment
    if (item.code.includes('shipping')) {
      const sh = item.comp.configuration?.shipping_rules;
      if (!sh?.fulfillment_mode && !sh?.sku_code) {
        issues.push({
          id: `dep-ship-${item.comp.instanceKey}`,
          severity: 'warning',
          sourceCode: item.code,
          sourceLabel: label,
          message: 'Shipping memerlukan pengaturan mode fulfillment dan/atau kode SKU produk.',
        });
      }
    }

    // Blueprint linkage check for assessment
    if (resolveComponentRuleKind(item.code) === 'assessment') {
      const dr = item.comp.configuration?.delivery_rules;
      if (!dr?.blueprint_id) {
        issues.push({
          id: `dep-asm-bp-${item.comp.instanceKey}`,
          severity: 'warning',
          sourceCode: item.code,
          sourceLabel: label,
          message: 'Master Blueprint ujian belum dipilih pada Delivery Rules.',
        });
      }
    }
  }

  return issues;
}

export function findDependentComponents(
  targetComp: ProgramComponentDraft,
  allComponents: ProgramComponentDraft[],
  definitions: ComponentDefinition[]
): string[] {
  const targetDef = definitions.find((d) => d.id === targetComp.componentDefinitionId);
  const targetCode = String(targetDef?.code || '').toLowerCase();
  if (!targetCode) return [];

  const dependents: string[] = [];
  for (const other of allComponents) {
    if (other.instanceKey === targetComp.instanceKey || !other.isEnabled) continue;
    const otherDef = definitions.find((d) => d.id === other.componentDefinitionId);
    const otherCode = String(otherDef?.code || '').toLowerCase();
    const otherLabel = other.label || otherDef?.name || otherCode;

    if (
      (targetCode.includes('meeting') || targetCode.includes('schedule')) &&
      (otherCode.includes('attendance') || otherCode.includes('consultation'))
    ) {
      dependents.push(otherLabel);
    }
    if (
      targetCode === 'attendance' &&
      otherCode.includes('qr_attendance')
    ) {
      dependents.push(otherLabel);
    }
  }
  return dependents;
}

export function summarizeComponentRules(
  comp: ProgramComponentDraft,
  code?: string | null
): string[] {
  const cfg = comp.configuration ?? {};
  const kind = resolveComponentRuleKind(code);
  const items: string[] = [];

  if (kind === 'assessment' && cfg.delivery_rules) {
    if (cfg.delivery_rules.blueprint_id) items.push(`Blueprint #${cfg.delivery_rules.blueprint_id}`);
    if (cfg.delivery_rules.passing_score !== undefined) items.push(`KKM ${cfg.delivery_rules.passing_score}`);
    if (cfg.delivery_rules.max_attempts) items.push(`Maks ${cfg.delivery_rules.max_attempts}x`);
  }
  if (kind === 'certificate' && cfg.certificate_rules) {
    if (cfg.certificate_rules.template_id) items.push(`Template #${cfg.certificate_rules.template_id}`);
    if (cfg.certificate_rules.min_cbt_score !== undefined) items.push(`Min CBT ${cfg.certificate_rules.min_cbt_score}`);
    if (cfg.certificate_rules.min_attendance_percentage !== undefined) {
      items.push(`Hadir ${cfg.certificate_rules.min_attendance_percentage}%`);
    }
  }
  if (kind === 'forum' && cfg.forum_rules) {
    if (cfg.forum_rules.whatsapp_group_link) items.push('Link WA Aktif');
    else if (cfg.forum_rules.auto_create_queue !== false) items.push('Antrean WA');
  }
  if (kind === 'participant' && cfg.participant_rules) {
    items.push(cfg.participant_rules.enrollment_type === 'double' ? 'Double' : 'Single');
    items.push(`Kuota ${cfg.participant_rules.max_enrolled_limit ?? 30}`);
    items.push(cfg.participant_rules.access_lifetime_type ?? '90d');
  }
  if (kind === 'schedule' && cfg.schedule_rules) {
    if (cfg.schedule_rules.delivery_mode) items.push(cfg.schedule_rules.delivery_mode);
    if (cfg.schedule_rules.mentor_assignment_mode) items.push(`Mentor: ${cfg.schedule_rules.mentor_assignment_mode}`);
    if (cfg.schedule_rules.allow_fallback_mentor_transfer) items.push('Fallback Mentor');
  }
  if (kind === 'link' && cfg.link_rules) {
    if (cfg.link_rules.is_locked_by_installment) items.push('Kunci Cicilan');
    if (cfg.link_rules.visible_to_students === false) items.push('Privat Admin');
  }
  if (kind === 'shipping' && cfg.shipping_rules) {
    if (cfg.shipping_rules.fulfillment_mode) items.push(cfg.shipping_rules.fulfillment_mode);
    if (cfg.shipping_rules.sku_code) items.push(`SKU ${cfg.shipping_rules.sku_code}`);
  }
  return items;
}
