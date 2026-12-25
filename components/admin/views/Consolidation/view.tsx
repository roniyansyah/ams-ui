'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { 
  Building2, DollarSign, Users, Award, TrendingUp, 
  RefreshCw, Layers, ShieldCheck, CheckCircle2 
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';

interface BranchMetric {
  id: number;
  name: string;
  code: string;
  total_students: number;
  total_revenue: number;
  total_orders: number;
  total_certificates: number;
}

interface ConsolidationData {
  global: {
    total_revenue: number;
    total_orders: number;
    total_students: number;
    total_branches: number;
    total_certificates: number;
    retention_rate: number;
  };
  branches: BranchMetric[];
  monthly_trend: Array<{
    month: string;
    revenue: number;
    orders_count: number;
  }>;
}

function currency(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

export default function ConsolidationView() {
  const [data, setData] = useState<ConsolidationData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchConsolidation = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.admin.ams.consolidation();
      setData(res.data ?? null);
    } catch (err) {
      alertActions.error('Gagal memuat konsolidasi', getErrorMessage(err, 'Metrik cabang tidak tersedia.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConsolidation();
  }, [fetchConsolidation]);

  if (loading && !data) {
    return (
      <div className="py-24">
        <PageLoader text="Mengagregasi arus kas global & metrik cabang AMS..." />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid min-h-64 place-items-center p-8 text-center">
        <div>
          <Building2 className="mx-auto mb-3 size-8 text-zinc-400" />
          <p className="font-medium">Data konsolidasi tidak tersedia</p>
          <Button variant="outline" size="sm" onClick={fetchConsolidation} className="mt-4">
            <RefreshCw className="mr-1.5 size-3.5" /> Coba Lagi
          </Button>
        </div>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }} 
      animate={{ opacity: 1, y: 0 }} 
      className="space-y-8 pb-16"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
              AMS: Konsolidasi Multi-Cabang
            </h1>
            <Badge variant="outline" className="border-rose-500/30 bg-rose-500/10 text-rose-500 font-extrabold text-xs">
              Super Admin Only
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Agregasi arus kas global, metrik retensi siswa, dan kinerja operasional seluruh cabang Arkanin.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={fetchConsolidation} disabled={loading} className="rounded-xl">
            <RefreshCw className={`mr-1.5 size-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan Data
          </Button>
        </div>
      </div>

      {/* Global Stat Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="p-5 pb-2">
            <span className="text-xs font-semibold text-muted-foreground">Total Arus Kas Masuk</span>
            <CardTitle className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {currency(data.global.total_revenue)}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <p className="text-xs text-muted-foreground">{data.global.total_orders} transaksi lunas terverifikasi</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="p-5 pb-2">
            <span className="text-xs font-semibold text-muted-foreground">Total Siswa Terdaftar</span>
            <CardTitle className="text-2xl font-black text-primary">
              {data.global.total_students.toLocaleString('id-ID')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <p className="text-xs text-muted-foreground">Tersebar di {data.global.total_branches} cabang aktif</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="p-5 pb-2">
            <span className="text-xs font-semibold text-muted-foreground">Tingkat Retensi Multi-Program</span>
            <CardTitle className="text-2xl font-black text-primary">
              {data.global.retention_rate}%
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <p className="text-xs text-muted-foreground">Siswa mengambil lebih dari 1 program</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="p-5 pb-2">
            <span className="text-xs font-semibold text-muted-foreground">Sertifikat Kelulusan Diterbitkan</span>
            <CardTitle className="text-2xl font-black text-amber-600 dark:text-amber-400">
              {data.global.total_certificates.toLocaleString('id-ID')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <p className="text-xs text-muted-foreground">Syarat CBT &ge; 60 & Presensi &ge; 80%</p>
          </CardContent>
        </Card>
      </div>

      {/* Branch Breakdown Table */}
      <Card className="overflow-hidden rounded-xl border-border bg-card">
        <CardHeader className="border-b border-border p-5">
          <CardTitle className="text-base font-bold">Kinerja Finansial & Operasional Per Cabang</CardTitle>
          <CardDescription className="text-xs">
            Perbandingan omzet, populasi siswa, dan kelulusan antar cabang secara terisolasi (`branch_id`).
          </CardDescription>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-6 py-4">Cabang</th>
                <th className="px-6 py-4">Kode Cabang</th>
                <th className="px-6 py-4">Total Siswa</th>
                <th className="px-6 py-4">Transaksi Lunas</th>
                <th className="px-6 py-4">Sertifikat Terbit</th>
                <th className="px-6 py-4 text-right">Total Omzet Cabang</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {data.branches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-zinc-500">
                    Belum ada cabang terdaftar.
                  </td>
                </tr>
              ) : (
                data.branches.map((br) => (
                  <tr key={br.id} className="hover:bg-muted transition-colors">
                    <td className="px-6 py-4 font-bold text-foreground">
                      <div className="flex items-center gap-2">
                        <Building2 className="size-4 text-muted-foreground" />
                        {br.name}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-muted-foreground">
                      {br.code}
                    </td>
                    <td className="px-6 py-4 font-semibold">
                      {br.total_students.toLocaleString('id-ID')} siswa
                    </td>
                    <td className="px-6 py-4">
                      {br.total_orders.toLocaleString('id-ID')} order
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        {br.total_certificates} sertifikat
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right font-black text-emerald-600 dark:text-emerald-400">
                      {currency(br.total_revenue)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </motion.div>
  );
}
