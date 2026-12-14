import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { createSignedMediaUrl } from '@/lib/media/storage';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { ContentPost, MediaAsset, PostingSchedule, PublishingJob } from '@/types/database';

const createPostSchema = z.object({
  business_id: z.string().min(1),
  topic: z.string().min(1),
  headline: z.string().optional(),
  caption: z.string().optional(),
  hashtags: z.array(z.string()).optional(),
  cta: z.string().optional(),
  content_type: z.enum(['image', 'carousel', 'reel', 'story', 'video']).default('image'),
  platforms: z.array(z.enum(['instagram', 'facebook'])).min(1).default(['instagram', 'facebook']),
});

export async function GET(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const status = request.nextUrl.searchParams.get('status');
    const businessId = request.nextUrl.searchParams.get('business_id');

    const filter: Record<string, unknown> = { user_id: user.id };
    if (status) filter.status = status;
    if (businessId) filter.business_id = businessId;

    const postsCol = await getCollection<ContentPost>('content_posts');
    const posts = await postsCol.find(filter).sort({ created_at: -1 }).toArray();

    const postIds = posts.map((p) => p.id);
    const [assets, schedules] = await Promise.all([
      postIds.length > 0
        ? (await getCollection<MediaAsset>('media_assets'))
            .find({ post_id: { $in: postIds } })
            .toArray()
        : [],
      postIds.length > 0
        ? (await getCollection<PostingSchedule>('posting_schedules'))
            .find({ post_id: { $in: postIds } })
            .toArray()
        : [],
    ]);

    const scheduleIds = schedules.map((s) => s.id);
    const jobs =
      scheduleIds.length > 0
        ? await (await getCollection<PublishingJob>('publishing_jobs'))
            .find({ schedule_id: { $in: scheduleIds } })
            .toArray()
        : [];

    const enriched = posts.map((post) => {
      const postSchedules = schedules.filter((s) => s.post_id === post.id);
      const postSchedIds = new Set(postSchedules.map((s) => s.id));
      const latestJob = jobs.find((j) => postSchedIds.has(j.schedule_id));
      return {
        ...post,
        media_assets: assets
          .filter((a) => a.post_id === post.id)
          .map((a) => ({ ...a, signed_url: createSignedMediaUrl(a.id, 3600) })),
        posting_schedules: postSchedules,
        last_error: latestJob?.last_error || null,
      };
    });

    return jsonSuccess({ posts: enriched });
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

    const body = await request.json();
    const parsed = createPostSchema.parse(body);

    const post: ContentPost = {
      id: crypto.randomUUID(),
      user_id: user.id,
      business_id: parsed.business_id,
      plan_id: null,
      topic: parsed.topic,
      headline: parsed.headline || null,
      caption: parsed.caption || null,
      hashtags: parsed.hashtags || [],
      cta: parsed.cta || null,
      image_prompt: null,
      video_script: null,
      content_type: parsed.content_type,
      platforms: parsed.platforms,
      status: 'pending_approval',
      rejection_reason: null,
      approved_at: null,
      approved_by: null,
      created_at: new Date().toISOString(),
    };

    const postsCol = await getCollection<ContentPost>('content_posts');
    await postsCol.insertOne({ ...post });

    return jsonSuccess({ post }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
