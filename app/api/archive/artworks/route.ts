import { NextRequest, NextResponse } from 'next/server';
import { fetchPaginatedArtworksAction } from '@/app/actions/archive';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const limit = Number(searchParams.get('limit')) || 24;
    const offset = Number(searchParams.get('offset')) || 0;
    const department = searchParams.get('dept') || 'all';
    const search = searchParams.get('q') || '';

    const data = await fetchPaginatedArtworksAction({
      limit,
      offset,
      department,
      search,
    });

    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (err) {
    console.error('[api/archive/artworks] Error:', err);
    return NextResponse.json(
      { artworks: [], total: 0, hasMore: false, limit: 24, offset: 0 },
      { status: 500 },
    );
  }
}
