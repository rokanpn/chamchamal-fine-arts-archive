import type { MetadataRoute } from 'next';
import { ARTWORKS_DATA } from '@/data/artworks';
import { STUDENTS_DATA } from '@/data/students';
import { TOOLS_DATA } from '@/data/tools';
import { dbQuery, isDatabaseConfigured } from '@/lib/db';

const SITE_URL = 'https://archive.chamchamal-arts.workers.dev';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/virtual-tour`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/artworks`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/artworks?dept=painting`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/artworks?dept=sculpture`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/artworks?dept=ceramics`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/students`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/tools`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/about/faculty`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.75,
    },
    {
      url: `${SITE_URL}/collaborators`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.75,
    },
  ];

  let artworkSlugs = ARTWORKS_DATA.map((a) => a.slug);
  let studentIds = STUDENTS_DATA.map((s) => s.id);
  let toolSlugs = TOOLS_DATA.map((t) => t.slug);

  if (isDatabaseConfigured()) {
    try {
      const [dbArts, dbStus, dbTools] = await Promise.all([
        dbQuery<{ slug: string }>('SELECT slug FROM artworks ORDER BY created_at DESC LIMIT 500').catch(() => []),
        dbQuery<{ id: string }>('SELECT id FROM students ORDER BY created_at DESC LIMIT 200').catch(() => []),
        dbQuery<{ slug: string }>('SELECT slug FROM tools ORDER BY created_at DESC LIMIT 200').catch(() => []),
      ]);
      if (dbArts.length > 0) artworkSlugs = Array.from(new Set([...dbArts.map((r) => r.slug).filter(Boolean), ...artworkSlugs]));
      if (dbStus.length > 0) studentIds = Array.from(new Set([...dbStus.map((r) => r.id).filter(Boolean), ...studentIds]));
      if (dbTools.length > 0) toolSlugs = Array.from(new Set([...dbTools.map((r) => r.slug).filter(Boolean), ...toolSlugs]));
    } catch {
      // Fallback to static slugs if DB unavailable during build
    }
  }

  const dynamicRoutes: MetadataRoute.Sitemap = [
    ...artworkSlugs.map((slug) => ({
      url: `${SITE_URL}/artworks/${slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.75,
    })),
    ...studentIds.map((id) => ({
      url: `${SITE_URL}/students/${id}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.65,
    })),
    ...toolSlugs.map((slug) => ({
      url: `${SITE_URL}/tools/${slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.65,
    })),
  ];

  return [...staticRoutes, ...dynamicRoutes];
}
