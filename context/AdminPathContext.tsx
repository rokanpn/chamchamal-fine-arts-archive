'use client';

import React, { createContext, useContext } from 'react';
import { buildAdminPath, getPublicAdminBasePath } from '@/lib/adminPath';

const AdminPathContext = createContext<string | undefined>(undefined);

export function AdminPathProvider({
  initialBasePath,
  children,
}: {
  initialBasePath?: string;
  children: React.ReactNode;
}) {
  return (
    <AdminPathContext.Provider value={initialBasePath}>
      {children}
    </AdminPathContext.Provider>
  );
}

export function useAdminBasePath(): string {
  const fromServer = useContext(AdminPathContext);
  return fromServer || getPublicAdminBasePath();
}

export function useAdminPath() {
  const basePath = useAdminBasePath();
  return {
    basePath,
    adminPath: (subPath: string = '') => buildAdminPath(subPath, basePath),
  };
}
