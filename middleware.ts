import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Allow login, logout, and session check endpoints freely
  if (
    pathname === '/api/admin/login' ||
    pathname === '/api/admin/logout' ||
    pathname === '/api/admin/session'
  ) {
    return NextResponse.next();
  }

  const session = await getAdminSessionFromRequest(req);

  // Redirect already-authenticated admins away from /admin/login
  if (pathname === '/admin/login') {
    if (session) {
      return NextResponse.redirect(new URL('/admin', req.url));
    }
    return NextResponse.next();
  }

  // Protect all /api/admin/* routes
  if (pathname.startsWith('/api/admin')) {
    if (!session) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (pathname.startsWith('/api/admin/users') && session.role !== 'super_admin') {
      return NextResponse.json(
        { ok: false, error: 'Forbidden: super_admin access required.' },
        { status: 403 },
      );
    }
    return NextResponse.next();
  }

  // Protect all /admin/* routes
  if (pathname.startsWith('/admin')) {
    if (!session) {
      const loginUrl = new URL('/admin/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (pathname.startsWith('/admin/users') && session.role !== 'super_admin') {
      return NextResponse.redirect(new URL('/admin', req.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
