import { NextRequest, NextResponse } from 'next/server';
import { getR2PublicUrl } from '@/lib/r2';

function resolveObjectKey(segments: string[] | undefined): string | null {
  if (!Array.isArray(segments) || segments.length === 0) return null;
  const decoded = segments.map((s) => decodeURIComponent(s));
  if (decoded.some((s) => !s || s === '.' || s === '..' || s.includes('\\'))) {
    return null;
  }
  return decoded.join('/');
}

function redirectToDirectR2(context: { params: { key?: string[] } }) {
  const key = resolveObjectKey(context.params?.key);
  if (!key) {
    return NextResponse.json({ ok: false, error: 'Invalid media key.' }, { status: 400 });
  }

  const directUrl = getR2PublicUrl(key);
  return NextResponse.redirect(directUrl, {
    status: 302,
    headers: {
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

export async function GET(
  _req: NextRequest,
  context: { params: { key?: string[] } },
) {
  return redirectToDirectR2(context);
}

export async function HEAD(
  _req: NextRequest,
  context: { params: { key?: string[] } },
) {
  return redirectToDirectR2(context);
}
