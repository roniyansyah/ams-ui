'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageLoader } from '@/components/ui/loaders';
import { isItemSelected, useCartStore } from '@/store/useCartStore';

function CheckoutRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const items = useCartStore((s) => s.items);
  const storeItems = useCartStore((s) => s.storeItems);

  useEffect(() => {
    const type = searchParams.get('type');
    const programId = searchParams.get('program_id');

    if (programId) {
      router.replace(`/checkout/program?program_id=${encodeURIComponent(programId)}`);
      return;
    }
    if (type === 'store') {
      router.replace('/checkout/store');
      return;
    }
    if (type === 'program') {
      router.replace('/checkout/program');
      return;
    }

    const hasSelectedPrograms = items.some(isItemSelected);
    const hasSelectedStore = storeItems.some(isItemSelected);

    if (!hasSelectedPrograms && hasSelectedStore) {
      router.replace('/checkout/store');
    } else {
      router.replace('/checkout/program');
    }
  }, [router, searchParams, items, storeItems]);

  return <PageLoader text="Mengarahkan ke halaman checkout…" />;
}

export default function CheckoutIndexPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <CheckoutRedirect />
    </Suspense>
  );
}
