'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  CheckSquare,
  Clock,
  CreditCard,
  Edit3,
  ExternalLink,
  FileText,
  GraduationCap,
  Landmark,
  Loader2,
  Mail,
  MessageCircle,
  Power,
  Save,
  Search,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/utils';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';
import {
  buildWhatsappUrl,
  formatDate,
  formatRupiah,
  getEmploymentTypeLabel,
  getInitials,
  getMentorStatusMeta,
  groupLearningTopics,
  isSuperAdminUser,
  type AdminMentorItem,
  type LearningTopicItem,
  type MentorBranchItem,
} from '@/components/admin/views/Mentors/utils';

function getWithdrawalStatusBadge(status?: string) {
  const lower = String(status || '').toLowerCase();
  if (lower === 'completed' || lower === 'approved') {
    return { label: 'Selesai', className: 'border-chart-3/40 bg-chart-3/10 text-chart-3' };
  }
  if (lower === 'rejected') {
    return { label: 'Ditolak', className: 'border-destructive/35 bg-destructive/10 text-destructive' };
  }
  return { label: 'Menunggu', className: 'border-chart-4/45 bg-chart-4/10 text-chart-4' };
}

function getSourceLabel(source?: string) {
  if (source === 'wallet_withdraw') return 'Tarik Honor (Saldo Wallet)';
  if (source === 'settings') return 'Menu Pengaturan';
  return 'Data Keuangan';
}

function AdminMentorProfileContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const authUser = useAuthStore((state) => state.user);
  const mentorId = Number(params?.id);

  const isBranchScoped = Boolean(
    authUser && !isSuperAdminUser(authUser.roles) && authUser.branch_id
  );
  const canManage = useAuthStore(
    (state) =>
      state.hasPermission('manage_learning_content') ||
      state.hasPermission('manage_students') ||
      isSuperAdminUser(state.user?.roles)
  );

  const [mentor, setMentor] = useState<AdminMentorItem | null>(null);
  const [topics, setTopics] = useState<LearningTopicItem[]>([]);
  const [branches, setBranches] = useState<MentorBranchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit mode
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [phone, setPhone] = useState('');
  const [branchId, setBranchId] = useState('');
  const [employmentType, setEmploymentType] = useState('mentor_harian');
  const [selectedTopicIds, setSelectedTopicIds] = useState<number[]>([]);
  const [topicSearch, setTopicSearch] = useState('');
  const [experienceYears, setExperienceYears] = useState(0);
  const [bio, setBio] = useState('');
  const [cvUrl, setCvUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  const hydrateForm = useCallback((data: AdminMentorItem) => {
    setPhone(data.phone || '');
    setBranchId(data.branch_id ? String(data.branch_id) : '');
    setEmploymentType(data.employment_type || 'mentor_harian');
    setSelectedTopicIds(Array.isArray(data.topic_ids) ? data.topic_ids.filter((id) => id > 0) : []);
    setExperienceYears(Number(data.experience_years || 0));
    setBio(data.bio || '');
    setCvUrl(data.cv_url || '');
    setIsActive(Boolean(data.is_active));
  }, []);

  const loadDetail = useCallback(async () => {
    if (!mentorId || Number.isNaN(mentorId)) {
      setError('ID mentor tidak valid.');
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const [mentorRes, topicsRes, branchesRes] = await Promise.all([
        apiClient.learning.mentors.get(mentorId),
        apiClient.learning.topics.list({ include_inactive: false }).catch(() => null),
        apiClient.admin.branches.list().catch(() => null),
      ]);
      const data = mentorRes.data as AdminMentorItem;
      setMentor(data);
      hydrateForm(data);
      if (topicsRes?.data && Array.isArray(topicsRes.data)) setTopics(topicsRes.data);
      if (branchesRes?.data && Array.isArray(branchesRes.data)) {
        setBranches(branchesRes.data as MentorBranchItem[]);
      }
    } catch (err: any) {
      setError(getErrorMessage(err, 'Profil mentor gagal dimuat.'));
    } finally {
      setLoading(false);
    }
  }, [mentorId, hydrateForm]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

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

  const handleSave = async () => {
    if (!mentor) return;
    try {
      setSaving(true);
      const res = await apiClient.learning.mentors.update(mentor.id, {
        phone: phone.trim() || null,
        branch_id: isBranchScoped ? mentor.branch_id : branchId ? Number(branchId) : mentor.branch_id,
        employment_type: employmentType,
        topic_ids: selectedTopicIds,
        experience_years: Math.max(0, Number(experienceYears) || 0),
        bio: bio.trim(),
        cv_url: cvUrl.trim() || null,
        is_active: isActive,
      });
      if (res.data) {
        setMentor((prev) => ({ ...(prev || res.data), ...res.data }));
        hydrateForm(res.data);
      } else {
        await loadDetail();
      }
      setIsEditing(false);
      alertActions.success('Profil mentor disimpan', 'Perubahan profil mentor berhasil diperbarui.');
    } catch (err: any) {
      alertActions.error('Gagal menyimpan', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!mentor) return;
    const nextActive = !mentor.is_active;
    try {
      setUpdatingStatus(true);
      const res = await apiClient.learning.mentors.updateStatus(mentor.id, nextActive);
      if (res.data) {
        setMentor((prev) => ({ ...(prev || res.data), ...res.data }));
        setIsActive(Boolean(res.data.is_active));
      } else {
        await loadDetail();
      }
      alertActions.success(
        nextActive ? 'Mentor diaktifkan' : 'Mentor dinonaktifkan',
        nextActive
          ? `${mentor.name} kembali muncul di pencarian mentor.`
          : `${mentor.name} disembunyikan dari pencarian mentor.`
      );
    } catch (err: any) {
      alertActions.error('Gagal mengubah status', getErrorMessage(err));
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background py-20">
        <PageLoader text="Memuat profil mentor..." />
      </div>
    );
  }

  if (error || !mentor) {
    return (
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-4 px-4 text-center">
        <GraduationCap className="size-12 text-muted-foreground" />
        <h1 className="text-xl font-semibold text-foreground">Profil Mentor Tidak Ditemukan</h1>
        <p className="text-sm text-muted-foreground">{error || 'Data tidak tersedia.'}</p>
        <Button asChild variant="outline">
          <Link href="/admin">
            <ArrowLeft className="mr-2 size-4" />
            Kembali ke Admin
          </Link>
        </Button>
      </div>
    );
  }

  const statusMeta = getMentorStatusMeta(mentor.is_active);
  const waUrl = buildWhatsappUrl(mentor.phone);
  const channels = mentor.withdrawal_channels || [];
  const withdrawals = mentor.recent_withdrawals || [];
  const sessions = mentor.recent_sessions || [];

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* Top Bar */}
      <div className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => router.push('/admin')}
              className="h-9 px-2.5 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="mr-1.5 size-4" />
              Kembali
            </Button>
            <div className="h-5 w-px bg-border" />
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" />
              <span>Halaman Khusus Admin · Data Internal Mentor</span>
            </div>
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={updatingStatus}
                onClick={() => void handleToggleStatus()}
                className={cn(
                  'h-9 text-xs',
                  mentor.is_active
                    ? 'border-destructive/35 text-destructive hover:bg-destructive/10'
                    : 'border-chart-3/40 text-chart-3 hover:bg-chart-3/10'
                )}
              >
                {updatingStatus ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Power className="mr-1.5 size-3.5" />
                )}
                {mentor.is_active ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
              {isEditing ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={() => {
                      hydrateForm(mentor);
                      setIsEditing(false);
                    }}
                    className="h-9 text-xs"
                  >
                    <X className="mr-1.5 size-3.5" />
                    Batal
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="h-9 bg-primary text-xs text-primary-foreground hover:bg-primary/90"
                  >
                    {saving ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <Save className="mr-1.5 size-3.5" />
                    )}
                    Simpan
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="h-9 bg-primary text-xs text-primary-foreground hover:bg-primary/90"
                >
                  <Edit3 className="mr-1.5 size-3.5" />
                  Edit Profil Mentor
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Identity Hero Card */}
        <Card className="border-border bg-card">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-chart-2/35 bg-chart-2/10 text-xl font-bold text-chart-2">
                  {getInitials(mentor.name)}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                      {mentor.name}
                    </h1>
                    <Badge variant="outline" className={statusMeta.badgeClass}>
                      {statusMeta.label}
                    </Badge>
                    <Badge variant="outline" className="border-primary/35 bg-primary/10 text-primary">
                      {getEmploymentTypeLabel(mentor.employment_type)}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{statusMeta.description}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="size-3.5" />
                      {mentor.email || '-'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="size-3.5" />
                      {mentor.branch?.name || '-'}
                    </span>
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-medium text-chart-3 hover:underline"
                      >
                        <MessageCircle className="size-3.5" />
                        {mentor.phone}
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <MessageCircle className="size-3.5" />
                        Belum ada WhatsApp
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0 text-xs">
                <Link href={`/admin/users/${mentor.user_id}`}>
                  Lihat Akun User
                  <ExternalLink className="ml-1.5 size-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Visibility Notice */}
        <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs text-foreground">
          <strong>Visibilitas Data Mentor:</strong> <strong>Learning Topic</strong>,{' '}
          <strong>Deskripsi Pribadi</strong>, dan <strong>Pengalaman</strong> dapat tampil di publik
          (misalnya sebagai pilihan mentor pada penjadwalan Program). Hanya{' '}
          <strong>Lampiran CV</strong> dan <strong>Withdrawal Channel</strong> yang bersifat khusus
          Admin.
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Column (2/3): Deskripsi, Pengalaman, CV, Learning Topic */}
          <div className="space-y-6 lg:col-span-2">
            {/* Learning Topic Card */}
            <Card className="border-border bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <GraduationCap className="size-4 text-chart-2" />
                  Learning Topic
                </CardTitle>
                <CardDescription className="text-xs">
                  Daftar topik mengajar yang ditetapkan admin dari menu Materials → Learning Topic.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={topicSearch}
                        onChange={(e) => setTopicSearch(e.target.value)}
                        placeholder="Cari Learning Topic..."
                        className="h-9 bg-background pl-9 text-xs"
                      />
                    </div>
                    <div className="max-h-60 space-y-3 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3">
                      {groupedTopics.map(({ group, items }) => (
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
                                      : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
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
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(mentor.learning_topics || []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">Belum ada Learning Topic dipilih.</p>
                    ) : (
                      mentor.learning_topics.map((topic) => (
                        <Badge
                          key={topic.id}
                          variant="outline"
                          className="border-chart-2/35 bg-chart-2/10 px-3 py-1 text-xs font-medium text-chart-2"
                        >
                          {topic.name}
                        </Badge>
                      ))
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Deskripsi Pribadi, Pengalaman, Lampiran CV (ADMIN ONLY) */}
            <Card className="border-border bg-card">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <FileText className="size-4 text-primary" />
                      Profil Profesional Mentor
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Deskripsi pribadi dan pengalaman tampil di publik/penjadwalan program;
                      lampiran CV khusus Admin.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {isEditing ? (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="mp-exp">Pengalaman (Tahun)</Label>
                        <Input
                          id="mp-exp"
                          type="number"
                          min={0}
                          value={experienceYears}
                          onChange={(e) => setExperienceYears(Number(e.target.value))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="mp-phone">WhatsApp</Label>
                        <Input
                          id="mp-phone"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0812xxxxxxxx"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Cabang / Branch</Label>
                        <Select
                          value={branchId}
                          onValueChange={setBranchId}
                          disabled={isBranchScoped}
                        >
                          <SelectTrigger className="bg-background">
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
                      </div>
                      <div className="space-y-1.5">
                        <Label>Jenis Mentor</Label>
                        <Select value={employmentType} onValueChange={setEmploymentType}>
                          <SelectTrigger className="bg-background">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="border-border bg-popover text-popover-foreground">
                            <SelectItem value="mentor_utama">Mentor Utama</SelectItem>
                            <SelectItem value="mentor_harian">Mentor Harian</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mp-bio">Deskripsi Pribadi</Label>
                      <textarea
                        id="mp-bio"
                        rows={4}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                        placeholder="Latar belakang pendidikan, gaya mengajar, dan pencapaian mentor..."
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mp-cv">Lampiran CV (URL Dokumen)</Label>
                      <Input
                        id="mp-cv"
                        type="url"
                        value={cvUrl}
                        onChange={(e) => setCvUrl(e.target.value)}
                        placeholder="https://drive.google.com/file/d/..."
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Status Mengajar</Label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setIsActive(true)}
                          className={cn(
                            'rounded-xl border px-3 py-2 text-left text-xs transition-colors',
                            isActive
                              ? 'border-chart-3/50 bg-chart-3/10 text-chart-3'
                              : 'border-border bg-background text-muted-foreground'
                          )}
                        >
                          <p className="font-semibold">Aktif</p>
                          <p className="text-[11px] opacity-80">Muncul di pencarian mentor</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsActive(false)}
                          className={cn(
                            'rounded-xl border px-3 py-2 text-left text-xs transition-colors',
                            !isActive
                              ? 'border-destructive/45 bg-destructive/10 text-destructive'
                              : 'border-border bg-background text-muted-foreground'
                          )}
                        >
                          <p className="font-semibold">Tidak Aktif</p>
                          <p className="text-[11px] opacity-80">Tidak tampil di pencarian mentor</p>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">Deskripsi Pribadi</p>
                      <p className="rounded-xl border border-border bg-muted/25 p-3.5 text-sm leading-relaxed text-foreground">
                        {mentor.bio || 'Belum ada deskripsi pribadi yang diisi.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                        <p className="text-xs font-medium text-muted-foreground">Pengalaman</p>
                        <p className="mt-1 flex items-center gap-2 text-lg font-bold text-foreground">
                          <Clock className="size-4 text-primary" />
                          {mentor.experience_years || 0} Tahun
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                        <p className="text-xs font-medium text-muted-foreground">Lampiran CV</p>
                        {mentor.cv_url ? (
                          <a
                            href={mentor.cv_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                          >
                            <FileText className="size-4" />
                            Buka Dokumen CV
                            <ExternalLink className="size-3.5" />
                          </a>
                        ) : (
                          <p className="mt-1.5 text-sm text-muted-foreground">Belum dilampirkan</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Session Logs */}
            {sessions.length > 0 && (
              <Card className="border-border bg-card">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Riwayat Sesi Mengajar Terakhir</CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-border/60 p-0">
                  {sessions.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-foreground">{s.topic}</p>
                        <p className="text-muted-foreground">
                          {formatDate(s.created_at)} · {s.duration_minutes || 0} menit
                        </p>
                      </div>
                      <span className="font-semibold text-foreground">
                        {formatRupiah(s.honor_amount)}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column (1/3): Withdrawal Channel (ADMIN ONLY · from Finance / Wallet / Settings) */}
          <div className="space-y-6">
            <Card className="border-primary/25 bg-card">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Landmark className="size-4 text-primary" />
                      Withdrawal Channel
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs">
                      Diambil dari data keuangan (diisi mentor melalui Saldo Wallet → Tarik Honor
                      atau menu Pengaturan).
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="shrink-0 border-primary/30 bg-primary/10 text-[10px] text-primary">
                    Admin Only
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {channels.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-center">
                    <CreditCard className="mx-auto mb-2 size-7 text-muted-foreground" />
                    <p className="text-xs font-medium text-foreground">
                      Belum ada rekening penarikan
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Mentor dapat mengisi rekening di menu <strong>Saldo Wallet → Tarik Honor</strong>{' '}
                      atau di <strong>Pengaturan</strong>.
                    </p>
                  </div>
                ) : (
                  channels.map((ch) => (
                    <div
                      key={`${ch.id}-${ch.bank_account_number}`}
                      className="rounded-xl border border-border bg-muted/25 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-foreground">{ch.bank_name}</span>
                        {ch.is_primary && (
                          <Badge variant="outline" className="border-chart-3/40 bg-chart-3/10 text-[10px] text-chart-3">
                            Utama
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1.5 font-mono text-sm font-semibold tracking-wide text-foreground">
                        {ch.bank_account_number}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">a.n. {ch.bank_account_name}</p>
                      <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
                        <span>{getSourceLabel(ch.source)}</span>
                        <span>{formatDate(ch.updated_at)}</span>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Recent Withdrawals from Finance */}
            <Card className="border-border bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Riwayat Tarik Honor</CardTitle>
                <CardDescription className="text-xs">
                  Mutasi pencairan honor terakhir di modul Keuangan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {withdrawals.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Belum ada pengajuan tarik honor.</p>
                ) : (
                  withdrawals.map((wd) => {
                    const badge = getWithdrawalStatusBadge(wd.status);
                    return (
                      <div
                        key={wd.id}
                        className="rounded-xl border border-border/80 bg-muted/15 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">
                            {formatRupiah(wd.amount)}
                          </span>
                          <Badge variant="outline" className={cn('text-[10px]', badge.className)}>
                            {badge.label}
                          </Badge>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {wd.bank_name} · {wd.bank_account_number}
                        </p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          {formatDate(wd.created_at)}
                        </p>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AdminMentorProfilePage() {
  return (
    <ProtectedRoute permissions={['manage_students', 'manage_learning_content', 'view_dashboard_learning']}>
      <AdminMentorProfileContent />
    </ProtectedRoute>
  );
}
