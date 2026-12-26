'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Program } from '@/types/sales';

export interface CartItem {
  id: number;
  slug: string;
  name: string;
  base_price: string;
  original_price?: string | null;
  category_type?: string | null;
  delivery_mode?: string | null;
  thumbnail_url?: string | null;
  selected?: boolean;
  added_at: string;
}

export interface StoreCartProductInput {
  id: number;
  slug: string;
  name: string;
  category?: string | null;
  price_cash?: string | number | null;
  price_points?: number;
  stock: number;
  image_url?: string | null;
}

export interface StoreCartItem {
  id: number;
  slug: string;
  name: string;
  category?: string | null;
  price_cash: number;
  price_points: number;
  stock: number;
  quantity: number;
  image_url?: string | null;
  selected?: boolean;
  added_at: string;
}

export function isItemSelected(item: { selected?: boolean }): boolean {
  return item.selected !== false;
}

interface CartState {
  items: CartItem[];
  storeItems: StoreCartItem[];
  isOpen: boolean;
  // Program actions
  addItem: (program: Program) => 'added' | 'exists';
  removeItem: (programId: number) => void;
  toggleProgramSelected: (programId: number) => void;
  setAllProgramsSelected: (selected: boolean) => void;
  removeSelectedPrograms: () => void;
  hasItem: (programId: number) => boolean;
  clearPrograms: () => void;
  // Store physical product actions
  addStoreItem: (product: StoreCartProductInput, qty?: number) => 'added' | 'updated' | 'out_of_stock';
  updateStoreItemQty: (productId: number, qty: number) => void;
  removeStoreItem: (productId: number) => void;
  toggleStoreSelected: (productId: number) => void;
  selectOnlyStoreItem: (productId: number) => void;
  setAllStoreSelected: (selected: boolean) => void;
  removeSelectedStoreItems: () => void;
  hasStoreItem: (productId: number) => boolean;
  clearStoreItems: () => void;
  // Shared
  clearCart: () => void;
  setOpen: (open: boolean) => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      storeItems: [],
      isOpen: false,

      addItem: (program) => {
        if (get().items.some((item) => item.id === program.id)) {
          return 'exists';
        }
        const entry: CartItem = {
          id: program.id,
          slug: program.slug,
          name: program.name,
          base_price: program.base_price,
          original_price: program.original_price ?? null,
          category_type: program.category_type ?? null,
          delivery_mode: program.delivery_mode ?? null,
          thumbnail_url: program.thumbnail_url ?? null,
          selected: true,
          added_at: new Date().toISOString(),
        };
        set((state) => ({ items: [entry, ...state.items] }));
        return 'added';
      },

      removeItem: (programId) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== programId),
        }));
      },

      toggleProgramSelected: (programId) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === programId ? { ...item, selected: !isItemSelected(item) } : item
          ),
        }));
      },

      setAllProgramsSelected: (selected) => {
        set((state) => ({
          items: state.items.map((item) => ({ ...item, selected })),
        }));
      },

      removeSelectedPrograms: () => {
        set((state) => ({
          items: state.items.filter((item) => !isItemSelected(item)),
        }));
      },

      hasItem: (programId) => get().items.some((item) => item.id === programId),

      clearPrograms: () => set({ items: [] }),

      addStoreItem: (product, qty = 1) => {
        if (product.stock <= 0) return 'out_of_stock';
        const safeQty = Math.max(1, qty);
        const existing = get().storeItems.find((item) => item.id === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + safeQty);
          set((state) => ({
            storeItems: state.storeItems.map((item) =>
              item.id === product.id
                ? { ...item, quantity: nextQty, stock: product.stock, selected: true }
                : item
            ),
          }));
          return 'updated';
        }
        const entry: StoreCartItem = {
          id: product.id,
          slug: product.slug,
          name: product.name,
          category: product.category ?? null,
          price_cash: Number(product.price_cash ?? 0),
          price_points: Number(product.price_points ?? 0),
          stock: product.stock,
          quantity: Math.min(product.stock, safeQty),
          image_url: product.image_url ?? null,
          selected: true,
          added_at: new Date().toISOString(),
        };
        set((state) => ({ storeItems: [entry, ...state.storeItems] }));
        return 'added';
      },

      updateStoreItemQty: (productId, qty) => {
        if (qty <= 0) {
          get().removeStoreItem(productId);
          return;
        }
        set((state) => ({
          storeItems: state.storeItems.map((item) =>
            item.id === productId
              ? { ...item, quantity: Math.min(Math.max(1, qty), item.stock) }
              : item
          ),
        }));
      },

      removeStoreItem: (productId) => {
        set((state) => ({
          storeItems: state.storeItems.filter((item) => item.id !== productId),
        }));
      },

      toggleStoreSelected: (productId) => {
        set((state) => ({
          storeItems: state.storeItems.map((item) =>
            item.id === productId ? { ...item, selected: !isItemSelected(item) } : item
          ),
        }));
      },

      selectOnlyStoreItem: (productId) => {
        set((state) => ({
          storeItems: state.storeItems.map((item) => ({
            ...item,
            selected: item.id === productId,
          })),
        }));
      },

      setAllStoreSelected: (selected) => {
        set((state) => ({
          storeItems: state.storeItems.map((item) => ({ ...item, selected })),
        }));
      },

      removeSelectedStoreItems: () => {
        set((state) => ({
          storeItems: state.storeItems.filter((item) => !isItemSelected(item)),
        }));
      },

      hasStoreItem: (productId) => get().storeItems.some((item) => item.id === productId),

      clearStoreItems: () => set({ storeItems: [] }),

      clearCart: () => set({ items: [], storeItems: [] }),

      setOpen: (open) => set({ isOpen: open }),
    }),
    {
      name: 'arkanin-program-cart',
      partialize: (state) => ({ items: state.items, storeItems: state.storeItems }),
    }
  )
);
