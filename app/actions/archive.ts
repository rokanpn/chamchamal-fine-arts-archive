'use server';

import { revalidatePath } from 'next/cache';
import { dbQuery, isDatabaseConfigured } from '@/lib/db';
import { getAdminSessionFromCookies } from '@/lib/adminAuth';
import { normalizeR2UrlToProxy } from '@/lib/r2';
import { Artwork } from '@/data/artworks';
import { parseArtworkDimensions } from '@/lib/dimensions';
import { AtelierTool } from '@/data/tools';
import { StudentArtist } from '@/data/students';
import { FacultyMember } from '@/types/faculty';
import { Collaborator } from '@/types/collaborators';

function toJsonb(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return JSON.stringify(value);
}

function parseJsonArray<T = any>(value: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function parseJsonObject<T extends Record<string, any>>(value: unknown, fallback: T): T {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as T;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as T;
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/**
 * Safely parses any database field into a guaranteed non-null LocalizedString { ckb, ar, en }.
 */
function parseLocalizedString(
  field: any,
  defaultText: string = '',
): { ckb: string; ar: string; en: string } {
  if (!field) {
    return { ckb: defaultText, ar: defaultText, en: defaultText };
  }
  if (typeof field === 'string') {
    try {
      const parsed = JSON.parse(field);
      if (parsed && typeof parsed === 'object') {
        return {
          ckb: String(parsed.ckb || parsed.en || parsed.ar || defaultText),
          ar: String(parsed.ar || parsed.en || parsed.ckb || defaultText),
          en: String(parsed.en || parsed.ckb || parsed.ar || defaultText),
        };
      }
    } catch {
      // plain string
    }
    return { ckb: field, ar: field, en: field };
  }
  if (typeof field === 'object' && field !== null) {
    return {
      ckb: String(field.ckb || field.en || field.ar || defaultText),
      ar: String(field.ar || field.en || field.ckb || defaultText),
      en: String(field.en || field.ckb || field.ar || defaultText),
    };
  }
  return { ckb: defaultText, ar: defaultText, en: defaultText };
}

function triggerArchiveRevalidation(extraPaths: string[] = []) {
  const corePaths = [
    '/admin',
    '/admin/artworks',
    '/admin/tools',
    '/admin/students',
    '/admin/faculty',
    '/admin/collaborators',
    '/artworks',
    '/virtual-tour',
    '/tools',
    '/students',
    '/about/faculty',
    '/collaborators',
    '/',
  ];

  const allPaths = Array.from(new Set([...corePaths, ...extraPaths]));

  for (const path of allPaths) {
    try {
      revalidatePath(path);
    } catch (err) {
      console.warn(`[Revalidate] Failed for path ${path}:`, err);
    }
  }

  try {
    revalidatePath('/', 'layout');
  } catch (err) {
    console.warn('[Revalidate] Failed for root layout:', err);
  }
}

async function requireAdmin(): Promise<string | null> {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return 'Unauthorized: admin session required.';
  }
  if (!isDatabaseConfigured()) {
    return 'DATABASE_URL is not configured.';
  }
  return null;
}

async function requireSuperAdmin(): Promise<string | null> {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return 'Unauthorized: admin session required.';
  }
  if (session.role !== 'super_admin') {
    return 'Forbidden: super_admin access required.';
  }
  if (!isDatabaseConfigured()) {
    return 'DATABASE_URL is not configured.';
  }
  return null;
}

// ─────────────────────────────────────────────────────────────
// ARTWORKS SERVER ACTIONS
// ─────────────────────────────────────────────────────────────

