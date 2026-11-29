'use client';

import React from 'react';
import { ArtworkFormClient } from '@/components/admin/ArtworkFormClient';

interface ArtworkEditClientProps {
  slug: string;
}

export function ArtworkEditClient({ slug }: ArtworkEditClientProps) {
  return <ArtworkFormClient mode="edit" slug={slug} />;
}
