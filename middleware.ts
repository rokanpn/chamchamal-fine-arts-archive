import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import {
  DEFAULT_ADMIN_SECRET_PATH,
  normalizeAdminPathSegment,
} from '@/lib/adminPath';

const NOINDEX_HEADER = 'noindex, nofollow';

function withNoIndex<T extends NextResponse>(res: T): T {
  res.headers.set('X-Robots-Tag', NOINDEX_HEADER);
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const rawSecret = normalizeAdminPathSegment(
    process.env.ADMIN_SECRET_PATH ||
      process.env.NEXT_PUBLIC_ADMIN_PATH ||
      DEFAULT_ADMIN_SECRET_PATH,
  );
  const secretPath =
    rawSecret && rawSecret !== 'admin' ? rawSecret : DEFAULT_ADMIN_SECRET_PATH;
  const secretPrefix = `/${secretPath}`;

  // 1. Block direct /admin and /admin/* access with immediate 404
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Robots-Tag': NOINDEX_HEADER,
      },
    });
  }

  // 2. Keep /api/admin/* server-side auth intact
  if (pathname.startsWith('/api/admin')) {
    if (
      pathname === '/api/admin/login' ||
      pathname === '/api/admin/logout' ||
      pathname === '/api/admin/session'
    ) {
      return withNoIndex(NextResponse.next());
    }

    const session = await getAdminSessionFromRequest(req);
    if (!session) {
      return withNoIndex(
        NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 }),
      );
    }
    if (pathname.startsWith('/api/admin/users') && session.role !== 'super_admin') {
      return withNoIndex(
        NextResponse.json(
          { ok: false, error: 'Forbidden: super_admin access required.' },
          { status: 403 },
        ),
      );
    }
    return withNoIndex(NextResponse.next());
  }

  // 3. Handle secret admin portal URL: /${secretPath} and /${secretPath}/*
  const isSecretAdminRoute =
    pathname === secretPrefix || pathname.startsWith(`${secretPrefix}/`);

  if (isSecretAdminRoute) {
    const subPath = pathname.slice(secretPrefix.length);
    const normalizedSubPath = subPath === '/' ? '' : subPath;
    const internalAdminPath = `/admin${normalizedSubPath}`;

    const session = await getAdminSessionFromRequest(req);

    // Redirect already-authenticated admins away from /${secretPath}/login
    if (internalAdminPath === '/admin/login') {
      if (session) {
        return withNoIndex(NextResponse.redirect(new URL(secretPrefix, req.url)));
      }
      const rewriteUrl = req.nextUrl.clone();
      rewriteUrl.pathname = '/admin/login';
      const requestHeaders = new Headers(req.headers);
      requestHeaders.set('x-admin-portal-path', secretPrefix);
      return withNoIndex(
        NextResponse.rewrite(rewriteUrl, {
          request: { headers: requestHeaders },
        }),
      );
    }

    // Require valid admin session for all other /${secretPath}/* routes
    if (!session) {
      const loginUrl = new URL(`${secretPrefix}/login`, req.url);
      loginUrl.searchParams.set('next', pathname);
      return withNoIndex(NextResponse.redirect(loginUrl));
    }

    if (internalAdminPath.startsWith('/admin/users') && session.role !== 'super_admin') {
      return withNoIndex(NextResponse.redirect(new URL(secretPrefix, req.url)));
    }

    // Rewrite /${secretPath}... -> /admin... while preserving query params
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = internalAdminPath;
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set('x-admin-portal-path', secretPrefix);

    return withNoIndex(
      NextResponse.rewrite(rewriteUrl, {
        request: { headers: requestHeaders },
      }),
    );
  }

  // 4. Strip any spoofed internal admin header on public requests
  if (req.headers.has('x-admin-portal-path')) {
    const requestHeaders = new Headers(req.headers);
    requestHeaders.delete('x-admin-portal-path');
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest\\.json|sw\\.js|robots\\.txt|sitemap\\.xml|fonts/|icons/|textures/|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|mp4|webm|glb|gltf|woff|woff2|ttf|otf|css|map|html)$).*)',
  ],
};
