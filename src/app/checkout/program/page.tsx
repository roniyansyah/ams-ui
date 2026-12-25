'use client';

import { Suspense } from 'react';
import { StepCheckoutFlow } from '@/components/checkout/StepCheckoutFlow';
import { PageLoader } from '@/components/ui/loaders';

export default function ProgramCheckoutPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StepCheckoutFlow mode="program" />
    </Suspense>
  );
}
