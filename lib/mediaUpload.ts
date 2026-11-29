'use client';

const DIRECT_MULTIPART_LIMIT_BYTES = 3.8 * 1024 * 1024; // 3.8 MB

export interface UploadMediaOptions {
  folder?: string;
  onProgress?: (percent: number) => void;
}

export interface UploadMediaResult {
  publicUrl: string;
  key: string;
}

function uploadWithXhr(
  url: string,
  method: 'POST' | 'PUT',
  body: FormData | File,
  headers: Record<string, string>,
  onProgress?: (percent: number) => void,
): Promise<{ status: number; responseText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      resolve({ status: xhr.status, responseText: xhr.responseText });
    };

    xhr.onerror = () => {
      reject(new Error('پەیوەندی تۆڕ سەرکەوتوو نەبوو لە کاتی بارکردنی فایل.'));
    };

    xhr.send(body);
  });
}

/**
 * Uploads any archive media (images, .glb/.gltf 3D models, audio, video, PDF) to Cloudflare R2
 * via `/api/admin/upload` (multipart for <= 3.8MB, presigned R2 PUT URL for larger files).
 */
export async function uploadMediaToR2(
  file: File,
  options: UploadMediaOptions = {},
): Promise<UploadMediaResult> {
  const folder = options.folder || 'uploads';
  const { onProgress } = options;

  if (file.size <= DIRECT_MULTIPART_LIMIT_BYTES) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);

    const res = await uploadWithXhr('/api/admin/upload', 'POST', formData, {}, onProgress);
    let data: any = null;
    try {
      data = JSON.parse(res.responseText);
    } catch {
      // ignore
    }

    if (res.status < 200 || res.status >= 300 || !data?.ok) {
      throw new Error(
        data?.error || `بارکردنی فایل سەرکەوتوو نەبوو (کۆدی ${res.status}).`,
      );
    }

    onProgress?.(100);
    return {
      publicUrl: data.publicUrl,
      key: data.key,
    };
  }

  // Large file (> 3.8 MB): request presigned R2 PUT URL
  const signRes = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type,
      fileSize: file.size,
      folder,
    }),
  });

  const signData = await signRes.json().catch(() => null);
  if (!signRes.ok || !signData?.ok || !signData?.signedUrl) {
    throw new Error(
      signData?.error || 'نەتوانرا لینکی بارکردن لە سێرڤەر دروست بکرێت.',
    );
  }

  const putRes = await uploadWithXhr(
    signData.signedUrl,
    'PUT',
    file,
    { 'Content-Type': signData.contentType || file.type || 'application/octet-stream' },
    onProgress,
  );

  if (putRes.status < 200 || putRes.status >= 300) {
    throw new Error(`بارکردن بۆ R2 سەرکەوتوو نەبوو (کۆدی ${putRes.status}).`);
  }

  onProgress?.(100);
  return {
    publicUrl: signData.publicUrl,
    key: signData.key,
  };
}