export async function saveArtworkAction(
  artwork: Artwork,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    const rawW = artwork.width_cm != null ? Number(artwork.width_cm) : undefined;
    const rawH = artwork.height_cm != null ? Number(artwork.height_cm) : undefined;
    const parsedDims = parseArtworkDimensions(
      artwork.dimensions,
      rawW,
      rawH,
      artwork.aspectRatio,
    );
    const finalWidthCm = rawW ?? parsedDims.widthCm;
    const finalHeightCm = rawH ?? parsedDims.heightCm;
    const finalDimensions = artwork.dimensions || `${finalWidthCm} × ${finalHeightCm} cm`;

    await dbQuery(
      `INSERT INTO artworks (
        id, slug, title, artist, "artistId", "artistBio", "artistGraduationYear",
        category, "categoryLabel", department, "departmentLabel", medium, year,
        dimensions, width_cm, height_cm, "aspectRatio", "thumbnailUrl", "imageUrl",
        "has3DModel", "hasPedestal", "modelScale", "modelUrl", "modelVertices", "modelPolygons",
        featured, description, "curatorialEssay", "audioUrl", "audioDurationSeconds",
        "videoUrl", "videoTitle", "curatorialPdfUrl", "curatorialPdfFileName",
        "locationInInstitute", "provenancePedestal", "physicalPlaqueCode", "toolSlugs"
      ) VALUES (
        $1, $2, $3::jsonb, $4::jsonb, $5, $6::jsonb, $7,
        $8, $9::jsonb, $10, $11::jsonb, $12::jsonb, $13,
        $14, $15, $16, $17, $18, $19,
        $20, $21, $22, $23, $24, $25,
        $26, $27::jsonb, $28::jsonb, $29, $30,
        $31, $32::jsonb, $33, $34,
        $35::jsonb, $36, $37, $38::jsonb
      )
      ON CONFLICT (id) DO UPDATE SET
        slug = EXCLUDED.slug,
        title = EXCLUDED.title,
        artist = EXCLUDED.artist,
        "artistId" = EXCLUDED."artistId",
        "artistBio" = EXCLUDED."artistBio",
        "artistGraduationYear" = EXCLUDED."artistGraduationYear",
        category = EXCLUDED.category,
        "categoryLabel" = EXCLUDED."categoryLabel",
        department = EXCLUDED.department,
        "departmentLabel" = EXCLUDED."departmentLabel",
        medium = EXCLUDED.medium,
        year = EXCLUDED.year,
        dimensions = EXCLUDED.dimensions,
        width_cm = EXCLUDED.width_cm,
        height_cm = EXCLUDED.height_cm,
        "aspectRatio" = EXCLUDED."aspectRatio",
        "thumbnailUrl" = EXCLUDED."thumbnailUrl",
        "imageUrl" = EXCLUDED."imageUrl",
        "has3DModel" = EXCLUDED."has3DModel",
        "hasPedestal" = EXCLUDED."hasPedestal",
        "modelScale" = EXCLUDED."modelScale",
        "modelUrl" = EXCLUDED."modelUrl",
        "modelVertices" = EXCLUDED."modelVertices",
        "modelPolygons" = EXCLUDED."modelPolygons",
        featured = EXCLUDED.featured,
        description = EXCLUDED.description,
        "curatorialEssay" = EXCLUDED."curatorialEssay",
        "audioUrl" = EXCLUDED."audioUrl",
        "audioDurationSeconds" = EXCLUDED."audioDurationSeconds",
        "videoUrl" = EXCLUDED."videoUrl",
        "videoTitle" = EXCLUDED."videoTitle",
        "curatorialPdfUrl" = EXCLUDED."curatorialPdfUrl",
        "curatorialPdfFileName" = EXCLUDED."curatorialPdfFileName",
        "locationInInstitute" = EXCLUDED."locationInInstitute",
        "provenancePedestal" = EXCLUDED."provenancePedestal",
        "physicalPlaqueCode" = EXCLUDED."physicalPlaqueCode",
        "toolSlugs" = EXCLUDED."toolSlugs"`,
      [
        artwork.id,
        artwork.slug || artwork.id,
        toJsonb(artwork.title),
        toJsonb(artwork.artist),
        artwork.artistId || null,
        toJsonb(artwork.artistBio),
        artwork.artistGraduationYear ?? null,
        artwork.category || artwork.department || 'painting',
        toJsonb(artwork.categoryLabel),
        artwork.department || 'painting',
        toJsonb(artwork.departmentLabel),
        toJsonb(artwork.medium),
        Number(artwork.year) || new Date().getFullYear(),
        finalDimensions,
        finalWidthCm,
        finalHeightCm,
        artwork.aspectRatio || 'portrait',
        normalizeR2UrlToProxy(artwork.thumbnailUrl || artwork.imageUrl) || null,
        normalizeR2UrlToProxy(artwork.imageUrl) || null,
        Boolean(artwork.has3DModel || artwork.modelUrl),
        artwork.hasPedestal !== false,
        Number(artwork.modelScale) || 1.0,
        normalizeR2UrlToProxy(artwork.modelUrl) || null,
        artwork.modelVertices || null,
        artwork.modelPolygons || null,
        Boolean(artwork.featured),
        toJsonb(artwork.description || {}),
        toJsonb(artwork.curatorialEssay),
        normalizeR2UrlToProxy(artwork.audioUrl) || null,
        artwork.audioDurationSeconds ?? null,
        normalizeR2UrlToProxy(artwork.videoUrl) || null,
        toJsonb(artwork.videoTitle),
        normalizeR2UrlToProxy(artwork.curatorialPdfUrl) || null,
        artwork.curatorialPdfFileName || null,
        toJsonb(artwork.locationInInstitute),
        artwork.provenancePedestal || null,
        artwork.physicalPlaqueCode || null,
        toJsonb(artwork.toolSlugs || []),
      ],
    );

    triggerArchiveRevalidation([`/artworks/${artwork.slug}`]);
    return { success: true };
  } catch (err: any) {
    console.error('[saveArtworkAction] Exception:', err);
    return { success: false, error: err?.message || 'Failed to save artwork.' };
  }
}

