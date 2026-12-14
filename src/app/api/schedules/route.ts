import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { inngest } from '@/inngest/client';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { ContentPost, PostingSchedule, SocialAccount } from '@/types/database';

const createScheduleSchema = z.object({
  post_id: z.string().min(1, 'Post ID is required'),
  social_account_id: z.string().min(1, 'Social Account ID is required'),
  scheduled_at: z.string().datetime('Valid ISO scheduled_at timestamp is required'),
  timezone: z.string().default('Asia/Kolkata'),
});

const updateScheduleSchema = z.object({
  schedule_id: z.string().min(1),
  status: z.enum(['pending', 'paused', 'cancelled']),
});

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const postsCol = await getCollection<ContentPost>('content_posts');
    const userPosts = await postsCol.find({ user_id: user.id }).toArray();
    const postIds = userPosts.map((p) => p.id);

    const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
    const schedules =
      postIds.length > 0
        ? await schedulesCol
            .find({ post_id: { $in: postIds } })
            .sort({ scheduled_at: 1 })
            .toArray()
        : [];

    const accountsCol = await getCollection<SocialAccount>('social_accounts');
    const accounts = await accountsCol.find({ user_id: user.id }).toArray();

    const enriched = schedules.map((s) => ({
      ...s,
      post: userPosts.find((p) => p.id === s.post_id) || null,
      social_account: accounts.find((a) => a.id === s.social_account_id) || null,
    }));

    return jsonSuccess({ schedules: enriched });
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
    const parsed = createScheduleSchema.parse(body);

    const postsCol = await getCollection<ContentPost>('content_posts');
    const post = await postsCol.findOne({ id: parsed.post_id, user_id: user.id });

    if (!post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    if (post.status !== 'approved' && post.status !== 'scheduled') {
      return jsonError(
        'APPROVAL_REQUIRED',
        'Post must be explicitly approved before scheduling',
        400
      );
    }

    const schedule: PostingSchedule = {
      id: crypto.randomUUID(),
      post_id: parsed.post_id,
      social_account_id: parsed.social_account_id,
      scheduled_at: parsed.scheduled_at,
      timezone: parsed.timezone,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
    await schedulesCol.insertOne({ ...schedule });

    await postsCol.updateOne(
      { id: parsed.post_id, user_id: user.id },
      { $set: { status: 'scheduled' } }
    );

    await inngest
      .send({
        name: 'socialpilot/post.scheduled',
        data: {
          scheduleId: schedule.id,
          scheduledAt: schedule.scheduled_at,
        },
      })
      .catch(() => {});

    return jsonSuccess({ schedule }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const body = await request.json();
    const parsed = updateScheduleSchema.parse(body);

    const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
    const existing = await schedulesCol.findOne({ id: parsed.schedule_id });
    if (!existing) {
      return jsonError('NOT_FOUND', 'Schedule not found', 404);
    }

    const postsCol = await getCollection<ContentPost>('content_posts');
    const ownerPost = await postsCol.findOne({ id: existing.post_id, user_id: user.id });
    if (!ownerPost) {
      return jsonError('NOT_FOUND', 'Schedule not found', 404);
    }

    const updated = await schedulesCol.findOneAndUpdate(
      { id: parsed.schedule_id },
      { $set: { status: parsed.status } },
      { returnDocument: 'after' }
    );

    return jsonSuccess({ schedule: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
