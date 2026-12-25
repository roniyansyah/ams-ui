'use client';

import type { ProgramTag } from '@/types/sales';

export const CATEGORY_OPTIONS = ['Core', 'Chapter', 'Partnership'] as const;
export const MODE_OPTIONS = ['Daring', 'Luring'] as const;

export interface GroupTone {
  marker: string;
  label: string;
  idle: string;
  active: string;
}

const TONE_MAP: Record<string, GroupTone> = {
  'Tipe Program': {
    marker: 'bg-indigo-500',
    label: 'text-indigo-700 dark:text-indigo-300',
    idle: 'border-indigo-200/80 bg-indigo-50/60 text-indigo-900 hover:bg-indigo-100/70 dark:border-indigo-900/70 dark:bg-indigo-950/30 dark:text-indigo-200 dark:hover:bg-indigo-900/40',
    active: 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500 dark:text-white',
  },
  'Mode Belajar': {
    marker: 'bg-teal-500',
    label: 'text-teal-700 dark:text-teal-300',
    idle: 'border-teal-200/80 bg-teal-50/60 text-teal-900 hover:bg-teal-100/70 dark:border-teal-900/70 dark:bg-teal-950/30 dark:text-teal-200 dark:hover:bg-teal-900/40',
    active: 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-white',
  },
  'Akademik & Ujian': {
    marker: 'bg-indigo-500',
    label: 'text-indigo-700 dark:text-indigo-300',
    idle: 'border-indigo-200/80 bg-indigo-50/60 text-indigo-900 hover:bg-indigo-100/70 dark:border-indigo-900/70 dark:bg-indigo-950/30 dark:text-indigo-200 dark:hover:bg-indigo-900/40',
    active: 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500 dark:text-white',
  },
  'Karier & ASN': {
    marker: 'bg-amber-500',
    label: 'text-amber-700 dark:text-amber-300',
    idle: 'border-amber-200/90 bg-amber-50/70 text-amber-900 hover:bg-amber-100/80 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:bg-amber-900/40',
    active: 'border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-zinc-950',
  },
  'Bahasa & Global': {
    marker: 'bg-sky-500',
    label: 'text-sky-700 dark:text-sky-300',
    idle: 'border-sky-200/90 bg-sky-50/70 text-sky-900 hover:bg-sky-100/80 dark:border-sky-900/70 dark:bg-sky-950/30 dark:text-sky-200 dark:hover:bg-sky-900/40',
    active: 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-white',
  },
  'Sekolah & Kompetisi': {
    marker: 'bg-violet-500',
    label: 'text-violet-700 dark:text-violet-300',
    idle: 'border-violet-200/90 bg-violet-50/70 text-violet-900 hover:bg-violet-100/80 dark:border-violet-900/70 dark:bg-violet-950/30 dark:text-violet-200 dark:hover:bg-violet-900/40',
    active: 'border-violet-600 bg-violet-600 text-white dark:border-violet-500 dark:bg-violet-500 dark:text-white',
  },
  'Format & Akses': {
    marker: 'bg-emerald-500',
    label: 'text-emerald-700 dark:text-emerald-300',
    idle: 'border-emerald-200/90 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/80 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200 dark:hover:bg-emerald-900/40',
    active: 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-white',
  },
};

const FALLBACK_TONES: GroupTone[] = [
  {
    marker: 'bg-rose-500',
    label: 'text-rose-700 dark:text-rose-300',
    idle: 'border-rose-200/90 bg-rose-50/70 text-rose-900 hover:bg-rose-100/80 dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-rose-200 dark:hover:bg-rose-900/40',
    active: 'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500 dark:text-white',
  },
  {
    marker: 'bg-cyan-500',
    label: 'text-cyan-700 dark:text-cyan-300',
    idle: 'border-cyan-200/90 bg-cyan-50/70 text-cyan-900 hover:bg-cyan-100/80 dark:border-cyan-900/70 dark:bg-cyan-950/30 dark:text-cyan-200 dark:hover:bg-cyan-900/40',
    active: 'border-cyan-600 bg-cyan-600 text-white dark:border-cyan-500 dark:bg-cyan-500 dark:text-white',
  },
  {
    marker: 'bg-slate-500',
    label: 'text-slate-700 dark:text-slate-300',
    idle: 'border-border bg-secondary/60 text-foreground hover:bg-secondary',
    active: 'border-primary bg-primary text-primary-foreground',
  },
];

