import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionFromRequest, type AdminRole } from '@/lib/adminAuth';
import { dbQuery, isDatabaseConfigured } from '@/lib/db';
import { hashPassword } from '@/lib/password';

interface PublicAdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
}

async function ensureAdminUsersTable() {
  await dbQuery(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('super_admin', 'editor')),
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

export async function GET(req: NextRequest) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'super_admin') {
    return NextResponse.json(
      { ok: false, error: 'تەنها ئەدمینی سەرەکی دەتوانێت بەکارهێنەران ببینێت.' },
      { status: 403 },
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'DATABASE_URL is not configured.' },
      { status: 500 },
    );
  }

  try {
    await ensureAdminUsersTable();
    const users = await dbQuery<PublicAdminUser>(
      `SELECT id, name, email, role, is_active, created_at
       FROM admin_users
       ORDER BY created_at DESC`,
    );
    return NextResponse.json({ ok: true, users });
  } catch (err) {
    console.error('[api/admin/users GET] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'نەتوانرا لیستی بەکارهێنەران بهێنرێت.' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'super_admin') {
    return NextResponse.json(
      { ok: false, error: 'تەنها ئەدمینی سەرەکی دەتوانێت بەکارهێنەر زیاد بکات.' },
      { status: 403 },
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'DATABASE_URL is not configured.' },
      { status: 500 },
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const role: AdminRole = body?.role === 'super_admin' ? 'super_admin' : 'editor';

    if (!name || !email || !password) {
      return NextResponse.json(
        { ok: false, error: 'تکایە ناو، ئیمەیڵ و وشەی نهێنی پڕبکەرەوە.' },
        { status: 400 },
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { ok: false, error: 'وشەی نهێنی دەبێت لانیکەم ٦ پیت بێت.' },
        { status: 400 },
      );
    }

    const masterEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (masterEmail && email === masterEmail) {
      return NextResponse.json(
        { ok: false, error: 'ئەم ئیمەیڵە بۆ ئەدمینی سەرەکی سێرڤەر تەرخان کراوە.' },
        { status: 409 },
      );
    }

    await ensureAdminUsersTable();

    const existing = await dbQuery<{ id: string }>(
      'SELECT id FROM admin_users WHERE LOWER(email) = $1 LIMIT 1',
      [email],
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { ok: false, error: 'ئەم ئیمەیڵە پێشتر تۆمار کراوە.' },
        { status: 409 },
      );
    }

    const id = `adm_${crypto.randomUUID()}`;
    const passwordHash = hashPassword(password);

    const inserted = await dbQuery<PublicAdminUser>(
      `INSERT INTO admin_users (id, name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING id, name, email, role, is_active, created_at`,
      [id, name, email, passwordHash, role],
    );

    return NextResponse.json({ ok: true, user: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/users POST] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'نەتوانرا بەکارهێنەر زیاد بکرێت.' },
      { status: 500 },
    );
  }
}
