'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  BookOpen,
  Building2,
  Check,
  Coins,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Menu,
  Minus,
  Package,
  Plus,
  QrCode,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  StickyNote,
  Store,
  TicketPercent,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageLoader, ProcessingLoader, Spinner } from '@/components/ui/loaders';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { useAuthStore } from '@/store/useAuthStore';
import { isItemSelected, useCartStore } from '@/store/useCartStore';
import { useSalesStore } from '@/store/useSalesStore';

type CheckoutMode = 'program' | 'store';
type StepId = 'items' | 'notes' | 'address' | 'shipping' | 'voucher' | 'payment' | 'summary';

interface StepDef {
  id: StepId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface PaymentMethodOption {
  code: string;
  name: string;
  group: 'manual' | 'duitku';
  provider: string;
  category: string;
  description: string;
  fee: number;
  enabled: boolean;
  sort_order: number;
}

interface VoucherOption {
  id?: number;
  code: string;
  title: string;
  description: string;
  type: 'promo' | 'shipping';
  visibility: 'public' | 'private';
  applies_to: 'all' | 'program' | 'store';
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  max_discount?: number | null;
  min_purchase?: number;
  discount_amount?: number;
}

interface ShippingOption {
  code: string;
  name: string;
  eta: string;
  cost: number;
}

const PROGRAM_STEPS: StepDef[] = [
  { id: 'items', label: 'Tentukan Program', shortLabel: 'Program', icon: BookOpen },
  { id: 'notes', label: 'Catatan Pesanan', shortLabel: 'Catatan', icon: StickyNote },
  { id: 'voucher', label: 'Voucher / Kode Promo', shortLabel: 'Voucher', icon: TicketPercent },
  { id: 'payment', label: 'Metode Pembayaran', shortLabel: 'Bayar', icon: CreditCard },
  { id: 'summary', label: 'Rincian Akhir', shortLabel: 'Rincian', icon: ReceiptText },
];

const STORE_STEPS: StepDef[] = [
  { id: 'items', label: 'Tentukan Produk Store', shortLabel: 'Produk', icon: Package },
  { id: 'notes', label: 'Catatan Pesanan', shortLabel: 'Catatan', icon: StickyNote },
  { id: 'address', label: 'Alamat Pengiriman', shortLabel: 'Alamat', icon: MapPin },
  { id: 'shipping', label: 'Metode Pengiriman', shortLabel: 'Kirim', icon: Truck },
  { id: 'voucher', label: 'Voucher & Ongkir', shortLabel: 'Voucher', icon: TicketPercent },
  { id: 'payment', label: 'Metode Pembayaran', shortLabel: 'Bayar', icon: CreditCard },
  { id: 'summary', label: 'Rincian Akhir', shortLabel: 'Rincian', icon: ReceiptText },
];

function formatRupiah(value?: string | number | null): string {
  const amount = Number(value ?? 0);
  if (amount <= 0) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function getPaymentCategoryIcon(category: string, group: string) {
  if (group === 'manual') return Banknote;
  const cat = category.toLowerCase();
  if (cat.includes('qris')) return QrCode;
  if (cat.includes('wallet')) return Smartphone;
  if (cat.includes('retail')) return Store;
  if (cat.includes('bank') || cat.includes('va')) return Building2;
  return CreditCard;
}

function formatVoucherBenefit(v: VoucherOption): string {
  if (v.discount_type === 'percent') {
    const cap = v.max_discount ? ` maks ${formatRupiah(v.max_discount)}` : '';
    return `Diskon ${v.discount_value}%${cap}`;
  }
  return `Potongan ${formatRupiah(v.discount_value)}`;
}

export function StepCheckoutFlow({ mode }: { mode: CheckoutMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const programIdParam = mode === 'program' ? searchParams.get('program_id') : null;
  const isStoreMode = mode === 'store';
  const steps = isStoreMode ? STORE_STEPS : PROGRAM_STEPS;

  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();
  const { currentProgram, fetchProgram, createOrder, isLoading: salesLoading } = useSalesStore();
  const {
    items: cartPrograms,
    storeItems: cartStoreItems,
    toggleProgramSelected,
    removeItem: removeCartProgram,
    removeSelectedPrograms,
    toggleStoreSelected,
    updateStoreItemQty,
    removeStoreItem: removeCartStoreItem,
    removeSelectedStoreItems,
    setOpen: setCartOpen,
  } = useCartStore();

  const [mounted, setMounted] = useState(false);
  const [activeStepId, setActiveStepId] = useState<StepId>('items');
  const [interactedSteps, setInteractedSteps] = useState<Set<StepId>>(() => new Set(['items']));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Partial<Record<StepId, HTMLElement | null>>>({});
  const isManualScrollingRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);

  // Backend config state
  const [configLoading, setConfigLoading] = useState(true);
  const [gatewaySettings, setGatewaySettings] = useState({
    manual_enabled: true,
    duitku_enabled: true,
    duitku_mode: 'sandbox',
  });
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [publicPromoVouchers, setPublicPromoVouchers] = useState<VoucherOption[]>([]);
  const [publicShippingVouchers, setPublicShippingVouchers] = useState<VoucherOption[]>([]);
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);

  // Order inputs
  const [orderNotes, setOrderNotes] = useState('');
  const [selectedPaymentCode, setSelectedPaymentCode] = useState('manual_transfer');
  const [usePointsForStore, setUsePointsForStore] = useState(false);
  const [userPoints, setUserPoints] = useState(0);

  // Promo voucher (public & private)
  const [promoInput, setPromoInput] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromo] = useState<VoucherOption | null>(null);

