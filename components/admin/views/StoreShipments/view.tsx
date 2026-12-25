'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PageLoader } from '@/components/ui/loaders';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';

export interface StoreOrder {
  id: number;
  order_number: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'completed' | 'cancelled';
  total_points: number;
  total_cash: string | number;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  shipping_city: string | null;
  shipping_postal_code: string | null;
  tracking_number: string | null;
  created_at: string;
  items?: Array<{
    id: number;
    product_name: string;
    quantity: number;
    points_each: number;
  }>;
}

function currency(val: string | number | null): string {
  if (!val) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val));
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getOrderBadge(status: StoreOrder['status']) {
  switch (status) {
    case 'completed':
      return (
        <Badge className="bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300">
          Completed
        </Badge>
      );
    case 'shipped':
      return (
        <Badge className="bg-[#EDF2FA] text-[#2F4F7A] border-[#D0DEF2] dark:bg-sky-950/50 dark:text-sky-300">
          Shipped
        </Badge>
      );
    case 'confirmed':
      return (
        <Badge className="bg-[#FDF4EC] text-[#8E5B32] border-[#EED9C4] dark:bg-amber-950/50 dark:text-amber-300">
          Confirmed
        </Badge>
      );
    case 'cancelled':
      return (
        <Badge className="bg-[#FDF0F0] text-[#9A3A3A] border-[#F0D3D3] dark:bg-rose-950/50 dark:text-rose-300">
          Cancelled
        </Badge>
      );
    default:
      return <Badge className="bg-muted text-muted-foreground border-border">Pending</Badge>;
  }
}

export default function StoreShipmentsView({ onLoadedCount }: { onLoadedCount?: (count: number) => void }) {
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<StoreOrder | null>(null);
  const [newStatus, setNewStatus] = useState<string>('confirmed');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [updatingOrder, setUpdatingOrder] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.admin.store.orders({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      const items = res.data?.data || res.data || [];
      const list = Array.isArray(items) ? items : [];
      setOrders(list);
      onLoadedCount?.(list.length);
    } catch (err) {
      console.error('Failed to load store orders:', err);
    } finally {
      setLoading(false);
    }
  }, [onLoadedCount, search, statusFilter]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const openUpdateOrder = (order: StoreOrder) => {
    setSelectedOrder(order);
    setNewStatus(order.status);
    setTrackingNumber(order.tracking_number || '');
    setOrderModalOpen(true);
  };

  const handleUpdateOrderStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setUpdatingOrder(true);
    try {
      await apiClient.admin.store.updateOrderStatus(
        selectedOrder.id,
        newStatus,
        newStatus === 'shipped' ? trackingNumber : undefined
      );

      alertActions.success('Status Diperbarui', `Status pesanan #${selectedOrder.order_number} berhasil diubah.`);
      setOrderModalOpen(false);
      await fetchOrders();
    } catch (err: any) {
      alertActions.error('Gagal Mengubah Status', getErrorMessage(err, 'Gagal mengubah status pesanan.'));
    } finally {
      setUpdatingOrder(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Pengiriman &amp; Pesanan Store
          </h2>
          <p className="text-sm text-muted-foreground">
            Kelola status pemrosesan pesanan fisik, input nomor resi ekspedisi, serta refund poin otomatis saat pembatalan.
          </p>
        </div>
        <Button variant="outline" onClick={() => void fetchOrders()} className="min-h-10 self-start">
          <RefreshCw className="mr-1.5 size-4" /> Segarkan
        </Button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. pesanan, nama penerima, atau resi..."
            className="pl-9 min-h-10 bg-background"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
        >
          <option value="">Semua Status</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="shipped">Shipped</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <div className="py-16">
          <PageLoader text="Memuat pesanan pengiriman..." />
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-medium">No. Pesanan</th>
                  <th className="px-5 py-3.5 font-medium">Penerima &amp; Alamat</th>
                  <th className="px-5 py-3.5 font-medium">Total</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium">No. Resi</th>
                  <th className="px-5 py-3.5 font-medium">Tanggal</th>
                  <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      Belum ada pesanan Store yang cocok.
                    </td>
                  </tr>
                ) : (
                  orders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-5 py-4 font-mono font-semibold text-foreground">{ord.order_number}</td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-foreground">
                          {ord.shipping_name} ({ord.shipping_phone})
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {ord.shipping_address}, {ord.shipping_city || ''}
                        </p>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs">
                        {ord.total_points > 0 && (
                          <span className="font-semibold text-[#8E5B32] dark:text-amber-300 block">
                            {ord.total_points.toLocaleString('id-ID')} Poin
                          </span>
                        )}
                        {ord.total_cash && Number(ord.total_cash) > 0 && (
                          <span className="font-medium text-foreground block">{currency(ord.total_cash)}</span>
                        )}
                      </td>
                      <td className="px-5 py-4">{getOrderBadge(ord.status)}</td>
                      <td className="px-5 py-4 font-mono text-xs font-semibold text-foreground">
                        {ord.tracking_number || '-'}
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground">{formatDate(ord.created_at)}</td>
                      <td className="px-5 py-4 text-right">
                        <Button variant="outline" size="sm" onClick={() => openUpdateOrder(ord)} className="h-8 text-xs">
                          Update Status
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Status Update Dialog */}
      <Dialog open={orderModalOpen} onOpenChange={setOrderModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleUpdateOrderStatus}>
            <DialogHeader>
              <DialogTitle>Update Status Pesanan</DialogTitle>
              <DialogDescription>
                Pesanan #{selectedOrder?.order_number} &mdash; {selectedOrder?.shipping_name}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="status" className="text-xs font-semibold">Status Pesanan</Label>
                <select
                  id="status"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full min-h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="pending">Menunggu Konfirmasi (pending)</option>
                  <option value="confirmed">Dikonfirmasi / Diproses (confirmed)</option>
                  <option value="shipped">Dalam Pengiriman Ekspedisi (shipped)</option>
                  <option value="completed">Selesai / Diterima (completed)</option>
                  <option value="cancelled">Dibatalkan (cancelled &amp; auto-refund poin)</option>
                </select>
              </div>

              {newStatus === 'shipped' && (
                <div className="space-y-1.5">
                  <Label htmlFor="resi" className="text-xs font-semibold">Nomor Resi Pengiriman *</Label>
                  <Input
                    id="resi"
                    placeholder="Contoh: JNE1234567890 / SICEPAT987654"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Siswa dapat memantau nomor resi ini di halaman riwayat pesanan mereka.
                  </p>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOrderModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={updatingOrder}>
                {updatingOrder ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" /> Menyimpan...
                  </>
                ) : (
                  'Perbarui Status'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
