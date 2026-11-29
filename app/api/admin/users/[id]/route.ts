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

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } },
) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'super_admin') {
    return NextResponse.json(
      { ok: false, error: 'تەنها ئەدمینی سەرەکی دەتوانێت گۆڕانکاری بکات.' },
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
    const { id } = context.params;
    const body = await req.json().catch(() => null);

    if (typeof body?.is_active === 'boolean') {
      if (id === session.id && !body.is_active) {
        return NextResponse.json(
          { ok: false, error: 'ناتوانیت هەژماری خۆت ڕابگریت.' },
          { status: 400 },
        );
      }

      const updated = await dbQuery<PublicAdminUser>(
        `UPDATE admin_users
         SET is_active = $1
         WHERE id = $2
         RETURNING id, name, email, role, is_active, created_at`,
        [body.is_active, id],
      );

      if (updated.length === 0) {
        return NextResponse.json({ ok: false, error: 'بەکارهێنەر نەدۆزرایەوە.' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, user: updated[0] });
    }

    if (typeof body?.password === 'string') {
      if (body.password.length < 6) {
        return NextResponse.json(
          { ok: false, error: 'وشەی نهێنی دەبێت لانیکەم ٦ پیت بێت.' },
          { status: 400 },
        );
      }

      const passwordHash = hashPassword(body.password);
      const updated = await dbQuery<PublicAdminUser>(
        `UPDATE admin_users
         SET password_hash = $1
         WHERE id = $2
         RETURNING id, name, email, role, is_active, created_at`,
        [passwordHash, id],
      );

      if (updated.length === 0) {
        return NextResponse.json({ ok: false, error: 'بەکارهێنەر نەدۆزرایەوە.' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, user: updated[0] });
    }

    if (body?.role === 'super_admin' || body?.role === 'editor') {
      const updated = await dbQuery<PublicAdminUser>(
        `UPDATE admin_users
         SET role = $1
         WHERE id = $2
         RETURNING id, name, email, role, is_active, created_at`,
        [body.role, id],
      );

      if (updated.length === 0) {
        return NextResponse.json({ ok: false, error: 'بەکارهێنەر نەدۆزرایەوە.' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, user: updated[0] });
    }

    return NextResponse.json({ ok: false, error: 'داواکاری نادروستە.' }, { status: 400 });
  } catch (err) {
    console.error('[api/admin/users PATCH] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'نەتوانرا گۆڕانکاری جێبەجێ بکرێت.' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: { id: string } },
) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'super_admin') {
    return NextResponse.json(
      { ok: false, error: 'تەنها ئەدمینی سەرەکی دەتوانێت بەکارهێنەر بسڕێتەوە.' },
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
    const { id } = context.params;
    if (id === session.id) {
      return NextResponse.json(
        { ok: false, error: 'ناتوانیت هەژماری خۆت بسڕیتەوە.' },
        { status: 400 },
      );
    }

    const deleted = await dbQuery<{ id: string }>(
      'DELETE FROM admin_users WHERE id = $1 RETURNING id',
      [id],
    );
    if (deleted.length === 0) {
      return NextResponse.json({ ok: false, error: 'بەکارهێنەر نەدۆزرایەوە.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/admin/users DELETE] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'نەتوانرا بەکارهێنەر بسڕێتەوە.' },
      { status: 500 },
    );
  }
}