export async function deleteArtworkAction(
  id: string,
  slug?: string,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery('DELETE FROM artworks WHERE id = $1 OR slug = $1', [id]);
    const extra = slug ? [`/artworks/${slug}`] : [];
    triggerArchiveRevalidation(extra);
    return { success: true };
  } catch (err: any) {
    console.error('[deleteArtworkAction] Exception:', err);
    return { success: false, error: err?.message || 'Failed to delete artwork.' };
  }
}

export async function toggle3DStatusAction(
  id: string,
  has3DModel: boolean,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery('UPDATE artworks SET "has3DModel" = $1 WHERE id = $2', [
      has3DModel,
      id,
    ]);
    triggerArchiveRevalidation();
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

// ─────────────────────────────────────────────────────────────
// TOOLS SERVER ACTIONS
// ─────────────────────────────────────────────────────────────

export async function saveToolAction(
  tool: AtelierTool,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery(
      `INSERT INTO tools (
        id, slug, name, category, "categoryLabel", "imageUrl", "galleryImages",
        description, "historicalSignificance", "bestPractices", materials, origin,
        "usageInstructions", "videoUrl", "videoTitle", "proTips",
        "usedInArtworkSlugs", "glbUrl", "audioDuration"
      ) VALUES (
        $1, $2, $3::jsonb, $4, $5::jsonb, $6, $7::jsonb,
        $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12::jsonb,
        $13::jsonb, $14, $15::jsonb, $16::jsonb,
        $17::jsonb, $18, $19
      )
      ON CONFLICT (id) DO UPDATE SET
        slug = EXCLUDED.slug,
        name = EXCLUDED.name,
        category = EXCLUDED.category,
        "categoryLabel" = EXCLUDED."categoryLabel",
        "imageUrl" = EXCLUDED."imageUrl",
        "galleryImages" = EXCLUDED."galleryImages",
        description = EXCLUDED.description,
        "historicalSignificance" = EXCLUDED."historicalSignificance",
        "bestPractices" = EXCLUDED."bestPractices",
        materials = EXCLUDED.materials,
        origin = EXCLUDED.origin,
        "usageInstructions" = EXCLUDED."usageInstructions",
        "videoUrl" = EXCLUDED."videoUrl",
        "videoTitle" = EXCLUDED."videoTitle",
        "proTips" = EXCLUDED."proTips",
        "usedInArtworkSlugs" = EXCLUDED."usedInArtworkSlugs",
        "glbUrl" = EXCLUDED."glbUrl",
        "audioDuration" = EXCLUDED."audioDuration"`,
      [
        tool.id,
        tool.slug || tool.id,
        toJsonb(tool.name),
        tool.category || 'painting',
        toJsonb(tool.categoryLabel),
        tool.imageUrl || null,
        toJsonb(tool.galleryImages || []),
        toJsonb(tool.description),
        toJsonb(tool.historicalSignificance),
        toJsonb(tool.bestPractices),
        toJsonb(tool.materials),
        toJsonb(tool.origin),
        toJsonb(tool.usageInstructions),
        tool.videoUrl || null,
        toJsonb(tool.videoTitle),
        toJsonb(tool.proTips || { ckb: [], ar: [], en: [] }),
        toJsonb(tool.usedInArtworkSlugs || []),
        tool.glbUrl || null,
        tool.audioDuration || null,
      ],
    );

    triggerArchiveRevalidation([`/tools/${tool.slug}`]);
    return { success: true };
  } catch (err: any) {
    console.error('[saveToolAction] Exception:', err);
    return { success: false, error: err?.message || 'Failed to save tool.' };
  }
}

