import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { renderAndStoreReelVideo } from '@/services/video/video-service';

const videoSchema = z.object({
  post_id: z.string().uuid('Post ID is required'),
  brand_name: z.string().min(1).max(100).default('SocialPilot'),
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
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`video:${user.id}`, 5, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many video rendering requests', 429);
    }

    const allowance = await checkPlanAllowance(supabase, user.id, 'video');
    if (!allowance.allowed) {
      return jsonError('PLAN_UPGRADE_REQUIRED', allowance.reason || 'Upgrade required for video rendering', 403);
    }

    const body = await request.json();
    const parsed = videoSchema.parse(body);

    const { data: post, error: postError } = await supabase
      .from('content_posts')
      .select('id, user_id')
      .eq('id', parsed.post_id)
      .eq('user_id', user.id)
      .single();

    if (postError || !post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    const { asset, signedUrl } = await renderAndStoreReelVideo({
      userId: user.id,
      postId: post.id,
      script: parsed.script,
      brandName: parsed.brand_name,
    });

    await supabase.from('usage_logs').insert({
      user_id: user.id,
      service: 'ffmpeg_video',
      units: parsed.script.scenes.length,
      cost: 0,
    });

    return jsonSuccess({ asset, signed_url: signedUrl }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