export function getGroupTone(groupName: string, index = 0): GroupTone {
  return TONE_MAP[groupName] ?? FALLBACK_TONES[index % FALLBACK_TONES.length];
}

export function groupTagsByCategory(tags: ProgramTag[]): Array<{ name: string; items: ProgramTag[] }> {
  const map = new Map<string, ProgramTag[]>();
  tags.forEach((tag) => {
    const groupName = tag.group?.trim() || 'Tag Lainnya';
    const existing = map.get(groupName);
    if (existing) existing.push(tag);
    else map.set(groupName, [tag]);
  });
  return Array.from(map.entries()).map(([name, items]) => ({ name, items }));
}

interface CategoryFilterContentProps {
  selectedCategory: string | null;
  selectedMode: string | null;
  onToggleCategory: (category: string) => void;
  onToggleMode: (mode: string) => void;
  compact?: boolean;
}

export function CategoryFilterContent({
  selectedCategory,
  selectedMode,
  onToggleCategory,
  onToggleMode,
  compact = false,
}: CategoryFilterContentProps) {
  const typeTone = getGroupTone('Tipe Program');
  const modeTone = getGroupTone('Mode Belajar');
  const btnHeight = compact ? 'min-h-8 px-2.5 text-xs' : 'min-h-10 px-3 text-xs';

  return (
    <div className="space-y-3.5">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className={`size-2 rounded-[2px] ${typeTone.marker}`} aria-hidden="true" />
          <span className={`text-xs font-semibold ${typeTone.label}`}>Tipe Program</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_OPTIONS.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onToggleCategory(category)}
                className={`${btnHeight} whitespace-nowrap rounded-lg border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active ? typeTone.active : typeTone.idle
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-border/70" />

      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className={`size-2 rounded-[2px] ${modeTone.marker}`} aria-hidden="true" />
          <span className={`text-xs font-semibold ${modeTone.label}`}>Mode Belajar</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MODE_OPTIONS.map((mode) => {
            const active = selectedMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onToggleMode(mode)}
                className={`${btnHeight} whitespace-nowrap rounded-lg border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active ? modeTone.active : modeTone.idle
                }`}
              >
                {mode}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface TagFilterContentProps {
  tags: ProgramTag[];
  selectedTag: string | null;
  onSelectTag: (code: string | null) => void;
  compact?: boolean;
}

export function TagFilterContent({
  tags,
  selectedTag,
  onSelectTag,
  compact = false,
}: TagFilterContentProps) {
  const groups = groupTagsByCategory(tags);
  const btnHeight = compact ? 'min-h-8 px-2.5 text-xs' : 'min-h-10 px-3 text-xs';

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectTag(null)}
          className={`${btnHeight} whitespace-nowrap rounded-lg border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            selectedTag === null
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-muted-foreground hover:text-foreground'
          }`}
        >
          Semua Tag
        </button>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {groups.length} kelompok · {tags.length} tag
        </span>
      </div>

      {groups.map((group, groupIdx) => {
        const tone = getGroupTone(group.name, groupIdx);
        return (
          <div key={group.name} className="border-t border-border/60 pt-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`size-2 rounded-[2px] ${tone.marker}`} aria-hidden="true" />
                <span className={`text-xs font-semibold ${tone.label}`}>{group.name}</span>
              </div>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {group.items.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {group.items.map((item) => {
                const active = selectedTag === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => onSelectTag(active ? null : item.code)}
                    className={`${btnHeight} whitespace-nowrap rounded-lg border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active ? tone.active : tone.idle
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