export async function deleteToolAction(
  id: string,
  slug?: string,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery('DELETE FROM tools WHERE id = $1 OR slug = $1', [id]);
    const extra = slug ? [`/tools/${slug}`] : [];
    triggerArchiveRevalidation(extra);
    return { success: true };
  } catch (err: any) {
    console.error('[deleteToolAction] Exception:', err);
    return { success: false, error: err?.message };
  }
}

// ─────────────────────────────────────────────────────────────
// STUDENTS & ALUMNI SERVER ACTIONS
// ─────────────────────────────────────────────────────────────

export async function saveStudentAction(
  student: StudentArtist,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery(
      `INSERT INTO students (
        id, slug, "fullName", department, "graduationYear", "avatarUrl",
        bio, statement, "studioLocation", awards, "contactLinks",
        cohort, "artworkSlugs", email, disciplines
      ) VALUES (
        $1, $2, $3::jsonb, $4::jsonb, $5, $6,
        $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb,
        $12::jsonb, $13::jsonb, $14, $15::jsonb
      )
      ON CONFLICT (id) DO UPDATE SET
        slug = EXCLUDED.slug,
        "fullName" = EXCLUDED."fullName",
        department = EXCLUDED.department,
        "graduationYear" = EXCLUDED."graduationYear",
        "avatarUrl" = EXCLUDED."avatarUrl",
        bio = EXCLUDED.bio,
        statement = EXCLUDED.statement,
        "studioLocation" = EXCLUDED."studioLocation",
        awards = EXCLUDED.awards,
        "contactLinks" = EXCLUDED."contactLinks",
        cohort = EXCLUDED.cohort,
        "artworkSlugs" = EXCLUDED."artworkSlugs",
        email = EXCLUDED.email,
        disciplines = EXCLUDED.disciplines`,
      [
        student.id,
        student.slug || student.id,
        toJsonb(student.fullName),
        toJsonb(student.department),
        Number(student.graduationYear) || 2026,
        student.avatarUrl || null,
        toJsonb(student.bio),
        toJsonb(student.statement),
        toJsonb(student.studioLocation),
        toJsonb(student.awards || []),
        toJsonb(student.contactLinks || []),
        toJsonb(student.cohort),
        toJsonb(student.artworkSlugs || []),
        student.email || null,
        toJsonb(student.disciplines || []),
      ],
    );

    triggerArchiveRevalidation([`/students/${student.id}`]);
    return { success: true };
  } catch (err: any) {
    console.error('[saveStudentAction] Exception:', err);
    return { success: false, error: err?.message || 'Failed to save student.' };
  }
}

export async function deleteStudentAction(
  id: string,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery('DELETE FROM students WHERE id = $1 OR slug = $1', [id]);
    triggerArchiveRevalidation([`/students/${id}`]);
    return { success: true };
  } catch (err: any) {
    console.error('[deleteStudentAction] Exception:', err);
    return { success: false, error: err?.message };
  }
}

// ─────────────────────────────────────────────────────────────
// FACULTY & ADMINISTRATION SERVER ACTIONS
// ─────────────────────────────────────────────────────────────

