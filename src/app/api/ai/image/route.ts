import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { generateAndStorePostImage } from '@/services/image/image-service';
import { ContentPost } from '@/types/database';

const imageSchema = z.object({
  post_id: z.string().min(1, 'Post ID is required'),
  prompt: z.string().min(5, 'Image prompt is required').max(1500),
  aspect: z.enum(['square', 'portrait', 'landscape']).default('square'),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`image:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many image generation requests', 429);
    }

    const body = await request.json();
    const parsed = imageSchema.parse(body);

    const postsCol = await getCollection<ContentPost>('content_posts');
    const post = await postsCol.findOne({ id: parsed.post_id, user_id: user.id });

    if (!post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    const { asset, signedUrl } = await generateAndStorePostImage({
      userId: user.id,
      postId: post.id,
      prompt: parsed.prompt,
      aspect: parsed.aspect,
    });

    const usageCol = await getCollection('usage_logs');
    await usageCol.insertOne({
      id: crypto.randomUUID(),
      user_id: user.id,
      service: 'openai_image',
      units: 1,
      cost: 0,
      created_at: new Date().toISOString(),
    });

    return jsonSuccess({ asset, signed_url: signedUrl }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
