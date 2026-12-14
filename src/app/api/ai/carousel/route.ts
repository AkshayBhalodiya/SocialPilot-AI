import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { generateMultiSlideCarousel } from '@/services/ai/carousel-agent';
import { generateAndStorePostImage } from '@/services/image/image-service';
import { Business, ContentPost } from '@/types/database';

const carouselSchema = z.object({
  business_id: z.string().min(1),
  topic: z.string().min(1).max(300),
  slide_count: z.number().int().min(3).max(6).default(4),
  language: z.string().optional(),
  platforms: z
    .array(z.enum(['instagram', 'facebook', 'linkedin', 'youtube']))
    .min(1)
    .default(['instagram', 'linkedin']),
  generate_images: z.boolean().optional().default(false),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`carousel:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many carousel requests', 429);
    }

    const allowance = await checkPlanAllowance(user.id, 'ai_post');
    if (!allowance.allowed) {
      return jsonError('PLAN_LIMIT_REACHED', allowance.reason || 'Plan limit reached', 403);
    }

    const body = await request.json();
    const parsed = carouselSchema.parse(body);

    const bizCol = await getCollection<Business>('businesses');
    const business = await bizCol.findOne({ id: parsed.business_id, user_id: user.id });
    if (!business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const { carousel, usageTokens } = await generateMultiSlideCarousel({
      business,
      topic: parsed.topic,
      slideCount: parsed.slide_count,
      language: parsed.language,
    });

    const postId = crypto.randomUUID();
    const slides = [...carousel.slides];

    if (parsed.generate_images) {
      for (let i = 0; i < Math.min(3, slides.length); i++) {
        try {
          const { signedUrl } = await generateAndStorePostImage({
            userId: user.id,
            postId,
            prompt: slides[i].visual_prompt,
            aspect: 'square',
          });
          slides[i] = { ...slides[i], signed_url: signedUrl };
        } catch {
          // Continue even if an individual slide image fails
        }
      }
    }

    const post: ContentPost = {
      id: postId,
      user_id: user.id,
      business_id: business.id,
      plan_id: null,
      topic: parsed.topic,
      headline: carousel.headline,
      caption: carousel.caption,
      hashtags: carousel.hashtags,
      cta: carousel.cta,
      image_prompt: slides[0]?.visual_prompt || null,
      video_script: null,
      carousel_slides: slides,
      content_type: 'carousel',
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
      service: 'carousel_agent',
      units: usageTokens,
      cost: 0,
      created_at: new Date().toISOString(),
    });

    return jsonSuccess({ post, slides }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