export async function saveFacultyAction(
  member: FacultyMember,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery(
      `INSERT INTO faculty (
        id, slug, name, role, department, "avatarUrl", bio,
        "officeLocation", "academicDegrees", "contactEmail", "order"
      ) VALUES (
        $1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6, $7::jsonb,
        $8::jsonb, $9::jsonb, $10, $11
      )
      ON CONFLICT (id) DO UPDATE SET
        slug = EXCLUDED.slug,
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        department = EXCLUDED.department,
        "avatarUrl" = EXCLUDED."avatarUrl",
        bio = EXCLUDED.bio,
        "officeLocation" = EXCLUDED."officeLocation",
        "academicDegrees" = EXCLUDED."academicDegrees",
        "contactEmail" = EXCLUDED."contactEmail",
        "order" = EXCLUDED."order"`,
      [
        member.id,
        member.slug || member.id,
        toJsonb(member.name),
        toJsonb(member.role),
        toJsonb(member.department),
        member.avatarUrl || null,
        toJsonb(member.bio),
        toJsonb(member.officeLocation),
        toJsonb(member.academicDegrees || []),
        member.contactEmail || null,
        Number(member.order) || 0,
      ],
    );

    triggerArchiveRevalidation();
    return { success: true };
  } catch (err: any) {
    console.error('[saveFacultyAction] Exception:', err);
    return { success: false, error: err?.message };
  }
}

export async function deleteFacultyAction(
  id: string,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery('DELETE FROM faculty WHERE id = $1 OR slug = $1', [id]);
    triggerArchiveRevalidation();
    return { success: true };
  } catch (err: any) {
    console.error('[deleteFacultyAction] Exception:', err);
    return { success: false, error: err?.message };
  }
}

// ─────────────────────────────────────────────────────────────
// COLLABORATORS & VISITING ARTISTS SERVER ACTIONS
// ─────────────────────────────────────────────────────────────

export async function saveCollaboratorAction(
  collaborator: Collaborator,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery(
      `INSERT INTO collaborators (
        id, slug, name, "artistTitle", country, "avatarUrl", bio,
        "curatorialSummary", "collaborationYear", "collaborationType",
        "collaborationTypeLabel", "galleryPhotos", featured
      ) VALUES (
        $1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6, $7::jsonb,
        $8::jsonb, $9, $10,
        $11::jsonb, $12::jsonb, $13
      )
      ON CONFLICT (id) DO UPDATE SET
        slug = EXCLUDED.slug,
        name = EXCLUDED.name,
        "artistTitle" = EXCLUDED."artistTitle",
        country = EXCLUDED.country,
        "avatarUrl" = EXCLUDED."avatarUrl",
        bio = EXCLUDED.bio,
        "curatorialSummary" = EXCLUDED."curatorialSummary",
        "collaborationYear" = EXCLUDED."collaborationYear",
        "collaborationType" = EXCLUDED."collaborationType",
        "collaborationTypeLabel" = EXCLUDED."collaborationTypeLabel",
        "galleryPhotos" = EXCLUDED."galleryPhotos",
        featured = EXCLUDED.featured`,
      [
        collaborator.id,
        collaborator.slug || collaborator.id,
        toJsonb(collaborator.name),
        toJsonb(collaborator.artistTitle),
        toJsonb(collaborator.country),
        collaborator.avatarUrl || null,
        toJsonb(collaborator.bio),
        toJsonb(collaborator.curatorialSummary),
        Number(collaborator.collaborationYear) || 2026,
        collaborator.collaborationType || 'workshop',
        toJsonb(collaborator.collaborationTypeLabel),
        toJsonb(collaborator.galleryPhotos || []),
        Boolean(collaborator.featured),
      ],
    );

    triggerArchiveRevalidation();
    return { success: true };
  } catch (err: any) {
    console.error('[saveCollaboratorAction] Exception:', err);
    return { success: false, error: err?.message };
  }
}

export async function deleteCollaboratorAction(
  id: string,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery('DELETE FROM collaborators WHERE id = $1 OR slug = $1', [id]);
    triggerArchiveRevalidation();
    return { success: true };
  } catch (err: any) {
    console.error('[deleteCollaboratorAction] Exception:', err);
    return { success: false, error: err?.message };
  }
}

// ─────────────────────────────────────────────────────────────
// CONFIGURATION & SETTINGS SERVER ACTIONS
// ─────────────────────────────────────────────────────────────

