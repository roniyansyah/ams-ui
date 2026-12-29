'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  BrainCircuit,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  Sparkles,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { apiService } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';

interface ItemAnalysisData {
  question_id: number;
  section_id?: number;
  section_name: string;
  stem: string;
  difficulty_level?: string;
  p_value?: number;
  difficulty_b: number;
  discrimination_a: number;
  pseudo_guessing_c: number;
  ctt_weight?: number;
  fit_status: 'fit' | 'unfit' | 'dropped';
  is_dropped: boolean;
  drop_policy?: string | null;
  sample_size: number;
  distractor_efficiency?: Array<{
    key: string;
    count: number;
    percentage: number;
  }>;
}

export default function MonitorAnalysisView() {
  const [packages, setPackages] = useState<Array<{ id: number; name: string; irt_config?: any; results_published_at?: string | null }>>([]);
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [items, setItems] = useState<ItemAnalysisData[]>([]);
  const [summary, setSummary] = useState({
    total_items: 0,
    fit_count: 0,
    unfit_count: 0,
    dropped_count: 0,
    sample_size: 0,
    engine: 'irt',
    model: '2pl',
    output_scale: '0_100',
  });
  const [resultsPublishedAt, setResultsPublishedAt] = useState<string | null>(null);

  // Engine Controls
  const [engine, setEngine] = useState<'irt' | 'ctt'>('irt');
  const [model, setModel] = useState<'1pl' | '2pl' | '3pl' | 'proportional'>('2pl');
  const [outputScale, setOutputScale] = useState<'0_100' | '100_1000'>('100_1000');

  const [isLoading, setIsLoading] = useState(true);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [search, setSearch] = useState('');
  const [fitFilter, setFitFilter] = useState('all');

  // Drop Modal
  const [isDropModalOpen, setIsDropModalOpen] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<ItemAnalysisData | null>(null);
  const [dropPolicy, setDropPolicy] = useState<'exclude' | 'bonus_credit'>('exclude');
  const [dropReason, setDropReason] = useState('');
  const [isSubmittingDrop, setIsSubmittingDrop] = useState(false);

  const fetchPackages = async () => {
    try {
      const res = await apiService.assessment.getBlueprints({ per_page: 50 });
      const list = Array.isArray(res?.data) ? res.data : [];
      setPackages(list);
      if (list.length > 0 && !selectedPackageId) {
        setSelectedPackageId(list[0].id);
        if (list[0].irt_config) {
          setEngine(list[0].irt_config.engine || 'irt');
          setModel(list[0].irt_config.model || '2pl');
          setOutputScale(list[0].irt_config.output_scale || '100_1000');
        }
      }
    } catch (err) {
      console.error('Failed to fetch blueprint packages', err);
    }
  };

  const fetchAnalysis = useCallback(async () => {
    if (!selectedPackageId) return;
    setIsLoading(true);
    try {
      const res = await apiService.assessment.getItemAnalysis(selectedPackageId);
      if (res?.data) {
        setItems(res.data.items || []);
        if (res.data.summary) {
          setSummary((prev) => ({ ...prev, ...res.data.summary }));
          if (res.data.summary.engine) setEngine(res.data.summary.engine);
          if (res.data.summary.model) setModel(res.data.summary.model);
          if (res.data.summary.output_scale) setOutputScale(res.data.summary.output_scale);
        }
        setResultsPublishedAt(res.data.results_published_at || null);
      }
    } catch (err) {
      console.error('Failed to fetch item analysis', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedPackageId]);

  useEffect(() => {
    void fetchPackages();
  }, []);

  useEffect(() => {
    if (selectedPackageId) void fetchAnalysis();
  }, [selectedPackageId, fetchAnalysis]);

  const handleRunCalculation = async () => {
    if (!selectedPackageId) return;
    setIsCalculating(true);
    try {
      const effectiveModel = engine === 'ctt' ? 'proportional' : model === 'proportional' ? '2pl' : model;
      await apiService.assessment.calculateItemAnalysis(selectedPackageId, {
        engine,
        model: effectiveModel,
        output_scale: outputScale,
      });
      await fetchAnalysis();
      alertActions.success(
        'Kalkulasi Selesai',
        `Skor kohort diperbarui dengan ${engine.toUpperCase()} (${effectiveModel.toUpperCase()}) skala ${outputScale.replace('_', '–')}.`
      );
    } catch (err) {
      alertActions.error('Gagal Menghitung', getErrorMessage(err));
    } finally {
      setIsCalculating(false);
    }
  };

  const handlePublishResults = async () => {
    if (!selectedPackageId) return;
    setIsPublishing(true);
    try {
      const res = await apiService.assessment.publishResults(selectedPackageId);
      setResultsPublishedAt(res?.data?.published_at || new Date().toISOString());
      alertActions.success('Hasil Dipublikasikan', 'Nilai akhir resmi kini tampil di Portal Siswa.');
    } catch (err) {
      alertActions.error('Gagal Publikasi', getErrorMessage(err));
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDropQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPackageId || !selectedQuestion) return;
    setIsSubmittingDrop(true);
    try {
      await apiService.assessment.dropItemQuestion(selectedPackageId, {
        question_id: selectedQuestion.question_id,
        drop_policy: dropPolicy,
        reason: dropReason,
      });
      setIsDropModalOpen(false);
      setDropReason('');
      await fetchAnalysis();
      alertActions.success('Soal Dianulir', `Kebijakan "${dropPolicy}" diterapkan dan seluruh nilai siswa dihitung ulang.`);
    } catch (err) {
      alertActions.error('Gagal Menganulir', getErrorMessage(err));
    } finally {
      setIsSubmittingDrop(false);
    }
  };

  const filteredItems = items.filter((it) => {
    const matchSearch =
      String(it.stem || '').toLowerCase().includes(search.toLowerCase()) ||
      String(it.section_name || '').toLowerCase().includes(search.toLowerCase());
    const matchFit =
      fitFilter === 'all'
        ? true
        : fitFilter === 'dropped'
          ? it.is_dropped
          : it.fit_status === fitFilter && !it.is_dropped;
    return matchSearch && matchFit;
  });

  return (
    <div className="space-y-5 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-chart-3/15 text-chart-3">
            <BrainCircuit className="size-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground">
                Item Analytics &amp; IRT / CTT Engine
              </h1>
              <Badge variant="outline" className="text-[10px] border-chart-3/30 bg-chart-3/10 text-chart-3">
                {engine.toUpperCase()} · {model.toUpperCase()}
              </Badge>
              {resultsPublishedAt ? (
                <Badge variant="outline" className="text-[10px] border-chart-2/30 bg-chart-2/10 text-chart-2">
                  Hasil Sudah Rilis
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] border-chart-4/30 bg-chart-4/10 text-chart-4">
                  Draft / Menunggu Publish
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Kalibrasi Rasch 1PL, 2PL, 3PL, atau CTT Proportional, anulir soal (Drop &amp; Recalculate), lalu rilis nilai resmi ke siswa.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchAnalysis} disabled={isLoading} className="text-xs h-9 gap-1.5">
            <RefreshCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
          <Button size="sm" onClick={handleRunCalculation} disabled={isCalculating || !selectedPackageId} className="text-xs h-9 gap-1.5 bg-chart-3 text-white hover:bg-chart-3/90">
            <Sparkles className="size-3.5" />
            {isCalculating ? 'Mengkalkulasi…' : 'Hitung & Recalculate'}
          </Button>
          <Button size="sm" onClick={handlePublishResults} disabled={isPublishing || !selectedPackageId} className="text-xs h-9 gap-1.5 bg-chart-2 text-white hover:bg-chart-2/90">
            <Send className="size-3.5" />
            {isPublishing ? 'Merilis…' : resultsPublishedAt ? 'Rilis Ulang' : 'Publish Hasil'}
          </Button>
        </div>
      </div>

      {/* Engine Configuration Strip */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-4">
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-muted-foreground">Paket Blueprint</label>
          <select
            value={selectedPackageId ?? ''}
            onChange={(e) => setSelectedPackageId(Number(e.target.value))}
            className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground"
          >
            {packages.map((pkg) => (
              <option key={pkg.id} value={pkg.id}>{pkg.name}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-muted-foreground">Engine Psikometrik</label>
          <select
            value={engine}
            onChange={(e) => {
              const v = e.target.value as 'irt' | 'ctt';
              setEngine(v);
              if (v === 'ctt') setModel('proportional');
              else if (model === 'proportional') setModel('2pl');
            }}
            className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
          >
            <option value="irt">IRT (Item Response Theory)</option>
            <option value="ctt">CTT (Classical Test Theory)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-muted-foreground">Model Kalibrasi</label>
          <select
            value={model}
            disabled={engine === 'ctt'}
            onChange={(e) => setModel(e.target.value as '1pl' | '2pl' | '3pl' | 'proportional')}
            className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground disabled:opacity-60"
          >
            {engine === 'ctt' ? (
              <option value="proportional">Proportional (Inverse p-value)</option>
            ) : (
              <>
                <option value="1pl">Rasch 1PL</option>
                <option value="2pl">2PL (a, b)</option>
                <option value="3pl">3PL (a, b, c)</option>
              </>
            )}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-muted-foreground">Skala Output</label>
          <select
            value={outputScale}
            onChange={(e) => setOutputScale(e.target.value as '0_100' | '100_1000')}
            className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
          >
            <option value="0_100">Skala 0 – 100</option>
            <option value="100_1000">Skala 100 – 1000 (UTBK)</option>
          </select>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-muted-foreground">Total Butir</div>
            <div className="text-2xl font-bold tabular-nums text-foreground mt-1">{summary.total_items}</div>
            <div className="text-[10px] text-muted-foreground tabular-nums">Sampel: {summary.sample_size} peserta</div>
          </div>
          <BrainCircuit className="size-7 text-chart-3/50" />
        </div>
        <div className="rounded-xl border border-chart-2/30 bg-chart-2/5 p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-muted-foreground">Valid (Fit)</div>
            <div className="text-2xl font-bold tabular-nums text-chart-2 mt-1">{summary.fit_count}</div>
            <div className="text-[10px] text-muted-foreground">Kualitas butir ideal</div>
          </div>
          <CheckCircle2 className="size-7 text-chart-2/50" />
        </div>
        <div className="rounded-xl border border-chart-4/30 bg-chart-4/5 p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-muted-foreground">Perlu Revisi (Unfit)</div>
            <div className="text-2xl font-bold tabular-nums text-chart-4 mt-1">{summary.unfit_count}</div>
            <div className="text-[10px] text-muted-foreground">Daya pembeda rendah</div>
          </div>
          <AlertTriangle className="size-7 text-chart-4/50" />
        </div>
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-muted-foreground">Dianulir (Dropped)</div>
            <div className="text-2xl font-bold tabular-nums text-destructive mt-1">{summary.dropped_count}</div>
            <div className="text-[10px] text-muted-foreground">Exclude / Bonus Credit</div>
          </div>
          <XCircle className="size-7 text-destructive/50" />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input placeholder="Cari teks soal atau sub-tes..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9 text-xs bg-card" />
        </div>
        <select value={fitFilter} onChange={(e) => setFitFilter(e.target.value)} className="h-9 px-3 rounded-lg text-xs bg-card border border-input text-foreground min-w-44">
          <option value="all">Semua Status</option>
          <option value="fit">Valid (Fit)</option>
          <option value="unfit">Perlu Revisi (Unfit)</option>
          <option value="dropped">Dianulir (Dropped)</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted text-muted-foreground uppercase text-[10px] tracking-wider border-b border-border">
              <tr>
                <th className="px-4 py-3">No</th>
                <th className="px-4 py-3">Sub-tes / Soal</th>
                <th className="px-4 py-3">p-Value</th>
                <th className="px-4 py-3">b (Diff)</th>
                <th className="px-4 py-3">a (Disc)</th>
                <th className="px-4 py-3">c / Bobot CTT</th>
                <th className="px-4 py-3">Distractor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-muted-foreground">Memuat matriks psikometrik…</td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-muted-foreground">Tidak ada butir soal.</td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => (
                  <tr key={item.question_id} className={item.is_dropped ? 'bg-destructive/5' : 'hover:bg-muted/40'}>
                    <td className="px-4 py-3 font-semibold tabular-nums text-muted-foreground">{idx + 1}</td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="text-[10px] font-semibold text-chart-3">{item.section_name}</div>
                      <div className="line-clamp-2 font-medium text-foreground">{item.stem}</div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">{item.p_value !== undefined ? item.p_value.toFixed(2) : '—'}</td>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">{item.difficulty_b > 0 ? `+${item.difficulty_b}` : item.difficulty_b}</td>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">{item.discrimination_a}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-muted-foreground">
                      {engine === 'ctt' ? `w=${item.ctt_weight ?? 1}` : item.pseudo_guessing_c}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 text-[10px] font-mono tabular-nums">
                        {(item.distractor_efficiency || []).map((opt) => (
                          <span key={opt.key} className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
                            {opt.key}:{opt.percentage}%
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {item.is_dropped ? (
                        <Badge variant="destructive" className="text-[10px]">DROPPED ({item.drop_policy || 'exclude'})</Badge>
                      ) : item.fit_status === 'fit' ? (
                        <Badge variant="outline" className="border-chart-2/30 bg-chart-2/10 text-chart-2 text-[10px]">FIT</Badge>
                      ) : (
                        <Badge variant="outline" className="border-chart-4/30 bg-chart-4/10 text-chart-4 text-[10px]">UNFIT</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {!item.is_dropped ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedQuestion(item);
                            setDropReason('Daya pembeda tidak signifikan atau opsi pengecoh ambigu.');
                            setIsDropModalOpen(true);
                          }}
                          className="h-7 px-2 text-[10px] text-destructive border-destructive/30 hover:bg-destructive/10"
                        >
                          Anulir Soal
                        </Button>
                      ) : (
                        <span className="text-[10px] text-muted-foreground italic">Dianulir</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drop Question Modal */}
      <Dialog open={isDropModalOpen} onOpenChange={setIsDropModalOpen}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-4" /> Anulir Butir Soal (Drop &amp; Recalculate)
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleDropQuestion} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Kebijakan Anulir</Label>
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-border cursor-pointer text-xs">
                <input type="radio" name="dropPolicy" checked={dropPolicy === 'exclude'} onChange={() => setDropPolicy('exclude')} className="mt-0.5" />
                <div>
                  <div className="font-semibold text-foreground">Exclude (Keluarkan Soal)</div>
                  <div className="text-[11px] text-muted-foreground">Dihapus dari perhitungan paket ini saja; Bank Soal induk aman.</div>
                </div>
              </label>
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-border cursor-pointer text-xs">
                <input type="radio" name="dropPolicy" checked={dropPolicy === 'bonus_credit'} onChange={() => setDropPolicy('bonus_credit')} className="mt-0.5" />
                <div>
                  <div className="font-semibold text-foreground">Bonus Credit (Poin Penuh)</div>
                  <div className="text-[11px] text-muted-foreground">Semua peserta mendapat poin penuh untuk soal ini.</div>
                </div>
              </label>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Alasan / Berita Acara</Label>
              <Input value={dropReason} onChange={(e) => setDropReason(e.target.value)} required className="h-9 text-xs" />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setIsDropModalOpen(false)} className="text-xs">Batal</Button>
              <Button type="submit" disabled={isSubmittingDrop} variant="destructive" className="text-xs">
                {isSubmittingDrop ? 'Memproses…' : 'Konfirmasi Anulir'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
