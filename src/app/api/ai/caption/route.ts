import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { generatePostCreative } from '@/services/ai/creative-agent';

const captionSchema = z.object({
  business_id: z.string().uuid('Business ID is required'),
  topic: z.string().min(1, 'Topic is required').max(300),
  format: z.enum(['image', 'carousel', 'reel', 'story', 'video']).default('image'),
  platforms: z.array(z.enum(['instagram', 'facebook'])).min(1).default(['instagram', 'facebook']),
  language: z.string().optional(),
  post_id: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`caption:${user.id}`, 20, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many caption generation requests', 429);
    }

    const allowance = await checkPlanAllowance(supabase, user.id, 'ai_post');
    if (!allowance.allowed) {
      return jsonError('PLAN_LIMIT_REACHED', allowance.reason || 'Plan limit reached', 403);
    }

    const body = await request.json();
    const parsed = captionSchema.parse(body);

    const { data: business, error: bizError } = await supabase
      .from('businesses')
      .select('*')
      .eq('id', parsed.business_id)
      .eq('user_id', user.id)
      .single();

    if (bizError || !business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const { creative, usageTokens } = await generatePostCreative({
      business,
      topic: parsed.topic,
      format: parsed.format,
      platforms: parsed.platforms,
      language: parsed.language,
    });

    let postRow;
    if (parsed.post_id) {
      const { data, error } = await supabase
        .from('content_posts')
        .update({
          headline: creative.headline,
          caption: creative.caption,
          hashtags: creative.hashtags,
          cta: creative.cta,
          image_prompt: creative.image_prompt,
          video_script: creative.video_script || null,
          status: 'pending_approval',
        })
        .eq('id', parsed.post_id)
        .eq('user_id', user.id)
        .select('*')
        .single();
      if (error) return jsonError('DB_ERROR', error.message, 500);
      postRow = data;
    } else {
      const { data, error } = await supabase
        .from('content_posts')
        .insert({
          user_id: user.id,
          business_id: business.id,
          topic: parsed.topic,
          headline: creative.headline,
          caption: creative.caption,
          hashtags: creative.hashtags,
          cta: creative.cta,
          image_prompt: creative.image_prompt,
          video_script: creative.video_script || null,
          content_type: parsed.format,
          platforms: parsed.platforms,
          status: 'pending_approval',
        })
        .select('*')
        .single();
      if (error) return jsonError('DB_ERROR', error.message, 500);
      postRow = data;
    }

    await supabase.from('usage_logs').insert({
      user_id: user.id,
      service: 'creative_agent',
      units: usageTokens,
      cost: 0,
    });

    return jsonSuccess({ post: postRow, creative }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
