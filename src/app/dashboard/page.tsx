'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import ProtectedRoute from '@/components/ProtectedRoute';
import { Spinner } from '@/components/ui/loaders';

const ADMIN_ROLES = ['superadmin', 'admin', 'manajer_cabang', 'direktur'];

function DashboardPage() {
  const router = useRouter();
  const { user } = useAuthStore();

  const isAdmin = Boolean(user?.roles?.some((role) => ADMIN_ROLES.includes(role)));

  useEffect(() => {
    if (!user) return;
    if (isAdmin) {
      router.replace('/admin');
    } else {
      router.replace('/workspace');
    }
  }, [user, isAdmin, router]);

  return (
    <ProtectedRoute>
      <div className="py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="flex h-[50vh] items-center justify-center">
          <div className="text-center">
            <Spinner className="mx-auto mb-4" />
            <p>{isAdmin ? 'Mengarahkan ke Admin Panel…' : 'Membuka Workspace…'}</p>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

export default DashboardPage;
