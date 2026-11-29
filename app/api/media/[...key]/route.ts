import { NextRequest, NextResponse } from 'next/server';
import { fetchObjectFromR2, getMimeType, isR2Configured } from '@/lib/r2';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Content-Type',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type',
};

function resolveObjectKey(segments: string[] | undefined): string | null {
  if (!Array.isArray(segments) || segments.length === 0) return null;
  const decoded = segments.map((s) => decodeURIComponent(s));
  if (decoded.some((s) => !s || s === '.' || s === '..' || s.includes('\\'))) {
    return null;
  }
  return decoded.join('/');
}

async function handleProxy(
  req: NextRequest,
  context: { params: { key?: string[] } },
  method: 'GET' | 'HEAD',
) {
  if (!isR2Configured()) {
    return NextResponse.json(
      { ok: false, error: 'Cloudflare R2 is not configured.' },
      { status: 500, headers: CORS_HEADERS },
    );
  }

  const key = resolveObjectKey(context.params?.key);
  if (!key) {
    return NextResponse.json(
      { ok: false, error: 'Invalid media key.' },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  try {
    const rangeHeader = req.headers.get('range');
    const r2Response = await fetchObjectFromR2(key, rangeHeader, method);

    if (r2Response.status === 404) {
      return NextResponse.json(
        { ok: false, error: 'Media object not found.' },
        { status: 404, headers: CORS_HEADERS },
      );
    }

    if (!r2Response.ok && r2Response.status !== 206) {
      return NextResponse.json(
        { ok: false, error: `R2 fetch error (${r2Response.status}).` },
        { status: r2Response.status, headers: CORS_HEADERS },
      );
    }

    const headers = new Headers(CORS_HEADERS);
    const upstreamType = r2Response.headers.get('content-type');
    const resolvedType =
      upstreamType && upstreamType !== 'application/octet-stream'
        ? upstreamType
        : getMimeType(key, upstreamType || undefined);

    headers.set('Content-Type', resolvedType);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Accept-Ranges', 'bytes');

    const contentLength = r2Response.headers.get('content-length');
    if (contentLength) headers.set('Content-Length', contentLength);

    const contentRange = r2Response.headers.get('content-range');
    if (contentRange) headers.set('Content-Range', contentRange);

    const etag = r2Response.headers.get('etag');
    if (etag) headers.set('ETag', etag);

    return new NextResponse(method === 'HEAD' ? null : r2Response.body, {
      status: r2Response.status,
      headers,
    });
  } catch (err) {
    console.error('[api/media] Proxy error:', err);
    return NextResponse.json(
      { ok: false, error: 'Failed to stream media from Cloudflare R2.' },
      { status: 502, headers: CORS_HEADERS },
    );
  }
}

export async function GET(
  req: NextRequest,
  context: { params: { key?: string[] } },
) {
  return handleProxy(req, context, 'GET');
}

export async function HEAD(
  req: NextRequest,
  context: { params: { key?: string[] } },
) {
  return handleProxy(req, context, 'HEAD');
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}
