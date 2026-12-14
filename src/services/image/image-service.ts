import crypto from 'crypto';
import { getCollection } from '@/lib/db/mongodb';
import { createSignedMediaUrl, uploadMediaToGridFS } from '@/lib/media/storage';
import { generateImageBuffer } from '@/lib/openai/client';
import { MediaAsset } from '@/types/database';

export async function generateAndStorePostImage(params: {
  userId: string;
  postId: string;
  prompt: string;
  aspect?: 'square' | 'portrait' | 'landscape';
}): Promise<{ asset: MediaAsset; signedUrl: string }> {
  const sizeMap = {
    square: '1024x1024' as const,
    portrait: '1024x1536' as const,
    landscape: '1536x1024' as const,
  };
  const dimensions = {
    square: { width: 1024, height: 1024 },
    portrait: { width: 1024, height: 1536 },
    landscape: { width: 1536, height: 1024 },
  };

  const aspect = params.aspect || 'square';
  const { buffer, mimeType } = await generateImageBuffer(params.prompt, sizeMap[aspect]);

  if (!buffer || buffer.byteLength < 1024) {
    throw new Error('Generated image failed validation (empty or too small)');
  }

  const ext = mimeType.includes('jpeg') ? 'jpg' : 'png';
  const filename = `${params.userId}_${params.postId}_${Date.now()}.${ext}`;

  const gridFsId = await uploadMediaToGridFS({
    buffer,
    filename,
    mimeType,
    metadata: { userId: params.userId, postId: params.postId },
  });

  const asset: MediaAsset = {
    id: crypto.randomUUID(),
    post_id: params.postId,
    storage_path: gridFsId,
    media_type: 'image',
    mime_type: mimeType,
    width: dimensions[aspect].width,
    height: dimensions[aspect].height,
    duration_seconds: null,
    created_at: new Date().toISOString(),
  };

  const mediaAssets = await getCollection<MediaAsset>('media_assets');
  await mediaAssets.insertOne({ ...asset });

  const signedUrl = createSignedMediaUrl(asset.id, 3600);
  return { asset, signedUrl };
}