export async function saveDepartmentConfigAction(
  config: Record<string, any>,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireSuperAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery(
      `INSERT INTO archive_settings (id, value, updated_at)
       VALUES ('departments_config', $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [toJsonb(config)],
    );

    triggerArchiveRevalidation();
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function saveGallerySettingsAction(
  settings: Record<string, any>,
): Promise<{ success: boolean; error?: string }> {
  const authErr = await requireSuperAdmin();
  if (authErr) return { success: false, error: authErr };

  try {
    await dbQuery(
      `INSERT INTO archive_settings (id, value, updated_at)
       VALUES ('gallery_settings', $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [toJsonb(settings)],
    );

    triggerArchiveRevalidation(['/virtual-tour']);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

// ─────────────────────────────────────────────────────────────
// SERVER-SIDE INITIAL DATA LOADER & PAGINATION
// ─────────────────────────────────────────────────────────────

const FALLBACK_ARTWORK_IMAGE =
  'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1200&q=80';

function mapRowToArtwork(row: any): Artwork {
  const rawW = row.width_cm != null ? Number(row.width_cm) : undefined;
  const rawH = row.height_cm != null ? Number(row.height_cm) : undefined;
  const parsedDims = parseArtworkDimensions(
    row.dimensions,
    rawW,
    rawH,
    row.aspectRatio,
  );
  const finalWidthCm = rawW ?? parsedDims.widthCm;
  const finalHeightCm = rawH ?? parsedDims.heightCm;

  const rawDept = row.department || row.category;
  const normalizedDept =
    rawDept === 'sculpture' || rawDept === 'ceramics' ? rawDept : 'painting';

  return {
    id: String(row.id),
    slug: row.slug || String(row.id),
    title: parseLocalizedString(row.title, 'Archival Artwork'),
    artist: parseLocalizedString(row.artist, 'Institute Artist'),
    artistId: row.artistId || 'faculty-collection',
    artistBio: parseLocalizedString(
      row.artistBio,
      'Alumnus of Chamchamal Fine Arts Institute',
    ),
    artistGraduationYear: Number(row.artistGraduationYear) || 2022,
    category: row.category || normalizedDept,
    categoryLabel: parseLocalizedString(
      row.categoryLabel,
      normalizedDept === 'sculpture'
        ? 'Sculpture'
        : normalizedDept === 'ceramics'
        ? 'Ceramics'
        : 'Painting',
    ),
    department: normalizedDept,
    departmentLabel: parseLocalizedString(row.departmentLabel, 'Fine Arts'),
    medium: parseLocalizedString(row.medium, 'Mixed Atelier Media'),
    year: Number(row.year) || 2026,
    dimensions: row.dimensions || `${finalWidthCm} × ${finalHeightCm} cm`,
    width_cm: finalWidthCm,
    height_cm: finalHeightCm,
    imageUrl:
      normalizeR2UrlToProxy(row.imageUrl || row.thumbnailUrl) || FALLBACK_ARTWORK_IMAGE,
    thumbnailUrl:
      normalizeR2UrlToProxy(row.thumbnailUrl || row.imageUrl) || FALLBACK_ARTWORK_IMAGE,
    aspectRatio: row.aspectRatio || 'portrait',
    has3DModel: Boolean(row.has3DModel || row.modelUrl),
    hasPedestal: row.hasPedestal !== false,
    modelScale: Number(row.modelScale) || 1.0,
    modelUrl: normalizeR2UrlToProxy(row.modelUrl) || undefined,
    modelVertices: row.modelVertices || undefined,
    modelPolygons: row.modelPolygons || undefined,
    featured: Boolean(row.featured),
    description: parseLocalizedString(row.description, ''),
    curatorialEssay: row.curatorialEssay
      ? parseLocalizedString(row.curatorialEssay, '')
      : undefined,
    audioUrl: normalizeR2UrlToProxy(row.audioUrl) || undefined,
    audioDurationSeconds: Number(row.audioDurationSeconds) || undefined,
    videoUrl: normalizeR2UrlToProxy(row.videoUrl) || undefined,
    videoTitle: row.videoTitle
      ? parseLocalizedString(row.videoTitle, '')
      : undefined,
    curatorialPdfUrl: normalizeR2UrlToProxy(row.curatorialPdfUrl) || undefined,
    curatorialPdfFileName: row.curatorialPdfFileName || undefined,
    locationInInstitute: parseLocalizedString(
      row.locationInInstitute,
      'Main Gallery Hall',
    ),
    provenancePedestal: row.provenancePedestal || 'GALLERY-PEDESTAL-1',
    physicalPlaqueCode: row.physicalPlaqueCode || `CFA-${row.year || 2026}-01`,
    atelierTools: [],
    toolSlugs: parseJsonArray<string>(row.toolSlugs, []),
  };
}

export async function fetchArtworkBySlugAction(slug: string): Promise<Artwork | null> {
  if (!slug || !isDatabaseConfigured()) return null;
  try {
    const rows = await dbQuery<any>(
      'SELECT * FROM artworks WHERE slug = $1 OR id = $1 LIMIT 1',
      [slug],
    );
    return rows[0] ? mapRowToArtwork(rows[0]) : null;
  } catch (err) {
    console.warn('[fetchArtworkBySlugAction] Database notice:', err);
    return null;
  }
}

export interface PaginatedArtworksResult {
  artworks: Artwork[];
  total: number;
  hasMore: boolean;
  limit: number;
  offset: number;
}

export async function fetchPaginatedArtworksAction(params: {
  limit?: number;
  offset?: number;
  department?: string;
  search?: string;
} = {}): Promise<PaginatedArtworksResult> {
  const limit = Math.min(60, Math.max(1, Number(params.limit) || 24));
  const offset = Math.max(0, Number(params.offset) || 0);
  const department = (params.department || 'all').toLowerCase().trim();
  const search = (params.search || '').trim();

  if (!isDatabaseConfigured()) {
    return { artworks: [], total: 0, hasMore: false, limit, offset };
  }

  try {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (department && department !== 'all') {
      values.push(department);
      conditions.push(`(LOWER(department) = $${values.length} OR LOWER(category) = $${values.length})`);
    }

    if (search) {
      values.push(`%${search}%`);
      const p = `$${values.length}`;
      conditions.push(
        `(title::text ILIKE ${p} OR artist::text ILIKE ${p} OR "departmentLabel"::text ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limitParamIdx = values.length + 1;
    const offsetParamIdx = values.length + 2;

    const [rows, countRows] = await Promise.all([
      dbQuery<any>(
        `SELECT id, slug, title, artist, "artistId", "artistGraduationYear",
                category, "categoryLabel", department, "departmentLabel",
                medium, year, dimensions, width_cm, height_cm, "aspectRatio",
                "thumbnailUrl", "imageUrl", "has3DModel", "hasPedestal",
                "modelScale", "modelUrl", featured, "locationInInstitute",
                "physicalPlaqueCode"
         FROM artworks
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}`,
        [...values, limit, offset],
      ),
      dbQuery<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM artworks ${whereClause}`,
        values,
      ),
    ]);

    const total = Number(countRows[0]?.total) || 0;
    const artworks = rows.map(mapRowToArtwork);
    return {
      artworks,
      total,
      hasMore: offset + artworks.length < total,
      limit,
      offset,
    };
  } catch (err) {
    console.warn('[fetchPaginatedArtworksAction] Database notice:', err);
    return { artworks: [], total: 0, hasMore: false, limit, offset };
  }
}

