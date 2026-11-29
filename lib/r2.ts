import { AwsClient } from 'aws4fetch';

const MIME_MAP: Record<string, string> = {
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  webm: 'video/webm',
  pdf: 'application/pdf',
};

function getR2Endpoint(): string {
  const explicitEndpoint = process.env.R2_ENDPOINT?.trim().replace(/\/+$/, '');
  if (explicitEndpoint) {
    return explicitEndpoint;
  }
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  if (accountId) {
    return `https://${accountId}.r2.cloudflarestorage.com`;
  }
  return '';
}

export function isR2Configured(): boolean {
  return Boolean(
    getR2Endpoint() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET_NAME?.trim(),
  );
}

function getR2Config() {
  const endpoint = getR2Endpoint();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = process.env.R2_BUCKET_NAME?.trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucketName) {
    throw new Error('Cloudflare R2 environment variables are not fully configured.');
  }

  return { endpoint, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

let cachedClient: AwsClient | null = null;
let cachedCredKey = '';

function getAwsClient(): AwsClient {
  const { accessKeyId, secretAccessKey } = getR2Config();
  const credKey = `${accessKeyId}:${secretAccessKey}`;
  if (!cachedClient || cachedCredKey !== credKey) {
    cachedClient = new AwsClient({
      accessKeyId,
      secretAccessKey,
      service: 's3',
      region: 'auto',
    });
    cachedCredKey = credKey;
  }
  return cachedClient;
}

function buildObjectApiUrl(key: string): string {
  const { endpoint, bucketName } = getR2Config();
  const encodedKey = key
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${endpoint}/${encodeURIComponent(bucketName)}/${encodedKey}`;
}

export function getMimeType(fileName: string, fallback?: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (ext && MIME_MAP[ext]) {
    return MIME_MAP[ext];
  }
  return fallback || 'application/octet-stream';
}

export function getMediaProxyPath(key: string): string {
  return `/api/media/${key.replace(/^\/+/, '')}`;
}

export function getR2PublicUrl(key: string): string {
  // Always serve via same-origin proxy so WebGL, TextureLoader, GLTFLoader, and <model-viewer>
  // never encounter cross-origin R2 CORS blocks or public-bucket restrictions.
  return getMediaProxyPath(key);
}

export function normalizeR2UrlToProxy(url: string | undefined | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/api/media/') || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  const configuredPublicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (configuredPublicUrl && trimmed.startsWith(configuredPublicUrl)) {
    const key = trimmed.slice(configuredPublicUrl.length).replace(/^\/+/, '');
    return key ? getMediaProxyPath(key) : trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname.endsWith('.r2.dev') ||
      parsed.hostname.endsWith('.r2.cloudflarestorage.com')
    ) {
      const key = parsed.pathname.replace(/^\/+/, '');
      if (key) return getMediaProxyPath(key);
    }
  } catch {
    // relative URL
  }

  return trimmed;
}

export async function fetchObjectFromR2(
  key: string,
  rangeHeader?: string | null,
  method: 'GET' | 'HEAD' = 'GET',
): Promise<Response> {
  const client = getAwsClient();
  const headers: Record<string, string> = {};
  if (rangeHeader) {
    headers.Range = rangeHeader;
  }

  return client.fetch(buildObjectApiUrl(key), {
    method,
    headers,
  });
}

export async function uploadToR2(
  key: string,
  body: ArrayBuffer | Uint8Array,
  contentType: string,
): Promise<{ key: string; publicUrl: string }> {
  const client = getAwsClient();
  const objectUrl = buildObjectApiUrl(key);
  const payload: ArrayBuffer =
    body instanceof ArrayBuffer ? body : new Uint8Array(body).slice().buffer;

  const response = await client.fetch(objectUrl, {
    method: 'PUT',
    body: payload,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `R2 upload failed (${response.status}): ${errText || response.statusText}`,
    );
  }

  return {
    key,
    publicUrl: getMediaProxyPath(key),
  };
}

export async function createPresignedUploadToR2(
  key: string,
  contentType: string,
  expiresIn = 300,
): Promise<{ signedUrl: string; key: string; publicUrl: string }> {
  const client = getAwsClient();
  const objectUrl = new URL(buildObjectApiUrl(key));
  objectUrl.searchParams.set('X-Amz-Expires', String(expiresIn));

  const signedRequest = await client.sign(objectUrl.toString(), {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
    },
    aws: {
      signQuery: true,
    },
  });

  return {
    signedUrl: signedRequest.url,
    key,
    publicUrl: getMediaProxyPath(key),
  };
}

export async function deleteFromR2(keyOrUrl: string): Promise<void> {
  if (!keyOrUrl || !isR2Configured()) return;
  const { publicUrl } = getR2Config();
  const client = getAwsClient();

  let key = keyOrUrl.trim();
  if (key.startsWith('/api/media/')) {
    key = key.slice('/api/media/'.length).replace(/^\/+/, '');
  } else if (publicUrl && key.startsWith(publicUrl)) {
    key = key.slice(publicUrl.length).replace(/^\/+/, '');
  } else if (key.startsWith('http://') || key.startsWith('https://')) {
    try {
      const parsed = new URL(key);
      key = parsed.pathname.replace(/^\/+/, '');
    } catch {
      return;
    }
  }

  if (!key) return;

  const response = await client.fetch(buildObjectApiUrl(key), {
    method: 'DELETE',
  });

  if (!response.ok && response.status !== 404) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `R2 delete failed (${response.status}): ${errText || response.statusText}`,
    );
  }
}