  // Shipping & shipping voucher (Store only)
  const [selectedShippingCode, setSelectedShippingCode] = useState('jne_reg');
  const [shippingVoucherInput, setShippingVoucherInput] = useState('');
  const [shippingVoucherLoading, setShippingVoucherLoading] = useState(false);
  const [shippingVoucherError, setShippingVoucherError] = useState<string | null>(null);
  const [appliedShippingVoucher, setAppliedShippingVoucher] = useState<VoucherOption | null>(null);

  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingPostalCode, setShippingPostalCode] = useState('');

  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  // Close mobile floating hamburger step menu on outside click or Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  // Auth redirect preserving exact checkout route
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      const qs = searchParams.toString();
      const target = `/checkout/${mode}${qs ? `?${qs}` : ''}`;
      router.replace(`/auth/login?redirect=${encodeURIComponent(target)}`);
    }
  }, [authLoading, isAuthenticated, mode, router, searchParams]);

  // Track visible vertical section in viewport to sync integrated sticky side step panel
  useEffect(() => {
    if (!mounted) return;
    const observers: IntersectionObserver[] = [];

    const handleIntersect = (entries: IntersectionObserverEntry[]) => {
      if (isManualScrollingRef.current) return;
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length > 0) {
        const stepId = visible[0].target.getAttribute('data-step-id') as StepId | null;
        if (stepId) {
          setActiveStepId(stepId);
        }
      }
    };

    const observer = new IntersectionObserver(handleIntersect, {
      rootMargin: '-18% 0px -55% 0px',
      threshold: [0.05, 0.25],
    });
    observers.push(observer);

    steps.forEach((step) => {
      const el = sectionRefs.current[step.id];
      if (el) observer.observe(el);
    });

    return () => {
      observers.forEach((obs) => obs.disconnect());
    };
  }, [mounted, steps, isStoreMode, cartStoreItems.length, cartPrograms.length, currentProgram]);

  // Pre-fill user contact for Store address
  useEffect(() => {
    if (user?.name && !shippingName) setShippingName(user.name);
    const phone = user?.profile?.phone || user?.phone;
    if (phone && !shippingPhone) setShippingPhone(phone);
  }, [user, shippingName, shippingPhone]);

  // Load single program if program_id is passed
  useEffect(() => {
    if (programIdParam) void fetchProgram(programIdParam);
  }, [fetchProgram, programIdParam]);

  // Fetch user points for Store
  useEffect(() => {
    if (!isAuthenticated || !isStoreMode) return;
    let active = true;
    apiClient.points
      .me()
      .then((res) => {
        if (active && typeof res?.data?.balance === 'number') {
          setUserPoints(res.data.balance);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, isStoreMode]);

  // Fetch checkout config (Manual + Duitku obeying admin toggle, public vouchers, shipping options)
  useEffect(() => {
    let active = true;
    setConfigLoading(true);
    apiClient.checkout
      .getConfig(mode)
      .then((res) => {
        if (!active || !res?.data) return;
        const data = res.data;
        setGatewaySettings(data.payment_gateway);
        setPaymentMethods(data.payment_methods || []);
        setPublicPromoVouchers(data.public_promo_vouchers || []);
        setPublicShippingVouchers(data.public_shipping_vouchers || []);
        setShippingOptions(data.shipping_options || []);

        if (data.payment_methods?.length > 0) {
          setSelectedPaymentCode((prev) =>
            data.payment_methods.some((m) => m.code === prev) ? prev : data.payment_methods[0].code
          );
        }
        if (data.shipping_options?.length > 0) {
          setSelectedShippingCode((prev) =>
            data.shipping_options.some((s) => s.code === prev) ? prev : data.shipping_options[0].code
          );
        }
      })
      .catch(() => {
        if (active) setPaymentMethods([]);
      })
      .finally(() => {
        if (active) setConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  // Active selected items (never deletes unchecked items!)
  const selectedPrograms = useMemo(() => {
    if (programIdParam && currentProgram && String(currentProgram.id) === String(programIdParam)) {
      return [currentProgram];
    }
    return cartPrograms.filter(isItemSelected);
  }, [programIdParam, currentProgram, cartPrograms]);

  const selectedStoreItems = useMemo(
    () => cartStoreItems.filter(isItemSelected),
    [cartStoreItems]
  );

  // Price calculations — keep explicit Original (Harga Awal), Diskon, Ongkir, Fee, and Total Akhir
  const originalTotal = useMemo(() => {
    if (isStoreMode) {
      return selectedStoreItems.reduce((sum, item) => sum + Number(item.price_cash || 0) * item.quantity, 0);
    }
    return selectedPrograms.reduce((sum, p) => {
      const orig = Number(p.original_price || 0);
      const sale = Number(p.base_price || 0);
      return sum + (orig > sale ? orig : sale);
    }, 0);
  }, [isStoreMode, selectedStoreItems, selectedPrograms]);

  const subtotal = useMemo(() => {
    if (isStoreMode) {
      return selectedStoreItems.reduce((sum, item) => sum + Number(item.price_cash || 0) * item.quantity, 0);
    }
    return selectedPrograms.reduce((sum, p) => sum + Number(p.base_price || 0), 0);
  }, [isStoreMode, selectedStoreItems, selectedPrograms]);

  const catalogDiscount = Math.max(0, originalTotal - subtotal);
  const totalPointsNeeded = useMemo(
    () => selectedStoreItems.reduce((sum, item) => sum + Number(item.price_points || 0) * item.quantity, 0),
    [selectedStoreItems]
  );

  const selectedShippingOption = useMemo(
    () => shippingOptions.find((s) => s.code === selectedShippingCode) ?? shippingOptions[0] ?? null,
    [shippingOptions, selectedShippingCode]
  );
  const isSelfPickup = selectedShippingCode === 'pickup_branch';
  const shippingCost = isStoreMode && !usePointsForStore ? Number(selectedShippingOption?.cost || 0) : 0;

  const selectedPaymentMethod = useMemo(
    () => paymentMethods.find((m) => m.code === selectedPaymentCode) ?? paymentMethods[0] ?? null,
    [paymentMethods, selectedPaymentCode]
  );
  const paymentFee = usePointsForStore ? 0 : Number(selectedPaymentMethod?.fee || 0);

  const promoDiscount = usePointsForStore ? 0 : Number(appliedPromo?.discount_amount || 0);
  const shippingDiscount =
    isStoreMode && !usePointsForStore && !isSelfPickup
      ? Math.min(Number(appliedShippingVoucher?.discount_amount || 0), shippingCost)
      : 0;

  const totalDiscount = catalogDiscount + promoDiscount + shippingDiscount;
  const finalTotal = Math.max(
    0,
    subtotal - promoDiscount + Math.max(0, shippingCost - shippingDiscount) + paymentFee
  );

  const selfPickupOption = shippingOptions.filter((s) => s.code === 'pickup_branch');
  const courierOptions = shippingOptions.filter((s) => s.code !== 'pickup_branch');

  const manualMethods = paymentMethods.filter((m) => m.group === 'manual');
  const duitkuMethods = paymentMethods.filter((m) => m.group === 'duitku');
  const groupedDuitku = useMemo(() => {
    const map = new Map<string, PaymentMethodOption[]>();
    duitkuMethods.forEach((m) => {
      const list = map.get(m.category) ?? [];
      list.push(m);
      map.set(m.category, list);
    });
    return Array.from(map.entries());
  }, [duitkuMethods]);

  // Step completion status (used for checkmarks in integrated sticky side panel & section headers)
  const stepCompletionMap = useMemo<Record<StepId, boolean>>(() => {
    const hasItems = isStoreMode ? selectedStoreItems.length > 0 : selectedPrograms.length > 0;
    const notesDone = interactedSteps.has('notes') || orderNotes.trim().length > 0;
    const addressDone = isSelfPickup
      ? Boolean(shippingName.trim() && shippingPhone.trim())
      : Boolean(shippingName.trim() && shippingPhone.trim() && shippingAddress.trim());
    const shippingDone = Boolean(selectedShippingOption);
    const voucherDone =
      interactedSteps.has('voucher') || Boolean(appliedPromo) || Boolean(appliedShippingVoucher);
    const paymentDone = usePointsForStore
      ? userPoints >= totalPointsNeeded
      : Boolean(selectedPaymentMethod);
    const summaryDone = false;

    return {
      items: hasItems,
      notes: notesDone,
      address: addressDone,
      shipping: shippingDone,
      voucher: voucherDone,
      payment: paymentDone,
      summary: summaryDone,
    };
  }, [
    isStoreMode,
    selectedStoreItems.length,
    selectedPrograms.length,
    interactedSteps,
    orderNotes,
    isSelfPickup,
    shippingName,
    shippingPhone,
    shippingAddress,
    selectedShippingOption,
    appliedPromo,
    appliedShippingVoucher,
    usePointsForStore,
    userPoints,
    totalPointsNeeded,
    selectedPaymentMethod,
  ]);

  const markInteracted = (stepId: StepId) => {
    setInteractedSteps((prev) => {
      if (prev.has(stepId)) return prev;
      const next = new Set(prev);
      next.add(stepId);
      return next;
    });
  };

  const scrollToStep = (stepId: StepId) => {
    setActiveStepId(stepId);
    setMobileMenuOpen(false);
    const el = sectionRefs.current[stepId];
    if (!el) return;
    isManualScrollingRef.current = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      isManualScrollingRef.current = false;
    }, 650);
  };

  const handleBackToCart = () => {
    setCartOpen(true);
    router.push(isStoreMode ? '/store' : '/programs');
  };

  const applyPromoCode = async (rawCode?: string) => {
    const code = (rawCode ?? promoInput).trim().toUpperCase();
    if (!code) {
      setPromoError('Masukkan kode promo terlebih dahulu.');
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    try {
      const res = await apiClient.checkout.validateVoucher({
        code,
        type: 'promo',
        scope: mode,
        subtotal,
        shipping_cost: shippingCost,
      });
      if (res?.data) {
        setAppliedPromo(res.data);
        setPromoInput(res.data.code);
        alertActions.success('Voucher diterapkan', `${res.data.code} berhasil memotong biaya pesanan.`);
      }
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(getErrorMessage(err, 'Kode promo tidak valid atau syarat belum terpenuhi.'));
    } finally {
      setPromoLoading(false);
    }
  };

  const applyShippingVoucher = async (rawCode?: string) => {
    const code = (rawCode ?? shippingVoucherInput).trim().toUpperCase();
    if (!code) {
      setShippingVoucherError('Masukkan kode voucher pengiriman terlebih dahulu.');
      return;
    }
    setShippingVoucherLoading(true);
    setShippingVoucherError(null);
    try {
      const res = await apiClient.checkout.validateVoucher({
        code,
        type: 'shipping',
        scope: 'store',
        subtotal,
        shipping_cost: shippingCost,
      });
      if (res?.data) {
        setAppliedShippingVoucher(res.data);
        setShippingVoucherInput(res.data.code);
        alertActions.success('Voucher ongkir diterapkan', `${res.data.code} berhasil memotong ongkos kirim.`);
      }
    } catch (err) {
      setAppliedShippingVoucher(null);
      setShippingVoucherError(
        getErrorMessage(err, 'Kode voucher pengiriman tidak valid atau syarat belum terpenuhi.')
      );
    } finally {
      setShippingVoucherLoading(false);
    }
  };

  // Clear or recalculate shipping voucher if shipping method changes
  useEffect(() => {
    if (!appliedShippingVoucher || !isStoreMode) return;
    if (shippingCost === 0) {
      setAppliedShippingVoucher(null);
      return;
    }
    let active = true;
    apiClient.checkout
      .validateVoucher({
        code: appliedShippingVoucher.code,
        type: 'shipping',
        scope: 'store',
        subtotal,
        shipping_cost: shippingCost,
      })
      .then((res) => {
        if (active && res?.data) setAppliedShippingVoucher(res.data);
      })
      .catch(() => {
        if (active) setAppliedShippingVoucher(null);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShippingCode, shippingCost]);

  const handleSubmitOrder = async () => {
    if (isStoreMode) {
      if (selectedStoreItems.length === 0) {
        alertActions.error('Belum ada produk dipilih', 'Pilih minimal 1 produk Store terlebih dahulu.');
        scrollToStep('items');
        return;
      }
      if (!shippingName.trim() || !shippingPhone.trim() || (!isSelfPickup && !shippingAddress.trim())) {
        alertActions.error(
          'Alamat belum lengkap',
          isSelfPickup
            ? 'Lengkapi nama & nomor WhatsApp penerima untuk pengambilan di kantor.'
            : 'Lengkapi nama, nomor WhatsApp, dan alamat pengiriman.'
        );
        scrollToStep('address');
        return;
      }
      if (usePointsForStore && userPoints < totalPointsNeeded) {
        alertActions.error(
          'Saldo poin tidak mencukupi',
          `Dibutuhkan ${totalPointsNeeded.toLocaleString('id-ID')} poin (saldo Anda ${userPoints.toLocaleString('id-ID')} poin).`
        );
        scrollToStep('payment');
        return;
      }
      if (!usePointsForStore && !selectedPaymentMethod) {
        alertActions.error('Metode pembayaran belum tersedia', 'Pilih metode pembayaran yang aktif.');
        scrollToStep('payment');
        return;
      }

      setProcessing(true);
      try {
        await apiClient.store.checkout({
          items: selectedStoreItems.map((item) => ({ product_id: item.id, quantity: item.quantity })),
          payment_method: usePointsForStore
            ? 'points'
            : selectedPaymentMethod?.group === 'manual'
              ? 'manual'
              : 'duitku',
          payment_channel: usePointsForStore ? undefined : selectedPaymentMethod?.code,
          shipping_method: selectedShippingCode,
          shipping_name: shippingName.trim(),
          shipping_phone: shippingPhone.trim(),
          shipping_address: isSelfPickup
            ? shippingAddress.trim() || 'Pengambilan Mandiri (Self-Service) di Kantor Cabang Arkanin'
            : shippingAddress.trim(),
          shipping_city: shippingCity.trim() || undefined,
          shipping_postal_code: shippingPostalCode.trim() || undefined,
          promo_code: !usePointsForStore ? appliedPromo?.code : undefined,
          shipping_voucher_code: !usePointsForStore && !isSelfPickup ? appliedShippingVoucher?.code : undefined,
          notes: orderNotes.trim() || undefined,
        });

        // Remove ONLY checked/ordered items — unchecked items remain safely in Cart!
        removeSelectedStoreItems();
        alertActions.success(
          'Pesanan Store berhasil dibuat',
          'Pesanan produk fisik Anda tercatat. Pantau status di Riwayat Pesanan.'
        );
        router.push('/store/orders');
      } catch (err) {
        alertActions.error('Checkout Store gagal', getErrorMessage(err, 'Gagal memproses pesanan Store.'));
      } finally {
        setProcessing(false);
      }
      return;
    }

    // Program checkout
    if (selectedPrograms.length === 0) {
      alertActions.error('Belum ada program dipilih', 'Pilih minimal 1 program terlebih dahulu.');
      scrollToStep('items');
      return;
    }
    if (!selectedPaymentMethod) {
      alertActions.error('Metode pembayaran belum tersedia', 'Pilih metode pembayaran yang aktif.');
      scrollToStep('payment');
      return;
    }

    setProcessing(true);
    try {
      const order = await createOrder({
        programs: selectedPrograms.map((p) => ({ id: p.id, quantity: 1 as const })),
        payment_provider: selectedPaymentMethod.provider,
        payment_channel: selectedPaymentMethod.code,
        promo_code: appliedPromo?.code,
        notes: orderNotes.trim() || undefined,
      });
      if (order) {
        // Remove ONLY ordered items — unchecked programs remain safely in Cart!
        if (programIdParam) {
          if (cartPrograms.some((c) => c.id === Number(programIdParam))) {
            removeCartProgram(Number(programIdParam));
          }
        } else {
          removeSelectedPrograms();
        }
        router.push(`/orders/${order.id}`);
      } else {
        alertActions.error('Checkout gagal', 'Order tidak dapat dibuat. Silakan coba kembali.');
      }
    } finally {
      setProcessing(false);
    }
  };

  if (authLoading || !mounted || (programIdParam && salesLoading && !currentProgram)) {
    return <PageLoader />;
  }

  // Empty guard — keep safe link back to cart / catalog
  const hasAnyItems = isStoreMode
    ? cartStoreItems.length > 0
    : Boolean(programIdParam && currentProgram) || cartPrograms.length > 0;

  if (!hasAnyItems) {
    return (
      <div className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 text-center">
        <div className="space-y-4">
          {isStoreMode ? (
            <Package className="mx-auto size-10 text-muted-foreground/60" />
          ) : (
            <BookOpen className="mx-auto size-10 text-muted-foreground/60" />
          )}
          <h1 className="text-2xl font-semibold text-foreground">
            {isStoreMode ? 'Belum ada produk Store di keranjang' : 'Belum ada program di keranjang'}
          </h1>
          <p className="text-sm text-muted-foreground">
            Tambahkan item ke keranjang terlebih dahulu sebelum melanjutkan checkout.
          </p>
          <div className="flex flex-col justify-center gap-2 sm:flex-row">
            <Button asChild className="min-h-11 sm:min-h-10">
              <Link href={isStoreMode ? '/store' : '/programs'}>
                {isStoreMode ? 'Pilih Produk di Store' : 'Telusuri Program'}
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleBackToCart}
              className="min-h-11 sm:min-h-10"
            >
              <ShoppingCart className="mr-2 size-4" />
              Buka Keranjang
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isStoreMode && programIdParam && currentProgram && Number(currentProgram.base_price) === 0) {
    return (
      <div className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 text-center">
        <div className="space-y-3">
          <h1 className="text-2xl font-semibold text-foreground">Program ini gratis</h1>
          <p className="text-sm text-muted-foreground">
            Program gratis langsung menggunakan flow enrollment tanpa membuat tagihan Order.
          </p>
          <Button asChild className="mt-2 min-h-10">
            <Link href={`/programs/${currentProgram.slug}`}>Kembali ke detail Program</Link>
          </Button>
        </div>
      </div>
    );
  }

  const completedCount = steps.filter((s) => stepCompletionMap[s.id]).length;

  const renderSectionBadge = (stepId: StepId) => {
    const stepDef = steps.find((s) => s.id === stepId);
    const Icon = stepDef?.icon ?? BookOpen;
    const isDone = stepCompletionMap[stepId];
    const isActive = activeStepId === stepId;
    return (
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
          isActive
            ? 'bg-primary text-primary-foreground'
            : isDone
              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
              : 'bg-secondary text-muted-foreground'
        }`}
      >
        <Icon className="size-3.5" />
      </span>
    );
  };

  return (
    <main className="mx-auto w-full max-w-7xl px-3.5 pb-28 pt-6 sm:px-6 md:pb-24 md:pt-8 lg:px-8">
      {/* Header + Safe Back to Cart */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-0.5">
        <button
          type="button"
          onClick={handleBackToCart}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground sm:text-sm"
        >
          <ArrowLeft className="size-4" />
          Kembali ke Keranjang
        </button>

        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {completedCount}/{steps.length} langkah siap
        </span>
      </div>

      <header className="mb-5 space-y-1 px-0.5 md:mb-6">
        <p className="text-xs font-medium tracking-wide text-muted-foreground">
          {isStoreMode ? 'Checkout Produk Fisik Store' : 'Checkout Program Digital'}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {isStoreMode ? 'Selesaikan Pesanan Store' : 'Selesaikan Pesanan Program'}
        </h1>
      </header>

      {/* Main Layout: Full-width on Mobile (floating hamburger menu at bottom-left), Sticky Side Step Panel on Desktop */}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[204px_minmax(0,1fr)] md:gap-5 lg:grid-cols-[200px_minmax(0,1fr)_308px] xl:grid-cols-[216px_minmax(0,1fr)_336px]">
        {/* DESKTOP STICKY SIDE STEP PANEL */}
        <aside
          aria-label="Panel langkah checkout"
          className="hidden md:sticky md:top-24 md:z-20 md:block"
        >
          <div className="rounded-2xl border border-border bg-card/95 p-3 shadow-sm backdrop-blur-md">
            <div className="mb-2.5 border-b border-border pb-2">
              <p className="text-xs font-semibold text-foreground">Langkah Checkout</p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {completedCount}/{steps.length} selesai
              </p>
            </div>

            <nav aria-label="Navigasi vertikal langkah checkout">
              <ol className="flex flex-col gap-1">
                {steps.map((step, idx) => {
                  const Icon = step.icon;
                  const isCurrent = activeStepId === step.id;
                  const isDone = stepCompletionMap[step.id];
                  return (
                    <li key={step.id} className="relative">
                      <button
                        type="button"
                        onClick={() => scrollToStep(step.id)}
                        aria-current={isCurrent ? 'step' : undefined}
                        aria-label={`${idx + 1}. ${step.label} — ${isCurrent ? 'Sedang dilihat' : isDone ? 'Sudah diisi' : 'Belum diisi'}`}
                        title={step.label}
                        className={`group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                          isCurrent
                            ? 'bg-primary text-primary-foreground font-semibold'
                            : isDone
                              ? 'text-foreground hover:bg-muted'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                      >
                        <span
                          className={`flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            isCurrent
                              ? 'bg-primary-foreground/15 text-primary-foreground'
                              : isDone
                                ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                                : 'bg-secondary text-muted-foreground'
                          }`}
                        >
                          <Icon className="size-3.5" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="truncate leading-tight">{step.shortLabel}</p>
                          <p
                            className={`text-[10px] leading-tight ${
                              isCurrent
                                ? 'text-primary-foreground/80'
                                : isDone
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-muted-foreground'
                            }`}
                          >
                            {isCurrent ? 'Aktif' : isDone ? 'Sudah diisi' : 'Belum diisi'}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
        </aside>

        {/* CENTER: ALL STEPS STACKED VERTICALLY */}
        <div className="min-w-0 space-y-4 sm:space-y-5">
          {/* STEP 1: ITEMS */}
          <section
            id="checkout-step-items"
            data-step-id="items"
            ref={(el) => {
              sectionRefs.current.items = el;
            }}
            className="scroll-mt-24"
          >
            <Card className="border-border bg-card shadow-none">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 p-4 pb-3 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-sm font-semibold sm:text-base">
                  {renderSectionBadge('items')}
                  <span>{isStoreMode ? 'Tentukan Produk Store' : 'Tentukan Program'}</span>
                </CardTitle>
                <Link
                  href={isStoreMode ? '/store' : '/programs'}
                  className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  {isStoreMode ? '+ Pilih produk lain' : '+ Telusuri program lain'}
                </Link>
              </CardHeader>
                  <CardContent className="divide-y divide-border p-4 pt-0 sm:p-6 sm:pt-0">
                    {isStoreMode ? (
                      cartStoreItems.map((product) => {
                        const checked = isItemSelected(product);
                        return (
                          <div
                            key={product.id}
                            className={`flex flex-wrap items-start gap-2.5 py-3 first:pt-1 last:pb-1 sm:flex-nowrap sm:gap-3 ${
                              checked ? '' : 'opacity-60'
                            }`}
                          >
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              aria-label={`Pilih ${product.name}`}
                              onClick={() => toggleStoreSelected(product.id)}
                              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                checked
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-background'
                              }`}
                            >
                              {checked && <Check className="size-3.5 stroke-[2.5]" />}
                            </button>

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-foreground">{product.name}</p>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                {formatRupiah(product.price_cash)} / pcs
                                {product.price_points > 0 &&
                                  ` · ${product.price_points.toLocaleString('id-ID')} poin`}
                              </p>
                            </div>

                            <div className="ml-auto flex shrink-0 items-center gap-2 pl-7 sm:ml-0 sm:pl-0">
                              <div className="flex items-center rounded-lg border border-border bg-background">
                                <button
                                  type="button"
                                  onClick={() => updateStoreItemQty(product.id, product.quantity - 1)}
                                  className="flex size-8 items-center justify-center rounded-l-lg hover:bg-muted"
                                  aria-label="Kurangi jumlah"
                                >
                                  <Minus className="size-3.5" />
                                </button>
                                <span className="w-7 text-center text-xs font-semibold tabular-nums">
                                  {product.quantity}
                                </span>
                                <button
                                  type="button"
                                  disabled={product.quantity >= product.stock}
                                  onClick={() => updateStoreItemQty(product.id, product.quantity + 1)}
                                  className="flex size-8 items-center justify-center rounded-r-lg hover:bg-muted disabled:opacity-40"
                                  aria-label="Tambah jumlah"
                                >
                                  <Plus className="size-3.5" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeCartStoreItem(product.id)}
                                aria-label={`Hapus ${product.name}`}
                                className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    ) : programIdParam && currentProgram ? (
                      <div className="flex items-start justify-between gap-3 py-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{currentProgram.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {[currentProgram.category_type, currentProgram.delivery_mode]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        <div className="text-right tabular-nums">
                          {currentProgram.original_price &&
                            Number(currentProgram.original_price) > Number(currentProgram.base_price) && (
                              <p className="text-[11px] text-muted-foreground line-through">
                                {formatRupiah(currentProgram.original_price)}
                              </p>
                            )}
                          <p className="text-sm font-semibold text-foreground">
                            {formatRupiah(currentProgram.base_price)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      cartPrograms.map((prog) => {
                        const checked = isItemSelected(prog);
                        const hasDisc =
                          prog.original_price && Number(prog.original_price) > Number(prog.base_price);
                        return (
                          <div
                            key={prog.id}
                            className={`flex items-start gap-3 py-3 first:pt-1 last:pb-1 ${
                              checked ? '' : 'opacity-60'
                            }`}
                          >
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              aria-label={`Pilih ${prog.name}`}
                              onClick={() => toggleProgramSelected(prog.id)}
                              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                checked
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-background'
                              }`}
                            >
                              {checked && <Check className="size-3.5 stroke-[2.5]" />}
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-foreground">{prog.name}</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {[prog.category_type, prog.delivery_mode].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <div className="text-right tabular-nums">
                                {hasDisc && (
                                  <p className="text-[11px] text-muted-foreground line-through">
                                    {formatRupiah(prog.original_price)}
                                  </p>
                                )}
                                <p className="text-sm font-semibold text-foreground">
                                  {formatRupiah(prog.base_price)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeCartProgram(prog.id)}
                                aria-label={`Hapus ${prog.name}`}
                                className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </CardContent>
              </Card>
          </section>

          {/* STEP: NOTES */}
          <section
            id="checkout-step-notes"
            data-step-id="notes"
            ref={(el) => {
              sectionRefs.current.notes = el;
            }}
            className="scroll-mt-24"
          >
            <Card className="border-border bg-card shadow-none">
              <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-sm font-semibold sm:text-base">
                  {renderSectionBadge('notes')}
                  <span>Catatan Pesanan (Opsional)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
                <Textarea
                  id="order-notes"
                  value={orderNotes}
                  onFocus={() => markInteracted('notes')}
                  onChange={(e) => {
                    markInteracted('notes');
                    setOrderNotes(e.target.value);
                  }}
                  rows={3}
                  placeholder={
                    isStoreMode
                      ? 'Contoh: bungkus rapi dengan bubble wrap, titip di satpam, atau catatan ukuran...'
                      : 'Contoh: preferensi jadwal batch malam, kebutuhan faktur, atau pesan untuk admin...'
                  }
                  className="bg-background text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Catatan ini akan tersimpan bersama pesanan Anda dan dapat dilihat oleh tim operasional.
                </p>
              </CardContent>
            </Card>
          </section>

          {/* STEP: ADDRESS (Store only, placed right AFTER order notes) */}
          {isStoreMode && (
            <section
              id="checkout-step-address"
              data-step-id="address"
              ref={(el) => {
                sectionRefs.current.address = el;
              }}
              className="scroll-mt-24"
            >
              <Card className="border-border bg-card shadow-none">
                <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                  <CardTitle className="flex items-center gap-2.5 text-sm font-semibold sm:text-base">
                    {renderSectionBadge('address')}
                    <span>Alamat Pengiriman / Kontak Penerima</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="ship-name" className="text-xs font-medium">
                          Nama Penerima *
                        </Label>
                        <Input
                          id="ship-name"
                          value={shippingName}
                          onChange={(e) => setShippingName(e.target.value)}
                          placeholder="Nama lengkap penerima"
                          className="min-h-11 bg-background"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="ship-phone" className="text-xs font-medium">
                          No. WhatsApp / HP *
                        </Label>
                        <Input
                          id="ship-phone"
                          value={shippingPhone}
                          onChange={(e) => setShippingPhone(e.target.value)}
                          placeholder="08xxxxxxxxxx"
                          className="min-h-11 bg-background"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ship-address" className="text-xs font-medium">
                        Alamat Lengkap {isSelfPickup ? '(opsional untuk ambil di kantor)' : '*'}
                      </Label>
                      <Textarea
                        id="ship-address"
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        rows={3}
                        placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan"
                        className="bg-background"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="ship-city" className="text-xs font-medium">
                          Kota / Kabupaten
                        </Label>
                        <Input
                          id="ship-city"
                          value={shippingCity}
                          onChange={(e) => setShippingCity(e.target.value)}
                          placeholder="Contoh: Jakarta Selatan"
                          className="min-h-11 bg-background"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="ship-postal" className="text-xs font-medium">
                          Kode Pos
                        </Label>
                        <Input
                          id="ship-postal"
                          value={shippingPostalCode}
                          onChange={(e) => setShippingPostalCode(e.target.value)}
                          placeholder="Contoh: 12820"
                          className="min-h-11 bg-background"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
            </section>
          )}

          {/* STEP: SHIPPING METHOD (Store only, placed right AFTER address) */}
          {isStoreMode && (
            <section
              id="checkout-step-shipping"
              data-step-id="shipping"
              ref={(el) => {
                sectionRefs.current.shipping = el;
              }}
              className="scroll-mt-24"
            >
              <Card className="border-border bg-card shadow-none">
                <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                  <CardTitle className="flex items-center gap-2.5 text-sm font-semibold sm:text-base">
                    {renderSectionBadge('shipping')}
                    <span>Metode Pengiriman</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5 p-4 pt-0 sm:p-6 sm:pt-0">
                    {/* Group 1: Self-Service Office Pickup */}
                    {selfPickupOption.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Self-Service · Pengambilan Mandiri di Kantor
                        </p>
                        {selfPickupOption.map((opt) => {
                          const active = selectedShippingCode === opt.code;
                          return (
                            <button
                              key={opt.code}
                              type="button"
                              onClick={() => setSelectedShippingCode(opt.code)}
                              className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                                active
                                  ? 'border-primary bg-primary/5'
                                  : 'border-border bg-background hover:border-foreground/30'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                                  <Building2 className="size-4" />
                                </span>
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{opt.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {opt.eta} · Ambil langsung di resepsionis kantor cabang tanpa biaya kirim
                                  </p>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                  Gratis
                                </span>
                                {active && <Check className="size-4 text-primary" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Group 2: Courier / Ekspedisi List */}
                    {courierOptions.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Daftar Ekspedisi Pengiriman
                        </p>
                        <div className="space-y-2">
                          {courierOptions.map((opt) => {
                            const active = selectedShippingCode === opt.code;
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                onClick={() => setSelectedShippingCode(opt.code)}
                                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                                  active
                                    ? 'border-primary bg-primary/5'
                                    : 'border-border bg-background hover:border-foreground/30'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
                                    <Truck className="size-4" />
                                  </span>
                                  <div>
                                    <p className="text-sm font-semibold text-foreground">{opt.name}</p>
                                    <p className="text-xs text-muted-foreground">Estimasi {opt.eta}</p>
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <span className="text-sm font-semibold tabular-nums text-foreground">
                                    {formatRupiah(opt.cost)}
                                  </span>
                                  {active && <Check className="size-4 text-primary" />}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
            </section>
          )}

          {/* STEP: VOUCHER */}
          <section
            id="checkout-step-voucher"
            data-step-id="voucher"
            ref={(el) => {
              sectionRefs.current.voucher = el;
            }}
            className="scroll-mt-24 space-y-4"
          >
                  {/* Promo Voucher Card */}
                  <Card className="border-border bg-card shadow-none">
                    <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                      <CardTitle className="flex items-center gap-2.5 text-sm font-semibold sm:text-base">
                        {renderSectionBadge('voucher')}
                        <span>{isStoreMode ? 'Voucher / Kode Promo & Ongkir' : 'Voucher / Kode Promo'}</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value.toUpperCase());
                            if (promoError) setPromoError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void applyPromoCode();
                            }
                          }}
                          placeholder="Masukkan kode promo publik / private"
                          className="min-h-11 bg-background font-mono uppercase tracking-wide"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          disabled={promoLoading || !promoInput.trim()}
                          onClick={() => void applyPromoCode()}
                          className="min-h-11 shrink-0 px-4 text-xs font-semibold"
                        >
                          {promoLoading ? <Loader2 className="size-4 animate-spin" /> : 'Gunakan'}
                        </Button>
                      </div>

                      {promoError && <p className="text-xs text-destructive">{promoError}</p>}

                      {appliedPromo && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                              {appliedPromo.code} · Hemat {formatRupiah(appliedPromo.discount_amount)}
                            </p>
                            <p className="truncate text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                              {appliedPromo.title}
                              {appliedPromo.visibility === 'private' ? ' (Voucher Private)' : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label="Hapus voucher promo"
                            onClick={() => {
                              setAppliedPromo(null);
                              setPromoInput('');
                            }}
                            className="rounded-md p-1 text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-300"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      )}

                      {publicPromoVouchers.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            Voucher Publik Tersedia
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {publicPromoVouchers.map((v) => {
                              const isApplied = appliedPromo?.code === v.code;
                              return (
                                <button
                                  key={v.code}
                                  type="button"
                                  onClick={() => void applyPromoCode(v.code)}
                                  className={`rounded-xl border p-3 text-left transition-colors ${
                                    isApplied
                                      ? 'border-emerald-500 bg-emerald-500/10'
                                      : 'border-dashed border-border bg-background hover:border-foreground/30'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs font-bold text-foreground">
                                      {v.code}
                                    </span>
                                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                      {isApplied ? 'Terpakai' : formatVoucherBenefit(v)}
                                    </span>
                                  </div>
                                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                                    {v.description}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Separate Shipping Voucher (Store + courier only) */}
                  {isStoreMode && !isSelfPickup && (
                    <Card className="border-border bg-card shadow-none">
                      <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                        <CardTitle className="flex items-center gap-2 text-base font-semibold">
                          <Truck className="size-4 text-sky-600 dark:text-sky-400" />
                          Voucher Pengiriman (Khusus Store)
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Input
                            value={shippingVoucherInput}
                            onChange={(e) => {
                              setShippingVoucherInput(e.target.value.toUpperCase());
                              if (shippingVoucherError) setShippingVoucherError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void applyShippingVoucher();
                              }
                            }}
                            placeholder="Masukkan kode voucher ongkir publik / private"
                            className="min-h-11 bg-background font-mono uppercase tracking-wide"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={shippingVoucherLoading || !shippingVoucherInput.trim()}
                            onClick={() => void applyShippingVoucher()}
                            className="min-h-11 shrink-0 px-4 text-xs font-semibold"
                          >
                            {shippingVoucherLoading ? <Loader2 className="size-4 animate-spin" /> : 'Gunakan'}
                          </Button>
                        </div>

                        {shippingVoucherError && (
                          <p className="text-xs text-destructive">{shippingVoucherError}</p>
                        )}

                        {appliedShippingVoucher && (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs">
                            <div className="min-w-0">
                              <p className="font-semibold text-sky-800 dark:text-sky-300">
                                {appliedShippingVoucher.code} · Potongan Ongkir {formatRupiah(shippingDiscount)}
                              </p>
                              <p className="truncate text-[11px] text-sky-700/80 dark:text-sky-300/80">
                                {appliedShippingVoucher.title}
                                {appliedShippingVoucher.visibility === 'private' ? ' (Voucher Private)' : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label="Hapus voucher pengiriman"
                              onClick={() => {
                                setAppliedShippingVoucher(null);
                                setShippingVoucherInput('');
                              }}
                              className="rounded-md p-1 text-sky-800 hover:bg-sky-500/20 dark:text-sky-300"
                            >
                              <X className="size-4" />
                            </button>
                          </div>
                        )}

                        {publicShippingVouchers.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                              Voucher Ongkir Publik Tersedia
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {publicShippingVouchers.map((v) => {
                                const isApplied = appliedShippingVoucher?.code === v.code;
                                return (
                                  <button
                                    key={v.code}
                                    type="button"
                                    onClick={() => void applyShippingVoucher(v.code)}
                                    className={`rounded-xl border p-3 text-left transition-colors ${
                                      isApplied
                                        ? 'border-sky-500 bg-sky-500/10'
                                        : 'border-dashed border-border bg-background hover:border-foreground/30'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-mono text-xs font-bold text-foreground">
                                        {v.code}
                                      </span>
                                      <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                                        {isApplied ? 'Terpakai' : formatVoucherBenefit(v)}
                                      </span>
                                    </div>
                                    <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                                      {v.description}
                                    </p>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {isStoreMode && isSelfPickup && (
                    <p className="rounded-xl border border-dashed border-border bg-background/60 p-3.5 text-xs text-muted-foreground">
                      Voucher pengiriman tidak diperlukan karena Anda memilih pengambilan mandiri gratis di kantor cabang.
                    </p>
                  )}
          </section>

          {/* STEP: PAYMENT METHOD */}
          <section
            id="checkout-step-payment"
            data-step-id="payment"
            ref={(el) => {
              sectionRefs.current.payment = el;
            }}
            className="scroll-mt-24"
          >
            <Card className="border-border bg-card shadow-none">
              <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-sm font-semibold sm:text-base">
                  {renderSectionBadge('payment')}
                  <span>Metode Pembayaran</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5 p-4 pt-0 sm:p-6 sm:pt-0">
                    {isStoreMode && (
                      <button
                        type="button"
                        onClick={() => setUsePointsForStore((prev) => !prev)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          usePointsForStore
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-border bg-background hover:border-foreground/30'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                            <Coins className="size-4" />
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-foreground">Tukar Poin Penuh</p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              Butuh {totalPointsNeeded.toLocaleString('id-ID')} poin · Saldo{' '}
                              {userPoints.toLocaleString('id-ID')} poin
                            </p>
                          </div>
                        </div>
                        {usePointsForStore && <Check className="size-4 shrink-0 text-amber-600" />}
                      </button>
                    )}

                    {!usePointsForStore && (
                      <>
                        {configLoading ? (
                          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                            <Spinner size="sm" />
                            Memuat metode pembayaran aktif...
                          </div>
                        ) : paymentMethods.length === 0 ? (
                          <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                            Semua metode pembayaran sedang dinonaktifkan sementara oleh Admin.
                          </p>
                        ) : (
                          <>
                            {manualMethods.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Manual Payment
                                </p>
                                {manualMethods.map((pm) => {
                                  const active = selectedPaymentCode === pm.code;
                                  const Icon = getPaymentCategoryIcon(pm.category, pm.group);
                                  return (
                                    <button
                                      key={pm.code}
                                      type="button"
                                      onClick={() => setSelectedPaymentCode(pm.code)}
                                      className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                                        active
                                          ? 'border-primary bg-primary/5'
                                          : 'border-border bg-background hover:border-foreground/30'
                                      }`}
                                    >
                                      <div className="flex items-start gap-3">
                                        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
                                          <Icon className="size-4" />
                                        </span>
                                        <div>
                                          <p className="text-sm font-semibold text-foreground">{pm.name}</p>
                                          <p className="mt-0.5 text-xs text-muted-foreground">
                                            {pm.description}
                                          </p>
                                        </div>
                                      </div>
                                      <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                                        {pm.fee === 0 ? 'Gratis' : `+${formatRupiah(pm.fee)}`}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {gatewaySettings.duitku_enabled && groupedDuitku.length > 0 ? (
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Duitku Payment Gateway
                                  </p>
                                  <span className="text-[11px] text-muted-foreground">
                                    QRIS · VA Bank · E-Wallet · Retail
                                  </span>
                                </div>
                                {groupedDuitku.map(([category, methods]) => (
                                  <div key={category} className="space-y-1.5">
                                    <p className="text-xs font-medium text-muted-foreground">{category}</p>
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                      {methods.map((pm) => {
                                        const active = selectedPaymentCode === pm.code;
                                        const Icon = getPaymentCategoryIcon(pm.category, pm.group);
                                        return (
                                          <button
                                            key={pm.code}
                                            type="button"
                                            onClick={() => setSelectedPaymentCode(pm.code)}
                                            className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                                              active
                                                ? 'border-primary bg-primary/5'
                                                : 'border-border bg-background hover:border-foreground/30'
                                            }`}
                                          >
                                            <div className="flex min-w-0 items-center gap-2.5">
                                              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
                                                <Icon className="size-4" />
                                              </span>
                                              <div className="min-w-0">
                                                <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
                                                  {pm.name}
                                                </p>
                                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                                  {pm.fee === 0 ? 'Gratis' : `Biaya ${formatRupiah(pm.fee)}`}
                                                </p>
                                              </div>
                                            </div>
                                            {active && <Check className="size-4 shrink-0 text-primary" />}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-border bg-muted/40 p-3.5 text-xs text-muted-foreground">
                                <Lock className="mt-0.5 size-4 shrink-0" />
                                <span>
                                  Pembayaran otomatis Duitku sedang dinonaktifkan sementara oleh Admin. Silakan gunakan metode pembayaran manual.
                                </span>
                              </div>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
          </section>

          {/* STEP: FINAL SUMMARY */}
          <section
            id="checkout-step-summary"
            data-step-id="summary"
            ref={(el) => {
              sectionRefs.current.summary = el;
            }}
            className="scroll-mt-24"
          >
            <Card className="border-border bg-card shadow-none">
              <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-sm font-semibold sm:text-base">
                  {renderSectionBadge('summary')}
                  <span>Rincian Akhir Pesanan</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-4 pt-0 text-sm sm:p-6 sm:pt-0">
                    {/* Items overview */}
                    <div className="space-y-1.5 rounded-xl border border-border bg-background/60 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {isStoreMode ? 'Produk Dipilih' : 'Program Dipilih'}
                      </p>
                      {isStoreMode
                        ? selectedStoreItems.map((item) => (
                            <div key={item.id} className="flex justify-between gap-2 text-xs">
                              <span className="text-foreground">
                                {item.name} × {item.quantity}
                              </span>
                              <span className="font-medium tabular-nums">
                                {formatRupiah(item.price_cash * item.quantity)}
                              </span>
                            </div>
                          ))
                        : selectedPrograms.map((p) => (
                            <div key={p.id} className="flex justify-between gap-2 text-xs">
                              <span className="text-foreground">{p.name}</span>
                              <span className="font-medium tabular-nums">{formatRupiah(p.base_price)}</span>
                            </div>
                          ))}
                    </div>

                    {/* Details overview */}
                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                      <div className="rounded-xl border border-border bg-background/60 p-3">
                        <p className="font-semibold text-foreground">Catatan Pesanan</p>
                        <p className="mt-1 text-muted-foreground">
                          {orderNotes.trim() || 'Tidak ada catatan.'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-background/60 p-3">
                        <p className="font-semibold text-foreground">Metode Pembayaran</p>
                        <p className="mt-1 text-muted-foreground">
                          {usePointsForStore
                            ? 'Tukar Poin Penuh'
                            : selectedPaymentMethod?.name || 'Belum dipilih'}
                        </p>
                      </div>
                      {isStoreMode && (
                        <>
                          <div className="rounded-xl border border-border bg-background/60 p-3">
                            <p className="font-semibold text-foreground">Penerima & Alamat</p>
                            <p className="mt-1 text-muted-foreground">
                              {shippingName || '-'} ({shippingPhone || '-'})
                              <br />
                              {isSelfPickup ? 'Ambil mandiri di kantor cabang' : shippingAddress || '-'}
                            </p>
                          </div>
                          <div className="rounded-xl border border-border bg-background/60 p-3">
                            <p className="font-semibold text-foreground">Pengiriman</p>
                            <p className="mt-1 text-muted-foreground">
                              {selectedShippingOption?.name || '-'} (
                              {shippingCost === 0 ? 'Gratis' : formatRupiah(shippingCost)})
                            </p>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Final Price Breakdown */}
                    <div className="space-y-2 border-t border-border pt-4">
                      {usePointsForStore ? (
                        <div className="flex items-baseline justify-between">
                          <span className="font-semibold text-foreground">Total Penukaran Poin</span>
                          <strong className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                            {totalPointsNeeded.toLocaleString('id-ID')} Poin
                          </strong>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between text-muted-foreground tabular-nums">
                            <span>Harga Awal</span>
                            <span>{formatRupiah(originalTotal)}</span>
                          </div>
                          {catalogDiscount > 0 && (
                            <div className="flex justify-between text-emerald-700 dark:text-emerald-400 tabular-nums">
                              <span>Diskon Katalog Program</span>
                              <span>-{formatRupiah(catalogDiscount)}</span>
                            </div>
                          )}
                          {promoDiscount > 0 && (
                            <div className="flex justify-between text-emerald-700 dark:text-emerald-400 tabular-nums">
                              <span>Diskon Voucher ({appliedPromo?.code})</span>
                              <span>-{formatRupiah(promoDiscount)}</span>
                            </div>
                          )}
                          {isStoreMode && (
                            <div className="flex justify-between text-muted-foreground tabular-nums">
                              <span>Ongkos Kirim ({selectedShippingOption?.name})</span>
                              <span>{shippingCost === 0 ? 'Gratis' : formatRupiah(shippingCost)}</span>
                            </div>
                          )}
                          {isStoreMode && shippingDiscount > 0 && (
                            <div className="flex justify-between text-sky-700 dark:text-sky-400 tabular-nums">
                              <span>Diskon Ongkir ({appliedShippingVoucher?.code})</span>
                              <span>-{formatRupiah(shippingDiscount)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-muted-foreground tabular-nums">
                            <span>Biaya Layanan</span>
                            <span>{paymentFee === 0 ? 'Gratis' : formatRupiah(paymentFee)}</span>
                          </div>
                          <Separator className="my-2" />
                          <div className="flex items-baseline justify-between">
                            <span className="font-semibold text-foreground">Harga Akhir</span>
                            <strong className="text-2xl font-bold tabular-nums text-foreground">
                              {formatRupiah(finalTotal)}
                            </strong>
                          </div>
                          {totalDiscount > 0 && (
                            <p className="text-right text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                              Total hemat {formatRupiah(totalDiscount)}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter className="flex flex-col gap-3 p-4 pt-2 sm:p-6 sm:pt-2">
                    <Button
                      size="lg"
                      disabled={processing || (!usePointsForStore && paymentMethods.length === 0)}
                      onClick={() => void handleSubmitOrder()}
                      className="min-h-12 w-full text-sm font-semibold"
                    >
                      {processing ? (
                        <>
                          <Spinner size="sm" variant="white" className="mr-2" />
                          Memproses Pesanan…
                        </>
                      ) : (
                        <>
                          Buat Pesanan Sekarang
                          <ArrowRight className="ml-2 size-4" />
                        </>
                      )}
                    </Button>
                    <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                      Total akhir, diskon & biaya diverifikasi ulang oleh server
                    </p>
                  </CardFooter>
                </Card>
          </section>

          <div className="flex justify-center pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={handleBackToCart}
              className="min-h-11 gap-1.5 px-4 text-xs font-medium sm:min-h-10"
            >
              <ShoppingCart className="size-4" />
              Ubah Pilihan di Keranjang
            </Button>
          </div>
        </div>

        {/* RIGHT: Persistent Summary Card on Desktop */}
        <Card className="hidden border-border bg-card shadow-none lg:sticky lg:top-24 lg:block">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Ringkasan Biaya</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {usePointsForStore ? (
              <>
                <div className="flex justify-between text-muted-foreground tabular-nums">
                  <span>Total Poin</span>
                  <span>{totalPointsNeeded.toLocaleString('id-ID')} Poin</span>
                </div>
                <Separator />
                <div className="flex items-baseline justify-between">
                  <span className="font-semibold">Harga Akhir</span>
                  <strong className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {totalPointsNeeded.toLocaleString('id-ID')} Poin
                  </strong>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between text-muted-foreground tabular-nums">
                  <span>Harga Awal</span>
                  <span>{formatRupiah(originalTotal)}</span>
                </div>
                {catalogDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400 tabular-nums">
                    <span>Diskon Katalog</span>
                    <span>-{formatRupiah(catalogDiscount)}</span>
                  </div>
                )}
                {promoDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400 tabular-nums">
                    <span>Voucher Promo</span>
                    <span>-{formatRupiah(promoDiscount)}</span>
                  </div>
                )}
                {isStoreMode && (
                  <div className="flex justify-between text-muted-foreground tabular-nums">
                    <span>Ongkos Kirim</span>
                    <span>{shippingCost === 0 ? 'Gratis' : formatRupiah(shippingCost)}</span>
                  </div>
                )}
                {isStoreMode && shippingDiscount > 0 && (
                  <div className="flex justify-between text-sky-700 dark:text-sky-400 tabular-nums">
                    <span>Voucher Ongkir</span>
                    <span>-{formatRupiah(shippingDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground tabular-nums">
                  <span>Biaya Layanan</span>
                  <span>{paymentFee === 0 ? 'Gratis' : formatRupiah(paymentFee)}</span>
                </div>
                <Separator className="my-2" />
                <div className="flex items-baseline justify-between">
                  <span className="font-semibold text-foreground">Harga Akhir</span>
                  <strong className="text-xl font-bold tabular-nums text-foreground">
                    {formatRupiah(finalTotal)}
                  </strong>
                </div>
                {totalDiscount > 0 && (
                  <p className="text-right text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                    Hemat {formatRupiah(totalDiscount)}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Mobile Backdrop when Floating Hamburger Step Menu is Open */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] md:hidden"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* MOBILE BOTTOM-LEFT FLOATING HAMBURGER STEP MENU */}
      <div
        ref={mobileMenuRef}
        aria-label="Menu navigasi langkah checkout"
        className="fixed bottom-[76px] left-3 z-40 md:hidden"
      >
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="absolute bottom-full left-0 mb-2.5 max-h-[60vh] w-[min(calc(100vw-24px),300px)] overflow-y-auto rounded-2xl border border-border bg-card/98 p-3 shadow-xl backdrop-blur-md"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-border pb-2">
                <div>
                  <p className="text-xs font-semibold text-foreground">Langkah Checkout</p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {completedCount}/{steps.length} selesai
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu langkah"
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <nav aria-label="Daftar langkah checkout">
                <ol className="flex flex-col gap-1">
                  {steps.map((step, idx) => {
                    const Icon = step.icon;
                    const isCurrent = activeStepId === step.id;
                    const isDone = stepCompletionMap[step.id];
                    return (
                      <li key={step.id}>
                        <button
                          type="button"
                          onClick={() => scrollToStep(step.id)}
                          aria-current={isCurrent ? 'step' : undefined}
                          aria-label={`${idx + 1}. ${step.label} — ${isCurrent ? 'Sedang dilihat' : isDone ? 'Sudah diisi' : 'Belum diisi'}`}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs transition-colors ${
                            isCurrent
                              ? 'bg-primary text-primary-foreground font-semibold'
                              : isDone
                                ? 'text-foreground hover:bg-muted'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                          }`}
                        >
                          <span
                            className={`flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                              isCurrent
                                ? 'bg-primary-foreground/15 text-primary-foreground'
                                : isDone
                                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-secondary text-muted-foreground'
                            }`}
                          >
                            <Icon className="size-3.5" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium leading-tight">{step.label}</p>
                            <p
                              className={`text-[10px] leading-tight ${
                                isCurrent
                                  ? 'text-primary-foreground/80'
                                  : isDone
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-muted-foreground'
                              }`}
                            >
                              {isCurrent ? 'Aktif' : isDone ? 'Sudah diisi' : 'Belum diisi'}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Tutup menu langkah checkout' : 'Buka menu langkah checkout'}
          className={`relative flex size-12 items-center justify-center rounded-2xl border shadow-lg backdrop-blur-md transition-colors ${
            mobileMenuOpen
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card/95 text-foreground hover:bg-muted'
          }`}
        >
          {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          <span
            className={`absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border px-1 text-[10px] font-bold tabular-nums shadow-sm ${
              completedCount === steps.length
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-border bg-background text-foreground'
            }`}
          >
            {completedCount}/{steps.length}
          </span>
        </button>
      </div>

      <ProcessingLoader
        isOpen={processing}
        title="Membuat pesanan"
        description="Mohon tunggu sebentar selagi kami memverifikasi voucher & rincian pembayaran…"
      />
    </main>
  );
}
