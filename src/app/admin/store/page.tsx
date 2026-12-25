'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Package, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import StoreCatalogView from '@/components/admin/views/StoreCatalog/view';
import StoreShipmentsView from '@/components/admin/views/StoreShipments/view';

export default function AdminStorePage() {
  const [tab, setTab] = useState<'products' | 'orders'>('products');
  const [productCount, setProductCount] = useState(0);
  const [orderCount, setOrderCount] = useState(0);

  return (
    <div className="space-y-6 pb-16">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-3 mb-2">
          <Link href="/admin">
            <ArrowLeft className="mr-2 size-4" /> Kembali ke Admin Panel
          </Link>
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Manajemen Store &amp; Pengiriman Fisik
        </h1>
      </div>

      <div className="flex border-b border-border">
        <button
          onClick={() => setTab('products')}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-medium transition-colors ${
            tab === 'products'
              ? 'border-foreground text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Package className="size-4" />
          Katalog Produk ({productCount})
        </button>
        <button
          onClick={() => setTab('orders')}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-medium transition-colors ${
            tab === 'orders'
              ? 'border-foreground text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Truck className="size-4" />
          Pesanan Pengiriman ({orderCount})
        </button>
      </div>

      {tab === 'products' ? (
        <StoreCatalogView onLoadedCount={setProductCount} />
      ) : (
        <StoreShipmentsView onLoadedCount={setOrderCount} />
      )}
    </div>
  );
}