export interface LiveArchiveData {
  artworks: Artwork[] | null;
  tools: AtelierTool[] | null;
  students: StudentArtist[] | null;
  faculty: FacultyMember[] | null;
  collaborators: Collaborator[] | null;
  departmentsConfig: Record<string, any> | null;
  gallerySettings: Record<string, any> | null;
}

export async function fetchLiveArchiveDataAction(): Promise<LiveArchiveData> {
  const result: LiveArchiveData = {
    artworks: null,
    tools: null,
    students: null,
    faculty: null,
    collaborators: null,
    departmentsConfig: null,
    gallerySettings: null,
  };

  if (!isDatabaseConfigured()) {
    return result;
  }

  try {
    const [artData, toolData, stuData, facData, colData, settingsData] =
      await Promise.all([
        dbQuery<any>('SELECT * FROM artworks ORDER BY created_at DESC').catch(() => []),
        dbQuery<any>('SELECT * FROM tools ORDER BY created_at DESC').catch(() => []),
        dbQuery<any>('SELECT * FROM students ORDER BY created_at DESC').catch(() => []),
        dbQuery<any>('SELECT * FROM faculty ORDER BY "order" ASC').catch(() => []),
        dbQuery<any>('SELECT * FROM collaborators ORDER BY created_at DESC').catch(() => []),
        dbQuery<any>('SELECT * FROM archive_settings').catch(() => []),
      ]);

    if (artData.length > 0) {
      result.artworks = artData.map(mapRowToArtwork);
    }

    if (toolData.length > 0) {
      result.tools = toolData.map((row: any) => ({
        id: String(row.id),
        slug: row.slug || String(row.id),
        name: parseLocalizedString(row.name, 'Atelier Tool'),
        category: row.category || 'painting',
        categoryLabel: parseLocalizedString(row.categoryLabel, 'Tools'),
        imageUrl:
          row.imageUrl ||
          'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1200&q=80',
        galleryImages: parseJsonArray<string>(row.galleryImages, []),
        description: parseLocalizedString(row.description, ''),
        historicalSignificance: parseLocalizedString(row.historicalSignificance, ''),
        bestPractices: parseLocalizedString(row.bestPractices, ''),
        materials: parseLocalizedString(row.materials, ''),
        origin: parseLocalizedString(row.origin, ''),
        usageInstructions: parseLocalizedString(row.usageInstructions, ''),
        videoUrl: row.videoUrl || '',
        videoTitle: parseLocalizedString(row.videoTitle, ''),
        proTips: parseJsonObject(row.proTips, { ckb: [], ar: [], en: [] }),
        usedInArtworkSlugs: parseJsonArray<string>(row.usedInArtworkSlugs, []),
        glbUrl: row.glbUrl || '',
        audioDuration: row.audioDuration || '',
      }));
    }

    if (stuData.length > 0) {
      result.students = stuData.map((row: any) => ({
        id: String(row.id),
        slug: row.slug || String(row.id),
        fullName: parseLocalizedString(row.fullName, 'Student Artist'),
        department: parseLocalizedString(row.department, 'Fine Arts'),
        graduationYear: Number(row.graduationYear) || 2026,
        avatarUrl:
          row.avatarUrl ||
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
        bio: parseLocalizedString(row.bio, ''),
        statement: parseLocalizedString(row.statement, ''),
        studioLocation: parseLocalizedString(row.studioLocation, 'Chamchamal'),
        awards: parseJsonArray(row.awards, []),
        contactLinks: parseJsonArray(row.contactLinks, []),
        cohort: parseLocalizedString(row.cohort, 'Class of 2026'),
        artworkSlugs: parseJsonArray<string>(row.artworkSlugs, []),
        email: row.email || '',
        disciplines: parseJsonArray(row.disciplines, []),
      }));
    }

    if (facData.length > 0) {
      result.faculty = facData.map((row: any) => ({
        id: String(row.id),
        slug: row.slug || String(row.id),
        name: parseLocalizedString(row.name, 'Faculty Member'),
        role: parseLocalizedString(row.role, 'Faculty'),
        department: parseLocalizedString(row.department, 'Fine Arts'),
        avatarUrl:
          row.avatarUrl ||
          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80',
        bio: parseLocalizedString(row.bio, ''),
        officeLocation: parseLocalizedString(row.officeLocation, ''),
        academicDegrees: parseJsonArray(row.academicDegrees, []),
        contactEmail: row.contactEmail || '',
        order: Number(row.order) || 0,
      }));
    }

    if (colData.length > 0) {
      result.collaborators = colData.map((row: any) => ({
        id: String(row.id),
        slug: row.slug || String(row.id),
        name: parseLocalizedString(row.name, 'Visiting Artist'),
        artistTitle: parseLocalizedString(row.artistTitle, 'Collaborating Artist'),
        country: parseLocalizedString(row.country, 'Kurdistan'),
        avatarUrl:
          row.avatarUrl ||
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
        bio: parseLocalizedString(row.bio, ''),
        curatorialSummary: parseLocalizedString(row.curatorialSummary, ''),
        collaborationType: row.collaborationType || 'workshop',
        collaborationTypeLabel: parseLocalizedString(
          row.collaborationTypeLabel,
          'Workshop',
        ),
        collaborationYear: Number(row.collaborationYear) || 2026,
        galleryPhotos: parseJsonArray(row.galleryPhotos, []),
        featured: Boolean(row.featured),
      }));
    }

    for (const row of settingsData) {
      if (row.id === 'departments_config' && row.value) {
        result.departmentsConfig =
          typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
      } else if (row.id === 'gallery_settings' && row.value) {
        result.gallerySettings =
          typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
      }
    }
  } catch (err) {
    console.warn('[fetchLiveArchiveDataAction] Database notice:', err);
  }

  return result;
}
