import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminCookieOptions,
  signAdminToken,
  verifyMasterAdminCredentials,
  type AdminRole,
} from '@/lib/adminAuth';
import { dbQuery, isDatabaseConfigured } from '@/lib/db';
import { verifyPassword } from '@/lib/password';

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: AdminRole;
  is_active: boolean;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const normalizedEmail = email.toLowerCase();

    if (!normalizedEmail || !password) {
      return NextResponse.json(
        { ok: false, error: 'تکایە ئیمەیڵ و وشەی نهێنی بنووسە.' },
        { status: 400 },
      );
    }

    // 1. Check Master Admin credentials from environment variables
    if (verifyMasterAdminCredentials(normalizedEmail, password)) {
      const sessionPayload = {
        id: 'master',
        name: 'ئەدمینی سەرەکی',
        email: normalizedEmail,
        role: 'super_admin' as const,
      };
      const token = await signAdminToken(sessionPayload);
      const response = NextResponse.json({
        ok: true,
        ...sessionPayload,
      });
      response.cookies.set({
        ...getAdminCookieOptions(),
        value: token,
      });
      return response;
    }

    // 2. Check Neon PostgreSQL `admin_users` table
    if (isDatabaseConfigured()) {
      try {
        const rows = await dbQuery<AdminUserRow>(
          `SELECT id, name, email, password_hash, role, is_active
           FROM admin_users
           WHERE LOWER(email) = $1
           LIMIT 1`,
          [normalizedEmail],
        );

        const user = rows[0];
        if (user) {
          if (!user.is_active) {
            return NextResponse.json(
              {
                ok: false,
                error: 'ئەم هەژمارە ڕاگیراوە. تکایە پەیوەندی بە ئەدمینی سەرەکی بکە.',
              },
              { status: 403 },
            );
          }

          if (verifyPassword(password, user.password_hash)) {
            const role: AdminRole = user.role === 'super_admin' ? 'super_admin' : 'editor';
            const sessionPayload = {
              id: user.id,
              name: user.name,
              email: user.email,
              role,
            };
            const token = await signAdminToken(sessionPayload);
            const response = NextResponse.json({
              ok: true,
              ...sessionPayload,
            });
            response.cookies.set({
              ...getAdminCookieOptions(),
              value: token,
            });
            return response;
          }
        }
      } catch (dbErr) {
        console.warn('[admin/login] admin_users lookup notice:', dbErr);
      }
    }

    return NextResponse.json(
      { ok: false, error: 'ئیمەیڵ یان وشەی نهێنی هەڵەیە.' },
      { status: 401 },
    );
  } catch (err) {
    console.error('[admin/login] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'هەڵەیەک لە چوونەژوورەوە ڕوویدا.' },
      { status: 500 },
    );
  }
}
