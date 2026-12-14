import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import {
  generateFestivalCampaignPost,
  getUpcomingFestivals,
} from '@/services/ai/festival-agent';
import { sendUserNotification } from '@/services/notifications/notification-service';
import { Business, ContentPost } from '@/types/database';

const createFestivalPostSchema = z.object({
  business_id: z.string().min(1),
  festival_name: z.string().min(1),
  festival_date: z.string().min(1),
  format: z.enum(['image', 'carousel', 'reel', 'story', 'video']).default('image'),
  platforms: z
    .array(z.enum(['instagram', 'facebook', 'linkedin', 'youtube']))
    .min(1)
    .default(['instagram', 'facebook']),
});

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const festivals = getUpcomingFestivals(8);
    return jsonSuccess({ festivals });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const allowance = await checkPlanAllowance(user.id, 'ai_post');
    if (!allowance.allowed) {
      return jsonError('PLAN_LIMIT_REACHED', allowance.reason || 'Plan limit reached', 403);
    }

    const body = await request.json();
    const parsed = createFestivalPostSchema.parse(body);

    const bizCol = await getCollection<Business>('businesses');
    const business = await bizCol.findOne({ id: parsed.business_id, user_id: user.id });
    if (!business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const festive = await generateFestivalCampaignPost({
      business,
      festivalName: parsed.festival_name,
      festivalDate: parsed.festival_date,
    });

    const post: ContentPost = {
      id: crypto.randomUUID(),
      user_id: user.id,
      business_id: business.id,
      plan_id: null,
      topic: `${parsed.festival_name} (${parsed.festival_date})`,
      headline: festive.headline,
      caption: festive.caption,
      hashtags: festive.hashtags,
      cta: festive.cta,
      image_prompt: festive.image_prompt,
      video_script: null,
      content_type: parsed.format,
      platforms: parsed.platforms,
      status: 'pending_approval',
      rejection_reason: null,
      approved_at: null,
      approved_by: null,
      created_at: new Date().toISOString(),
    };

    const postsCol = await getCollection<ContentPost>('content_posts');
    await postsCol.insertOne({ ...post });

    const usageCol = await getCollection('usage_logs');
    await usageCol.insertOne({
      id: crypto.randomUUID(),
      user_id: user.id,
      service: 'festival_agent',
      units: festive.usageTokens,
      cost: 0,
      created_at: new Date().toISOString(),
    });

    await sendUserNotification({
      userId: user.id,
      event: 'pending_approval',
      subject: `SocialPilot AI: New Festive Post Ready for Approval`,
      message: `Your festive post for ${parsed.festival_name} is waiting in the Approval Center.`,
    }).catch(() => {});

    return jsonSuccess({ post }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
