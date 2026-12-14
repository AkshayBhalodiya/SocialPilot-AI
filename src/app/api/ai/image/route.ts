import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { generateAndStorePostImage } from '@/services/image/image-service';

const imageSchema = z.object({
  post_id: z.string().uuid('Post ID is required'),
  prompt: z.string().min(5, 'Image prompt is required').max(1500),
  aspect: z.enum(['square', 'portrait', 'landscape']).default('square'),
});

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`image:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many image generation requests', 429);
    }

    const body = await request.json();
    const parsed = imageSchema.parse(body);

    const { data: post, error: postError } = await supabase
      .from('content_posts')
      .select('id, user_id')
      .eq('id', parsed.post_id)
      .eq('user_id', user.id)
      .single();

    if (postError || !post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    const { asset, signedUrl } = await generateAndStorePostImage({
      userId: user.id,
      postId: post.id,
      prompt: parsed.prompt,
      aspect: parsed.aspect,
    });

    await supabase.from('usage_logs').insert({
      user_id: user.id,
      service: 'openai_image',
      units: 1,
      cost: 0,
    });

    return jsonSuccess({ asset, signed_url: signedUrl }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
