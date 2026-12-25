'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Loader2, Package, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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

export interface StoreProduct {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_points: number;
  price_cash: string | number | null;
  stock: number;
  is_active: boolean;
  category: string | null;
}

function currency(val: string | number | null): string {
  if (!val) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val));
}

export default function StoreCatalogView({ onLoadedCount }: { onLoadedCount?: (count: number) => void }) {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StoreProduct | null>(null);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formPricePoints, setFormPricePoints] = useState(100);
  const [formPriceCash, setFormPriceCash] = useState('');
  const [formStock, setFormStock] = useState(20);
  const [formCategory, setFormCategory] = useState('book');
  const [formIsActive, setFormIsActive] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.admin.store.products({
        search: search.trim() || undefined,
        category: categoryFilter || undefined,
      });
      const items = res.data?.data || res.data || [];
      const list = Array.isArray(items) ? items : [];
      setProducts(list);
      onLoadedCount?.(list.length);
    } catch (err) {
      console.error('Failed to load admin products:', err);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, onLoadedCount, search]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const openAddProduct = () => {
    setEditingProduct(null);
    setFormName('');
    setFormDescription('');
    setFormImageUrl('');
    setFormPricePoints(100);
    setFormPriceCash('');
    setFormStock(20);
    setFormCategory('book');
    setFormIsActive(true);
    setProductModalOpen(true);
  };

  const openEditProduct = (prod: StoreProduct) => {
    setEditingProduct(prod);
    setFormName(prod.name);
    setFormDescription(prod.description || '');
    setFormImageUrl(prod.image_url || '');
    setFormPricePoints(prod.price_points);
    setFormPriceCash(prod.price_cash ? String(prod.price_cash) : '');
    setFormStock(prod.stock);
    setFormCategory(prod.category || 'book');
    setFormIsActive(prod.is_active);
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alertActions.error('Validasi Gagal', 'Nama produk wajib diisi.');
      return;
    }

    setSavingProduct(true);
    try {
      const payload = {
        name: formName.trim(),
        description: formDescription.trim() || null,
        image_url: formImageUrl.trim() || null,
        price_points: Number(formPricePoints),
        price_cash: formPriceCash ? Number(formPriceCash) : null,
        stock: Number(formStock),
        category: formCategory,
        is_active: formIsActive,
      };

      if (editingProduct) {
        await apiClient.admin.store.updateProduct(editingProduct.id, payload);
        alertActions.success('Produk Diperbarui', 'Produk berhasil diperbarui.');
      } else {
        await apiClient.admin.store.createProduct(payload);
        alertActions.success('Produk Ditambahkan', 'Produk baru berhasil ditambahkan.');
      }

      setProductModalOpen(false);
      await fetchProducts();
    } catch (err: any) {
      alertActions.error('Gagal Menyimpan', getErrorMessage(err, 'Gagal menyimpan produk.'));
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus produk ini dari etalase?')) return;
    try {
      await apiClient.admin.store.deleteProduct(id);
      alertActions.success('Produk Dihapus', 'Produk berhasil dihapus.');
      await fetchProducts();
    } catch (err: any) {
      alertActions.error('Gagal Menghapus', getErrorMessage(err, 'Gagal menghapus produk.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Katalog Produk Store
          </h2>
          <p className="text-sm text-muted-foreground">
            Kelola katalog buku materi cetak, modul latihan, merchandise, poin tukar, dan stok etalase.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void fetchProducts()} className="min-h-10">
            <RefreshCw className="mr-1.5 size-4" /> Segarkan
          </Button>
          <Button onClick={openAddProduct} className="min-h-10">
            <Plus className="mr-1.5 size-4" /> Tambah Produk
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk..."
            className="pl-9 min-h-10 bg-background"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
        >
          <option value="">Semua Kategori</option>
          <option value="book">Buku Fisik</option>
          <option value="module">Modul Cetak</option>
          <option value="merchandise">Merchandise</option>
        </select>
      </div>

      {loading ? (
        <div className="py-16">
          <PageLoader text="Memuat katalog Store..." />
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Produk</th>
                  <th className="px-5 py-3.5 font-medium">Kategori</th>
                  <th className="px-5 py-3.5 font-medium">Harga Poin</th>
                  <th className="px-5 py-3.5 font-medium">Harga Tunai</th>
                  <th className="px-5 py-3.5 font-medium">Stok</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      Belum ada produk Store. Klik &ldquo;Tambah Produk&rdquo; untuk menambahkan.
                    </td>
                  </tr>
                ) : (
                  products.map((prod) => (
                    <tr key={prod.id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="size-10 overflow-hidden rounded-lg border border-border bg-muted flex items-center justify-center shrink-0">
                            {prod.image_url ? (
                              <img src={prod.image_url} alt={prod.name} className="h-full w-full object-cover" />
                            ) : (
                              <Package className="size-5 text-muted-foreground" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-foreground">{prod.name}</p>
                            <p className="text-xs text-muted-foreground line-clamp-1">{prod.description || '-'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant="outline" className="text-xs uppercase">
                          {prod.category || 'Lainnya'}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 font-mono font-medium text-[#8E5B32] dark:text-amber-300">
                        {prod.price_points.toLocaleString('id-ID')} Poin
                      </td>
                      <td className="px-5 py-4 font-mono text-foreground">{currency(prod.price_cash)}</td>
                      <td className="px-5 py-4">
                        <Badge
                          className={
                            prod.stock > 0
                              ? 'bg-muted text-foreground border-border'
                              : 'bg-[#FDF0F0] text-[#9A3A3A] border-[#F0D3D3]'
                          }
                        >
                          {prod.stock} unit
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <Badge
                          className={
                            prod.is_active
                              ? 'bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-muted text-muted-foreground border-border'
                          }
                        >
                          {prod.is_active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button variant="ghost" size="icon" onClick={() => openEditProduct(prod)} className="size-8">
                            <Edit2 className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => void handleDeleteProduct(prod.id)}
                            className="size-8 text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Create/Edit Dialog */}
      <Dialog open={productModalOpen} onOpenChange={setProductModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSaveProduct}>
            <DialogHeader>
              <DialogTitle>{editingProduct ? 'Edit Produk Store' : 'Tambah Produk Baru'}</DialogTitle>
              <DialogDescription>
                Isi rincian produk fisik, modul cetak, atau merchandise Arkanin.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="pname" className="text-xs font-semibold">Nama Produk *</Label>
                <Input
                  id="pname"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Modul Eksklusif UTBK SNBT 2027"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pdesc" className="text-xs font-semibold">Deskripsi</Label>
                <Textarea
                  id="pdesc"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Jelaskan isi buku, materi, atau spesifikasi barang"
                  rows={3}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pimg" className="text-xs font-semibold">URL Foto Produk</Label>
                <Input
                  id="pimg"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  placeholder="https://... (URL gambar)"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ppoints" className="text-xs font-semibold">Harga Poin *</Label>
                  <Input
                    id="ppoints"
                    type="number"
                    min={0}
                    value={formPricePoints}
                    onChange={(e) => setFormPricePoints(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pcash" className="text-xs font-semibold">Harga Tunai (Rp)</Label>
                  <Input
                    id="pcash"
                    type="number"
                    min={0}
                    placeholder="Contoh: 75000"
                    value={formPriceCash}
                    onChange={(e) => setFormPriceCash(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pstock" className="text-xs font-semibold">Stok Barang *</Label>
                  <Input
                    id="pstock"
                    type="number"
                    min={0}
                    value={formStock}
                    onChange={(e) => setFormStock(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pcat" className="text-xs font-semibold">Kategori</Label>
                  <select
                    id="pcat"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full min-h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="book">Buku Fisik</option>
                    <option value="module">Modul Cetak</option>
                    <option value="merchandise">Merchandise</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="pactive"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="size-4 rounded border-input"
                />
                <Label htmlFor="pactive" className="text-xs font-semibold cursor-pointer">
                  Tampilkan produk di etalase Store publik
                </Label>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProductModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={savingProduct}>
                {savingProduct ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" /> Menyimpan...
                  </>
                ) : (
                  'Simpan Produk'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
