import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import {
  createPresignedUploadToR2,
  deleteFromR2,
  getMimeType,
  isR2Configured,
  uploadToR2,
} from '@/lib/r2';

const MAX_STANDARD_BYTES = 20 * 1024 * 1024; // 20 MB
const MAX_3D_OR_VIDEO_BYTES = 80 * 1024 * 1024; // 80 MB

function sanitizeFolder(folder?: string | null): string {
  const cleaned = (folder || 'uploads')
    .toLowerCase()
    .replace(/[^a-z0-9/_-]/g, '')
    .replace(/^\/+|\/+$/g, '');
  return cleaned || 'uploads';
}

function buildObjectKey(folder: string, fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const baseName = fileName
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'media';
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${folder}/${unique}-${baseName}.${ext}`;
}

function isLargeMediaExtension(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return ['glb', 'gltf', 'mp4', 'webm'].includes(ext);
}

export async function POST(req: NextRequest) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: 'تکایە سەرەتا بچۆ ژوورەوە وەک ئەدمین.' },
      { status: 401 },
    );
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      {
        ok: false,
        error: 'ڕێکخستنەکانی Cloudflare R2 تەواو نین لە سێرڤەر.',
      },
      { status: 500 },
    );
  }

  try {
    const contentTypeHeader = req.headers.get('content-type') || '';

    // 1. JSON body -> generate presigned PUT URL for large files (e.g., .glb > 3.8MB)
    if (contentTypeHeader.includes('application/json')) {
      const body = await req.json().catch(() => null);
      const fileName = typeof body?.fileName === 'string' ? body.fileName : '';
      const folder = sanitizeFolder(typeof body?.folder === 'string' ? body.folder : 'uploads');
      const fileSize = typeof body?.fileSize === 'number' ? body.fileSize : 0;

      if (!fileName) {
        return NextResponse.json(
          { ok: false, error: 'ناوی فایل پێویستە.' },
          { status: 400 },
        );
      }

      const maxBytes = isLargeMediaExtension(fileName)
        ? MAX_3D_OR_VIDEO_BYTES
        : MAX_STANDARD_BYTES;

      if (fileSize > maxBytes) {
        const maxMb = Math.round(maxBytes / (1024 * 1024));
        return NextResponse.json(
          { ok: false, error: `قەبارەی فایل لە سنووری ${maxMb}MB زیاترە.` },
          { status: 413 },
        );
      }

      const mimeType = getMimeType(
        fileName,
        typeof body?.contentType === 'string' ? body.contentType : undefined,
      );
      const key = buildObjectKey(folder, fileName);
      const presigned = await createPresignedUploadToR2(key, mimeType);

      return NextResponse.json({
        ok: true,
        signedUrl: presigned.signedUrl,
        publicUrl: presigned.publicUrl,
        key: presigned.key,
        contentType: mimeType,
      });
    }

    // 2. Multipart FormData -> direct server-side upload to R2
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: 'هیچ فایلێک نەنێردراوە.' },
        { status: 400 },
      );
    }

    const folder = sanitizeFolder(
      typeof formData.get('folder') === 'string' ? String(formData.get('folder')) : 'uploads',
    );
    const maxBytes = isLargeMediaExtension(file.name)
      ? MAX_3D_OR_VIDEO_BYTES
      : MAX_STANDARD_BYTES;

    if (file.size > maxBytes) {
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      return NextResponse.json(
        { ok: false, error: `قەبارەی فایل لە سنووری ${maxMb}MB زیاترە.` },
        { status: 413 },
      );
    }

    const mimeType = getMimeType(file.name, file.type);
    const key = buildObjectKey(folder, file.name);
    const arrayBuffer = await file.arrayBuffer();
    const uploaded = await uploadToR2(key, Buffer.from(arrayBuffer), mimeType);

    return NextResponse.json({
      ok: true,
      publicUrl: uploaded.publicUrl,
      key: uploaded.key,
    });
  } catch (err) {
    console.error('[admin/upload] Error:', err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `هەڵە لە بارکردنی فایل: ${err.message}`
            : 'بارکردنی فایل سەرکەوتوو نەبوو.',
      },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    const keyOrUrl = typeof body?.keyOrUrl === 'string' ? body.keyOrUrl : '';
    if (!keyOrUrl) {
      return NextResponse.json({ ok: false, error: 'keyOrUrl is required' }, { status: 400 });
    }
    await deleteFromR2(keyOrUrl);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[admin/upload DELETE] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'Failed to delete object from R2.' },
      { status: 500 },
    );
  }
}
