'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Loader2, Search, Square } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  groupLearningTopics,
  type AdminMentorItem,
  type LearningTopicItem,
  type MentorBranchItem,
} from './utils';

interface MentorCandidate {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  branch_id?: number | null;
  branch?: { id: number; name: string; code?: string } | null;
  roles: Array<{ id: number; name: string }>;
}

export interface MentorFormPayload {
  user_id?: number;
  branch_id?: number | null;
  topic_ids: number[];
  bio: string;
  experience_years: number;
  cv_url: string | null;
  employment_type: string;
  phone?: string | null;
  is_active: boolean;
}

interface MentorFormProps {
  initialData?: AdminMentorItem | null;
  topics: LearningTopicItem[];
  branches: MentorBranchItem[];
  isBranchScoped?: boolean;
  lockedBranchId?: number | null;
  onSubmit: (data: MentorFormPayload) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
}

export function MentorForm({
  initialData,
  topics,
  branches,
  isBranchScoped = false,
  lockedBranchId = null,
  onSubmit,
  onCancel,
  isLoading,
}: MentorFormProps) {
  const [candidates, setCandidates] = useState<MentorCandidate[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(!initialData);

  const [selectedUserId, setSelectedUserId] = useState(
    initialData?.user_id ? String(initialData.user_id) : ''
  );
  const [email, setEmail] = useState(initialData?.email || initialData?.user?.email || '');
  const [phone, setPhone] = useState(initialData?.phone || initialData?.user?.phone || '');
  const [branchId, setBranchId] = useState(
    isBranchScoped && lockedBranchId
      ? String(lockedBranchId)
      : initialData?.branch_id
        ? String(initialData.branch_id)
        : branches[0]?.id
          ? String(branches[0].id)
          : ''
  );
  const [employmentType, setEmploymentType] = useState(
    initialData?.employment_type || 'mentor_harian'
  );
  const [selectedTopicIds, setSelectedTopicIds] = useState<number[]>(
    Array.isArray(initialData?.topic_ids) ? initialData.topic_ids.filter((id) => id > 0) : []
  );
  const [topicSearch, setTopicSearch] = useState('');
  const [experienceYears, setExperienceYears] = useState<number>(
    initialData?.experience_years ?? 1
  );
  const [bio, setBio] = useState(initialData?.bio || '');
  const [cvUrl, setCvUrl] = useState(initialData?.cv_url || '');
  const [isActive, setIsActive] = useState(initialData?.is_active ?? true);

  useEffect(() => {
    if (initialData) {
      setLoadingCandidates(false);
      return;
    }
    let active = true;
    setLoadingCandidates(true);
    apiClient.learning.mentors
      .candidates()
      .then((res) => {
        if (!active) return;
        setCandidates(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        console.error('Failed to load mentor candidates:', err);
      })
      .finally(() => {
        if (active) setLoadingCandidates(false);
      });
    return () => {
      active = false;
    };
  }, [initialData]);

  useEffect(() => {
    if (initialData || !selectedUserId) return;
    const found = candidates.find((u) => String(u.id) === selectedUserId);
    if (found) {
      setEmail(found.email || '');
      setPhone(found.phone || '');
      if (!isBranchScoped && found.branch_id) {
        setBranchId(String(found.branch_id));
      }
    }
  }, [selectedUserId, candidates, initialData, isBranchScoped]);

  const filteredTopics = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    const activeTopics = topics.filter((t) => t.is_active !== false);
    if (!q) return activeTopics;
    return activeTopics.filter((t) =>
      `${t.name} ${t.group || ''} ${t.code}`.toLowerCase().includes(q)
    );
  }, [topics, topicSearch]);

  const groupedTopics = useMemo(() => groupLearningTopics(filteredTopics), [filteredTopics]);

  const toggleTopic = (topicId: number) => {
    setSelectedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  const selectedTopicItems = useMemo(
    () => topics.filter((t) => selectedTopicIds.includes(t.id)),
    [topics, selectedTopicIds]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: MentorFormPayload = {
      topic_ids: selectedTopicIds,
      bio: bio.trim(),
      experience_years: Math.max(0, Number(experienceYears) || 0),
      cv_url: cvUrl.trim() || null,
      employment_type: employmentType,
      phone: phone.trim() || null,
      is_active: isActive,
      branch_id: isBranchScoped && lockedBranchId ? lockedBranchId : branchId ? Number(branchId) : null,
    };
    if (!initialData && selectedUserId) {
      payload.user_id = Number(selectedUserId);
    }
    await onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Nama / Kandidat */}
      <div className="space-y-1.5">
        <Label htmlFor="mentor-user">Nama Mentor</Label>
        {initialData ? (
          <Input
            id="mentor-user"
            value={initialData.name || initialData.user?.name || ''}
            readOnly
            className="bg-muted/50 text-foreground"
          />
        ) : (
          <Select
            value={selectedUserId}
            onValueChange={setSelectedUserId}
            disabled={loadingCandidates}
          >
            <SelectTrigger id="mentor-user" className="bg-background">
              <SelectValue
                placeholder={loadingCandidates ? 'Memuat kandidat...' : 'Pilih akun user'}
              />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground">
              {candidates.length === 0 ? (
                <SelectItem value="none" disabled>
                  Tidak ada user tersedia
                </SelectItem>
              ) : (
                candidates.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>
                    {u.name} — {u.email}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Email & WhatsApp */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="mentor-email">Email</Label>
          <Input
            id="mentor-email"
            type="email"
            value={email}
            readOnly
            placeholder="otomatis dari akun user"
            className="bg-muted/50 text-foreground"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mentor-phone">WhatsApp</Label>
          <Input
            id="mentor-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0812xxxxxxxx"
            className="bg-background"
          />
        </div>
      </div>

      {/* Cabang & Tipe Mentor */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="mentor-branch">Cabang / Branch</Label>
          <Select
            value={branchId}
            onValueChange={setBranchId}
            disabled={isBranchScoped}
          >
            <SelectTrigger id="mentor-branch" className="bg-background">
              <SelectValue placeholder="Pilih cabang" />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground">
              {branches.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isBranchScoped && (
            <p className="text-[11px] text-muted-foreground">
              Terkunci sesuai cabang akun pengelola Anda.
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mentor-type">Jenis Mentor</Label>
          <Select value={employmentType} onValueChange={setEmploymentType}>
            <SelectTrigger id="mentor-type" className="bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground">
              <SelectItem value="mentor_utama">Mentor Utama</SelectItem>
              <SelectItem value="mentor_harian">Mentor Harian</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Learning Topic Checkboxes (from Materials -> Learning Topic) */}
      <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Label className="text-sm font-semibold text-foreground">
              Learning Topic (Pilih dengan Checkbox)
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Diambil dari menu <strong>Materials → Learning Topic</strong>.
            </p>
          </div>
          <Badge variant="outline" className="border-chart-2/35 bg-chart-2/10 text-[11px] text-chart-2">
            {selectedTopicIds.length} dipilih
          </Badge>
        </div>

        {selectedTopicItems.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {selectedTopicItems.map((t) => (
              <Badge
                key={t.id}
                variant="outline"
                className="cursor-pointer border-primary/35 bg-primary/10 text-[11px] text-primary hover:bg-primary/20"
                onClick={() => toggleTopic(t.id)}
              >
                {t.name} ×
              </Badge>
            ))}
          </div>
        )}

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={topicSearch}
            onChange={(e) => setTopicSearch(e.target.value)}
            placeholder="Cari Learning Topic..."
            className="h-9 bg-background pl-8 text-xs"
          />
        </div>

        <div className="max-h-52 space-y-3 overflow-y-auto pr-1">
          {groupedTopics.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              Tidak ada Learning Topic yang cocok.
            </p>
          ) : (
            groupedTopics.map(({ group, items }) => (
              <div key={group} className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group}
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {items.map((topic) => {
                    const checked = selectedTopicIds.includes(topic.id);
                    return (
                      <label
                        key={topic.id}
                        className={cn(
                          'flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors',
                          checked
                            ? 'border-primary/45 bg-primary/10 text-foreground'
                            : 'border-border bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTopic(topic.id)}
                          className="sr-only"
                        />
                        {checked ? (
                          <CheckSquare className="size-4 shrink-0 text-primary" />
                        ) : (
                          <Square className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate font-medium">{topic.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Pengalaman & Lampiran CV (admin-only) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="mentor-exp">Pengalaman (Tahun)</Label>
          <Input
            id="mentor-exp"
            type="number"
            min={0}
            value={experienceYears}
            onChange={(e) => setExperienceYears(Number(e.target.value))}
            className="bg-background"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="mentor-cv">Lampiran CV (URL Dokumen · Khusus Admin)</Label>
          <Input
            id="mentor-cv"
            type="url"
            value={cvUrl}
            onChange={(e) => setCvUrl(e.target.value)}
            placeholder="https://drive.google.com/..."
            className="bg-background"
          />
        </div>
      </div>

      {/* Deskripsi Pribadi / Bio */}
      <div className="space-y-1.5">
        <Label htmlFor="mentor-bio">Deskripsi Pribadi (Bio)</Label>
        <textarea
          id="mentor-bio"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Ringkasan latar belakang mengajar mentor..."
          className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
        />
      </div>

      {/* Status Aktif / Tidak Aktif */}
      <div className="space-y-1.5">
        <Label>Status Mentor</Label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setIsActive(true)}
            className={cn(
              'rounded-xl border px-3 py-2.5 text-left text-xs transition-colors',
              isActive
                ? 'border-chart-3/50 bg-chart-3/10 text-chart-3'
                : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
            )}
          >
            <p className="font-semibold">Aktif</p>
            <p className="mt-0.5 text-[11px] opacity-80">Tampil di pencarian mentor</p>
          </button>
          <button
            type="button"
            onClick={() => setIsActive(false)}
            className={cn(
              'rounded-xl border px-3 py-2.5 text-left text-xs transition-colors',
              !isActive
                ? 'border-destructive/45 bg-destructive/10 text-destructive'
                : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
            )}
          >
            <p className="font-semibold">Tidak Aktif</p>
            <p className="mt-0.5 text-[11px] opacity-80">Disembunyikan dari pencarian</p>
          </button>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} className="w-full sm:w-auto">
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isLoading || (!initialData && !selectedUserId) || selectedTopicIds.length === 0}
          className="w-full bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Menyimpan...
            </>
          ) : (
            'Simpan Mentor'
          )}
        </Button>
      </div>
    </form>
  );
}
