import { NextResponse } from 'next/server';
import { fetchLiveArchiveDataAction } from '@/app/actions/archive';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await fetchLiveArchiveDataAction();
    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (err) {
    console.error('[api/archive/live] Error:', err);
    return NextResponse.json(
      {
        artworks: null,
        tools: null,
        students: null,
        faculty: null,
        collaborators: null,
        departmentsConfig: null,
        gallerySettings: null,
      },
      { status: 500 },
    );
  }
}
