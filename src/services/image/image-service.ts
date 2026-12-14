import { generateImageBuffer } from '@/lib/openai/client';
import { createAdminClient } from '@/lib/supabase/admin';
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

  // Basic image validation
  if (!buffer || buffer.byteLength < 1024) {
    throw new Error('Generated image failed validation (empty or too small)');
  }

  const ext = mimeType.includes('jpeg') ? 'jpg' : 'png';
  const storagePath = `${params.userId}/${params.postId}/${Date.now()}.${ext}`;

  const admin = createAdminClient();
  const { error: uploadError } = await admin.storage
    .from('socialpilot-media')
    .upload(storagePath, buffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Failed to upload image to storage: ${uploadError.message}`);
  }

  const { data: asset, error: dbError } = await admin
    .from('media_assets')
    .insert({
      post_id: params.postId,
      storage_path: storagePath,
      media_type: 'image',
      mime_type: mimeType,
      width: dimensions[aspect].width,
      height: dimensions[aspect].height,
    })
    .select('*')
    .single();

  if (dbError || !asset) {
    throw new Error(`Failed to save media asset record: ${dbError?.message}`);
  }

  const { data: signed } = await admin.storage
    .from('socialpilot-media')
    .createSignedUrl(storagePath, 3600);

  return {
    asset: asset as MediaAsset,
    signedUrl: signed?.signedUrl || '',
  };
}
