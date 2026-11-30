'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useArchive } from '@/context/ArchiveContext';
import { useAdminBasePath } from '@/context/AdminPathContext';
import { AdminAuthGuard } from '@/components/admin/AdminAuthGuard';

export default function AdminLoginPage() {
  const { isAuthenticated } = useArchive();
  const router = useRouter();
  const adminBasePath = useAdminBasePath();

  // If already authenticated, redirect to configured secret admin portal
  React.useEffect(() => {
    if (isAuthenticated) {
      const params = new URLSearchParams(window.location.search);
      const nextPath = params.get('next');
      const safeNext =
        nextPath && (nextPath === adminBasePath || nextPath.startsWith(`${adminBasePath}/`))
          ? nextPath
          : adminBasePath;
      router.replace(safeNext);
      router.refresh();
    }
  }, [isAuthenticated, router, adminBasePath]);

  return (
    <AdminAuthGuard>
      <div className="text-center py-12">
        <span className="text-xs text-gold">Authenticated. Redirecting to Curatorial Dashboard...</span>
      </div>
    </AdminAuthGuard>
  );
}
