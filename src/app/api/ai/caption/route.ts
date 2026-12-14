import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { generatePostCreative } from '@/services/ai/creative-agent';
import { sendUserNotification } from '@/services/notifications/notification-service';
import { Business, ContentPost } from '@/types/database';

const captionSchema = z.object({
  business_id: z.string().min(1, 'Business ID is required'),
  topic: z.string().min(1, 'Topic is required').max(300),
  format: z.enum(['image', 'carousel', 'reel', 'story', 'video']).default('image'),
  platforms: z
    .array(z.enum(['instagram', 'facebook', 'linkedin', 'youtube']))
    .min(1)
    .default(['instagram', 'facebook']),
  language: z.string().optional(),
  post_id: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`caption:${user.id}`, 20, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many caption generation requests', 429);
    }

    const allowance = await checkPlanAllowance(user.id, 'ai_post');
    if (!allowance.allowed) {
      return jsonError('PLAN_LIMIT_REACHED', allowance.reason || 'Plan limit reached', 403);
    }

    const body = await request.json();
    const parsed = captionSchema.parse(body);

    const bizCol = await getCollection<Business>('businesses');
    const business = await bizCol.findOne({ id: parsed.business_id, user_id: user.id });

    if (!business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const { creative, usageTokens } = await generatePostCreative({
      business,
      topic: parsed.topic,
      format: parsed.format,
      platforms: parsed.platforms,
      language: parsed.language,
    });

    const postsCol = await getCollection<ContentPost>('content_posts');
    let postRow: ContentPost | null = null;

    if (parsed.post_id) {
      postRow = await postsCol.findOneAndUpdate(
        { id: parsed.post_id, user_id: user.id },
        {
          $set: {
            headline: creative.headline,
            caption: creative.caption,
            hashtags: creative.hashtags,
            cta: creative.cta,
            image_prompt: creative.image_prompt,
            video_script: creative.video_script || null,
            status: 'pending_approval',
          },
        },
        { returnDocument: 'after' }
      );
      if (!postRow) {
        return jsonError('NOT_FOUND', 'Post not found', 404);
      }
    } else {
      postRow = {
        id: crypto.randomUUID(),
        user_id: user.id,
        business_id: business.id,
        plan_id: null,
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
        rejection_reason: null,
        approved_at: null,
        approved_by: null,
        created_at: new Date().toISOString(),
      };
      await postsCol.insertOne({ ...postRow });
    }

    const usageCol = await getCollection('usage_logs');
    await usageCol.insertOne({
      id: crypto.randomUUID(),
      user_id: user.id,
      service: 'creative_agent',
      units: usageTokens,
      cost: 0,
      created_at: new Date().toISOString(),
    });

    await sendUserNotification({
      userId: user.id,
      event: 'pending_approval',
      subject: `SocialPilot AI: Post Ready for Approval`,
      message: `A new ${parsed.format} post for "${parsed.topic}" is waiting in your Approval Center.`,
    }).catch(() => {});

    return jsonSuccess({ post: postRow, creative }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
