import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { renderAndStoreReelVideo } from '@/services/video/video-service';
import { Business, ContentPost } from '@/types/database';

const videoSchema = z.object({
  post_id: z.string().min(1, 'Post ID is required'),
  brand_name: z.string().min(1).max(100).default('SocialPilot'),
  include_voiceover: z.boolean().optional().default(true),
  script: z.object({
    title: z.string(),
    hook: z.string(),
    audio_suggestion: z.string(),
    scenes: z
      .array(
        z.object({
          scene_number: z.number().int().min(1),
          duration_seconds: z.number().min(2).max(15),
          visual_prompt: z.string().min(3),
          subtitle_text: z.string(),
          transition: z.string().default('fade'),
        })
      )
      .min(1),
  }),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`video:${user.id}`, 5, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many video rendering requests', 429);
    }

    const allowance = await checkPlanAllowance(user.id, 'video');
    if (!allowance.allowed) {
      return jsonError(
        'PLAN_UPGRADE_REQUIRED',
        allowance.reason || 'Upgrade required for video rendering',
        403
      );
    }

    const body = await request.json();
    const parsed = videoSchema.parse(body);

    const postsCol = await getCollection<ContentPost>('content_posts');
    const post = await postsCol.findOne({ id: parsed.post_id, user_id: user.id });

    if (!post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    let brandLogoUrl: string | null = null;
    if (post.business_id) {
      const bizCol = await getCollection<Business>('businesses');
      const biz = await bizCol.findOne({ id: post.business_id, user_id: user.id });
      brandLogoUrl = biz?.brand_kit?.logo_url || null;
    }

    const { asset, signedUrl } = await renderAndStoreReelVideo({
      userId: user.id,
      postId: post.id,
      script: parsed.script,
      brandName: parsed.brand_name,
      includeVoiceover: parsed.include_voiceover,
      brandLogoUrl,
    });

    const usageCol = await getCollection('usage_logs');
    await usageCol.insertOne({
      id: crypto.randomUUID(),
      user_id: user.id,
      service: 'ffmpeg_video',
      units: parsed.script.scenes.length,
      cost: 0,
      created_at: new Date().toISOString(),
    });

    return jsonSuccess({ asset, signed_url: signedUrl }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
