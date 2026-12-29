'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Trophy,
  Download,
  Search,
  RefreshCw,
  Medal,
  Users,
  TrendingUp,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { apiService } from '@/lib/api';

interface ScoreboardRow {
  rank: number;
  attempt_id: number;
  user_id?: number;
  student_name: string;
  student_email: string;
  raw_score: number;
  final_score: number;
  theta_estimate: number | null;
  passed: boolean;
  is_published: boolean;
  tab_switch_count: number;
  proctor_status: string;
  submitted_at?: string | null;
}

export default function MonitorAssessmentResultsView() {
  const [packages, setPackages] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [rows, setRows] = useState<ScoreboardRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchPackages = async () => {
    try {
      const res = await apiService.assessment.getBlueprints({ per_page: 50 });
      const list = Array.isArray(res?.data) ? res.data : [];
      setPackages(list);
      if (list.length > 0 && !selectedPackageId) {
        setSelectedPackageId(list[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch packages', err);
    }
  };

  const fetchResults = useCallback(async () => {
    if (!selectedPackageId) return;
    setIsLoading(true);
    try {
      const res = await apiService.assessment.getAssessmentResults(selectedPackageId, {
        search: search.trim() || undefined,
      });
      const rawData = res?.data;
      const list: any[] = Array.isArray(rawData) ? rawData : rawData?.scoreboard || [];
      const sorted = [...list].sort((a, b) => Number(b.final_score ?? b.scaled_score ?? 0) - Number(a.final_score ?? a.scaled_score ?? 0));
      setRows(
        sorted.map((item, idx) => ({
          rank: idx + 1,
          attempt_id: item.attempt_id,
          user_id: item.user_id ?? item.student_id,
          student_name: item.student_name || 'Siswa',
          student_email: item.student_email || '',
          raw_score: Number(item.raw_score ?? 0),
          final_score: Number(item.final_score ?? item.scaled_score ?? item.score_total ?? 0),
          theta_estimate: item.theta_estimate !== undefined && item.theta_estimate !== null ? Number(item.theta_estimate) : null,
          passed: Boolean(item.passed),
          is_published: Boolean(item.is_published),
          tab_switch_count: Number(item.tab_switch_count ?? 0),
          proctor_status: item.proctor_status || item.status || 'completed',
          submitted_at: item.submitted_at,
        }))
      );
    } catch (err) {
      console.error('Failed to fetch assessment results', err);
      setRows([]);
    } finally {
      setIsLoading(false);
    }
  }, [selectedPackageId, search]);

  useEffect(() => {
    void fetchPackages();
  }, []);

  useEffect(() => {
    if (selectedPackageId) void fetchResults();
  }, [selectedPackageId, fetchResults]);

  const filtered = rows.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return r.student_name.toLowerCase().includes(q) || r.student_email.toLowerCase().includes(q);
  });

  const avgScore = filtered.length ? Math.round((filtered.reduce((s, r) => s + r.final_score, 0) / filtered.length) * 10) / 10 : 0;
  const maxScore = filtered.length ? Math.max(...filtered.map((r) => r.final_score)) : 0;
  const publishedCount = filtered.filter((r) => r.is_published).length;

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-chart-4/15 text-chart-4">
            <Trophy className="size-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">Rekapitulasi Nilai &amp; Scoreboard</h1>
            <p className="text-xs text-muted-foreground">
              Menampilkan Raw Score, Final Score hasil kalibrasi IRT/CTT, nilai Theta, status publikasi, dan log tab-switch.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchResults} disabled={isLoading} className="text-xs h-9 gap-1.5">
            <RefreshCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          {selectedPackageId && (
            <Button asChild size="sm" className="text-xs h-9 gap-1.5 bg-chart-2 text-white hover:bg-chart-2/90">
              <a href={`/api/v1/assessment/results/${selectedPackageId}/export-csv`} download>
                <Download className="size-3.5" /> Ekspor CSV
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Selector & Stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground mb-1.5">Paket Blueprint</div>
          <select
            value={selectedPackageId ?? ''}
            onChange={(e) => setSelectedPackageId(Number(e.target.value))}
            className="w-full h-9 px-2.5 rounded-md text-xs bg-background border border-input text-foreground font-medium"
          >
            {packages.map((pkg) => (
              <option key={pkg.id} value={pkg.id}>{pkg.name}</option>
            ))}
          </select>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-muted-foreground">Total Peserta</div>
            <div className="text-2xl font-bold tabular-nums text-foreground mt-1">{filtered.length}</div>
          </div>
          <Users className="size-7 text-chart-3/50" />
        </div>
        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-muted-foreground">Rata-rata / Tertinggi</div>
            <div className="text-2xl font-bold tabular-nums text-foreground mt-1">
              {avgScore} <span className="text-sm font-medium text-muted-foreground">/ {maxScore}</span>
            </div>
          </div>
          <TrendingUp className="size-7 text-chart-2/50" />
        </div>
        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-muted-foreground">Status Publikasi</div>
            <div className="text-2xl font-bold tabular-nums text-foreground mt-1">
              {publishedCount} <span className="text-sm font-medium text-muted-foreground">/ {filtered.length}</span>
            </div>
          </div>
          <Medal className="size-7 text-chart-4/50" />
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input placeholder="Cari nama atau email peserta..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9 text-xs bg-card" />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted text-muted-foreground uppercase text-[10px] tracking-wider border-b border-border">
              <tr>
                <th className="px-4 py-3 text-center">Rank</th>
                <th className="px-4 py-3">Peserta</th>
                <th className="px-4 py-3">Raw Score</th>
                <th className="px-4 py-3">Final Score</th>
                <th className="px-4 py-3">Theta (θ)</th>
                <th className="px-4 py-3">Tab Switch</th>
                <th className="px-4 py-3">Publikasi</th>
                <th className="px-4 py-3">Submit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">Memuat hasil…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">Belum ada hasil ujian pada paket ini.</td></tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.attempt_id} className="hover:bg-muted/40">
                    <td className="px-4 py-3 text-center font-bold tabular-nums">#{item.rank}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{item.student_name}</div>
                      <div className="text-[11px] text-muted-foreground">{item.student_email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-foreground">{item.raw_score}</td>
                    <td className="px-4 py-3 font-mono font-bold text-chart-3 tabular-nums">{item.final_score}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-muted-foreground">
                      {item.theta_estimate !== null ? item.theta_estimate.toFixed(2) : '—'}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className={item.tab_switch_count > 0 ? 'font-semibold text-destructive' : 'text-muted-foreground'}>
                        {item.tab_switch_count}x
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {item.is_published ? (
                        <Badge variant="outline" className="text-[10px] border-chart-2/30 bg-chart-2/10 text-chart-2 gap-1">
                          <CheckCircle2 className="size-3" /> Rilis
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] border-chart-4/30 bg-chart-4/10 text-chart-4 gap-1">
                          <Clock className="size-3" /> Pending
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap tabular-nums">
                      {item.submitted_at ? new Date(item.submitted_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
