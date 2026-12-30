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
    marker: 'bg-chart-2',
    label: 'text-chart-2',
    idle: 'border-chart-2/30 bg-chart-2/10 text-foreground hover:bg-chart-2/15',
    active: 'border-chart-2 bg-chart-2 text-primary-foreground',
  },
  'Mode Belajar': {
    marker: 'bg-chart-3',
    label: 'text-chart-3',
    idle: 'border-chart-3/30 bg-chart-3/10 text-foreground hover:bg-chart-3/15',
    active: 'border-chart-3 bg-chart-3 text-primary-foreground',
  },
  'Akademik & Ujian': {
    marker: 'bg-chart-2',
    label: 'text-chart-2',
    idle: 'border-chart-2/30 bg-chart-2/10 text-foreground hover:bg-chart-2/15',
    active: 'border-chart-2 bg-chart-2 text-primary-foreground',
  },
  'Karier & ASN': {
    marker: 'bg-chart-4',
    label: 'text-chart-4',
    idle: 'border-chart-4/30 bg-chart-4/10 text-foreground hover:bg-chart-4/15',
    active: 'border-chart-4 bg-chart-4 text-primary-foreground',
  },
  'Bahasa & Global': {
    marker: 'bg-chart-5',
    label: 'text-chart-5',
    idle: 'border-chart-5/30 bg-chart-5/10 text-foreground hover:bg-chart-5/15',
    active: 'border-chart-5 bg-chart-5 text-primary-foreground',
  },
  'Sekolah & Kompetisi': {
    marker: 'bg-primary',
    label: 'text-primary',
    idle: 'border-primary/25 bg-primary/10 text-foreground hover:bg-primary/15',
    active: 'border-primary bg-primary text-primary-foreground',
  },
  'Format & Akses': {
    marker: 'bg-chart-3',
    label: 'text-chart-3',
    idle: 'border-chart-3/30 bg-chart-3/10 text-foreground hover:bg-chart-3/15',
    active: 'border-chart-3 bg-chart-3 text-primary-foreground',
  },
};

const FALLBACK_TONES: GroupTone[] = [
  {
    marker: 'bg-chart-2',
    label: 'text-chart-2',
    idle: 'border-chart-2/30 bg-chart-2/10 text-foreground hover:bg-chart-2/15',
    active: 'border-chart-2 bg-chart-2 text-primary-foreground',
  },
  {
    marker: 'bg-chart-3',
    label: 'text-chart-3',
    idle: 'border-chart-3/30 bg-chart-3/10 text-foreground hover:bg-chart-3/15',
    active: 'border-chart-3 bg-chart-3 text-primary-foreground',
  },
  {
    marker: 'bg-chart-4',
    label: 'text-chart-4',
    idle: 'border-chart-4/30 bg-chart-4/10 text-foreground hover:bg-chart-4/15',
    active: 'border-chart-4 bg-chart-4 text-primary-foreground',
  },
  {
    marker: 'bg-chart-5',
    label: 'text-chart-5',
    idle: 'border-chart-5/30 bg-chart-5/10 text-foreground hover:bg-chart-5/15',
    active: 'border-chart-5 bg-chart-5 text-primary-foreground',
  },
  {
    marker: 'bg-primary',
    label: 'text-primary',
    idle: 'border-primary/25 bg-primary/10 text-foreground hover:bg-primary/15',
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
