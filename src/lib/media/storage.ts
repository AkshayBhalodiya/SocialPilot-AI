import crypto from 'crypto';
import { GridFSBucket, ObjectId } from 'mongodb';
import { Readable } from 'stream';
import { getDb } from '@/lib/db/mongodb';

function getMediaSecret(): string {
  return (
    process.env.JWT_SECRET ||
    process.env.TOKEN_ENCRYPTION_KEY ||
    process.env.OAUTH_STATE_SECRET ||
    'dev-media-signing-secret'
  );
}

/**
 * Generates a short-lived signed URL for private GridFS media assets.
 */
export function createSignedMediaUrl(assetId: string, ttlSeconds = 3600): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${assetId}.${exp}`;
  const sig = crypto
    .createHmac('sha256', getMediaSecret())
    .update(payload)
    .digest('base64url');
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || '';
  return `${baseUrl}/api/media/${assetId}?exp=${exp}&sig=${sig}`;
}

export function verifySignedMediaToken(
  assetId: string,
  expStr: string | null,
  sig: string | null
): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const payload = `${assetId}.${exp}`;
  const expected = crypto
    .createHmac('sha256', getMediaSecret())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function uploadMediaToGridFS(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  metadata?: Record<string, unknown>;
}): Promise<string> {
  const db = await getDb();
  const bucket = new GridFSBucket(db, { bucketName: 'socialpilot_media' });

  return await new Promise<string>((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(params.filename, {
      metadata: { ...(params.metadata || {}), contentType: params.mimeType },
    });
    const readable = Readable.from(params.buffer);
    readable.pipe(uploadStream);
    uploadStream.on('finish', () => resolve(uploadStream.id.toString()));
    uploadStream.on('error', reject);
  });
}

export async function readMediaFromGridFS(fileId: string): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  const db = await getDb();
  const bucket = new GridFSBucket(db, { bucketName: 'socialpilot_media' });
  const objId = new ObjectId(fileId);

  const files = await bucket.find({ _id: objId }).toArray();
  if (files.length === 0) {
    throw new Error('Media file not found in GridFS');
  }

  const contentType =
    (files[0].metadata?.contentType as string | undefined) || 'application/octet-stream';

  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    const stream = bucket.openDownloadStream(objId);
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => resolve());
    stream.on('error', reject);
  });

  return {
    buffer: Buffer.concat(chunks),
    contentType,
  };
}
