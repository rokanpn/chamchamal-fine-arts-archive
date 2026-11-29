import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { getSql, isDatabaseConfigured } from '@/lib/db';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS artworks (
    id TEXT PRIMARY KEY,
    slug TEXT,
    title JSONB,
    artist JSONB,
    "artistId" TEXT,
    "artistBio" JSONB,
    "artistGraduationYear" INTEGER,
    category TEXT,
    "categoryLabel" JSONB,
    department TEXT,
    "departmentLabel" JSONB,
    medium JSONB,
    year INTEGER,
    dimensions TEXT,
    width_cm NUMERIC,
    height_cm NUMERIC,
    "aspectRatio" TEXT,
    "thumbnailUrl" TEXT,
    "imageUrl" TEXT,
    "has3DModel" BOOLEAN DEFAULT false,
    "hasPedestal" BOOLEAN DEFAULT true,
    "modelScale" NUMERIC DEFAULT 1.0,
    "modelUrl" TEXT,
    "modelVertices" TEXT,
    "modelPolygons" TEXT,
    featured BOOLEAN DEFAULT false,
    description JSONB,
    "curatorialEssay" JSONB,
    "audioUrl" TEXT,
    "audioDurationSeconds" INTEGER,
    "videoUrl" TEXT,
    "videoTitle" JSONB,
    "curatorialPdfUrl" TEXT,
    "curatorialPdfFileName" TEXT,
    "locationInInstitute" JSONB,
    "provenancePedestal" TEXT,
    "physicalPlaqueCode" TEXT,
    "toolSlugs" JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_artworks_department ON artworks (department)`,
  `CREATE INDEX IF NOT EXISTS idx_artworks_created_at ON artworks (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS tools (
    id TEXT PRIMARY KEY,
    slug TEXT,
    name JSONB,
    category TEXT,
    "categoryLabel" JSONB,
    "imageUrl" TEXT,
    "galleryImages" JSONB,
    description JSONB,
    "historicalSignificance" JSONB,
    "bestPractices" JSONB,
    materials JSONB,
    origin JSONB,
    "usageInstructions" JSONB,
    "videoUrl" TEXT,
    "videoTitle" JSONB,
    "proTips" JSONB,
    "usedInArtworkSlugs" JSONB,
    "glbUrl" TEXT,
    "audioDuration" TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tools_created_at ON tools (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    slug TEXT,
    "fullName" JSONB,
    department JSONB,
    "graduationYear" INTEGER,
    "avatarUrl" TEXT,
    bio JSONB,
    statement JSONB,
    "studioLocation" JSONB,
    awards JSONB,
    "contactLinks" JSONB,
    cohort JSONB,
    "artworkSlugs" JSONB,
    email TEXT,
    disciplines JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_students_created_at ON students (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS faculty (
    id TEXT PRIMARY KEY,
    slug TEXT,
    name JSONB,
    role JSONB,
    department JSONB,
    "avatarUrl" TEXT,
    bio JSONB,
    "officeLocation" JSONB,
    "academicDegrees" JSONB,
    "contactEmail" TEXT,
    "order" INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_faculty_order ON faculty ("order" ASC)`,
  `CREATE TABLE IF NOT EXISTS collaborators (
    id TEXT PRIMARY KEY,
    slug TEXT,
    name JSONB,
    "artistTitle" JSONB,
    country JSONB,
    "avatarUrl" TEXT,
    bio JSONB,
    "curatorialSummary" JSONB,
    "collaborationYear" INTEGER,
    "collaborationType" TEXT,
    "collaborationTypeLabel" JSONB,
    "galleryPhotos" JSONB,
    featured BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_collaborators_year ON collaborators ("collaborationYear" DESC)`,
  `CREATE TABLE IF NOT EXISTS archive_settings (
    id TEXT PRIMARY KEY,
    value JSONB,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('super_admin', 'editor')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_admin_users_email ON admin_users (LOWER(email))`,
];

export async function POST(req: NextRequest) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'super_admin') {
    return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'DATABASE_URL is not configured.' },
      { status: 500 },
    );
  }

  try {
    const sql = getSql();
    for (const stmt of SCHEMA_STATEMENTS) {
      await sql.query(stmt);
    }

    return NextResponse.json({
      ok: true,
      statementsExecuted: SCHEMA_STATEMENTS.length,
    });
  } catch (err) {
    console.error('[admin/init-db] Error:', err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to initialize database schema.',
      },
      { status: 500 },
    );
  }
}
