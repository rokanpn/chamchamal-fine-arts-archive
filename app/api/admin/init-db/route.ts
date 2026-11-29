import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { getSql, isDatabaseConfigured } from '@/lib/db';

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
    const schemaPath = path.join(process.cwd(), 'sql', 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    const statements = schemaSql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.split('\n').every((l) => l.trim().startsWith('--') || l.trim() === ''));

    const sql = getSql();
    for (const stmt of statements) {
      await sql.query(stmt);
    }

    return NextResponse.json({
      ok: true,
      statementsExecuted: statements.length,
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
