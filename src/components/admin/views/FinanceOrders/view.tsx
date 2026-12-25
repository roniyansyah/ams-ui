'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { PaginationControls } from '@/components/ui/pagination-controls';

interface AdminOrderItem {
  id: number;
  program_name: string;
  batch_name?: string | null;
  unit_price: string | number;
  quantity: number;
}

interface AdminOrder {
  id: number;
  user_id: number;
  status: 'pending' | 'paid' | 'failed' | 'expired';
  total: string | number;
  currency: string;
  payment_provider?: string | null;
  payment_reference?: string | null;
  paid_at?: string | null;
  created_at: string;
  user?: {
    id: number;
    name: string;
    email: string;
  } | null;
  items?: AdminOrderItem[];
}

function formatIDR(val: string | number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val) || 0);
}

function getOrderBadge(status: AdminOrder['status']) {
  switch (status) {
    case 'paid':
      return (
        <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60">
          Lunas
        </Badge>
      );
    case 'pending':
      return (
        <Badge className="bg-[#FDF4EC] text-[#8E5B32] border-[#EED9C4] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60">
          Pending
        </Badge>
      );
    case 'expired':
      return (
        <Badge className="bg-muted text-muted-foreground border-border">
          Kedaluwarsa
        </Badge>
      );
    default:
      return (
        <Badge className="bg-[#FDF0F0] text-[#9A3A3A] border-[#F0D3D3] dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60">
          Gagal
        </Badge>
      );
  }
}

export default function FinanceOrdersView() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0, per_page: 15 });
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.finance.orders.list({
        page,
        per_page: 15,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: search.trim() || undefined,
      });
      const list = Array.isArray(res?.data) ? res.data : [];
      setOrders(list);
      if (res?.meta) {
        setMeta({
          current_page: res.meta.current_page ?? 1,
          last_page: res.meta.last_page ?? 1,
          total: res.meta.total ?? list.length,
          per_page: res.meta.per_page ?? 15,
        });
      }
    } catch (err) {
      console.error('Failed to load finance orders:', err);
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const counts = useMemo(() => {
    return {
      total: meta.total,
      pending: orders.filter((o) => o.status === 'pending').length,
      paid: orders.filter((o) => o.status === 'paid').length,
      failedOrExpired: orders.filter((o) => o.status === 'failed' || o.status === 'expired').length,
    };
  }, [orders, meta.total]);

  const handleConfirmPaid = async (order: AdminOrder) => {
    if (!window.confirm(`Konfirmasi pembayaran Order #${order.id} sebesar ${formatIDR(order.total)} dan aktifkan akses program siswa?`)) {
      return;
    }
    setBusyId(order.id);
    try {
      await apiClient.finance.orders.confirmPaid(order.id);
      alertActions.success('Order Dikonfirmasi', `Order #${order.id} lunas dan akses program telah diaktifkan.`);
      await loadOrders();
    } catch (err) {
      alertActions.error('Gagal Konfirmasi', getErrorMessage(err, 'Gagal mengkonfirmasi order.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkStatus = async (order: AdminOrder, next: 'failed' | 'expired') => {
    setBusyId(order.id);
    try {
      await apiClient.finance.orders.updateStatus(order.id, next);
      alertActions.success('Status Diperbarui', `Order #${order.id} ditandai sebagai ${next}.`);
      await loadOrders();
    } catch (err) {
      alertActions.error('Gagal Update Status', getErrorMessage(err, 'Gagal memperbarui status order.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Orders &amp; Settlement
          </h2>
          <p className="text-sm text-muted-foreground">
            Pantau pesanan pembelian program siswa serta konfirmasi pembayaran manual untuk mengaktifkan akses belajar.
          </p>
        </div>
        <Button variant="outline" onClick={() => void loadOrders()} disabled={isLoading} className="min-h-10 self-start">
          <RefreshCw className={`size-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} /> Segarkan
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Orders</span>
            <ShoppingBag className="size-4" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{counts.total}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Menunggu Bayar (Halaman)</span>
            <Clock className="size-4 text-[#8E5B32]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{counts.pending}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Lunas (Halaman)</span>
            <CheckCircle2 className="size-4 text-[#346538]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{counts.paid}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Gagal / Expired</span>
            <XCircle className="size-4 text-[#9A3A3A]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{counts.failedOrExpired}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Cari referensi, nama, atau email siswa..."
            className="pl-9 min-h-10 bg-background"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="min-h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="all">Semua Status</option>
            <option value="pending">Pending</option>
            <option value="paid">Lunas (Paid)</option>
            <option value="expired">Kedaluwarsa (Expired)</option>
            <option value="failed">Gagal (Failed)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Order / Ref</th>
                <th className="px-4 py-3 font-medium">Siswa</th>
                <th className="px-4 py-3 font-medium">Program</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Tanggal</th>
                <th className="px-4 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    Memuat data orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    Tidak ada data order yang cocok.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-foreground">
                        {ord.payment_reference || `ORD-${ord.id}`}
                      </div>
                      <div className="text-[11px] text-muted-foreground capitalize">
                        {ord.payment_provider || 'manual'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{ord.user?.name || `User #${ord.user_id}`}</div>
                      <div className="text-xs text-muted-foreground">{ord.user?.email || '-'}</div>
                    </td>
                    <td className="px-4 py-3">
                      {ord.items && ord.items.length > 0 ? (
                        <div className="space-y-0.5">
                          {ord.items.map((it) => (
                            <div key={it.id} className="text-xs text-foreground">
                              {it.program_name} {it.batch_name ? `(${it.batch_name})` : ''} &times;{it.quantity}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium text-foreground">
                      {formatIDR(ord.total)}
                    </td>
                    <td className="px-4 py-3">{getOrderBadge(ord.status)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(ord.created_at).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {ord.status !== 'paid' ? (
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            disabled={busyId === ord.id}
                            onClick={() => void handleConfirmPaid(ord)}
                            className="h-8 text-xs"
                          >
                            Konfirmasi Bayar
                          </Button>
                          {ord.status === 'pending' && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === ord.id}
                              onClick={() => void handleMarkStatus(ord, 'expired')}
                              className="h-8 text-xs"
                            >
                              Tandai Expired
                            </Button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Akses Aktif</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-border p-4">
          <PaginationControls
            currentPage={meta.current_page}
            lastPage={meta.last_page}
            total={meta.total}
            from={meta.total > 0 ? (meta.current_page - 1) * meta.per_page + 1 : 0}
            to={Math.min(meta.current_page * meta.per_page, meta.total)}
            onPageChange={setPage}
            itemLabel="orders"
            isLoading={isLoading}
          />
        </div>
      </div>
    </div>
  );
}
