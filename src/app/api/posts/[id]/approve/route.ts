import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { inngest } from '@/inngest/client';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { ContentPost, PostingSchedule } from '@/types/database';

const approveSchema = z
  .object({
    scheduled_at: z.string().datetime().optional(),
    social_account_ids: z.array(z.string().min(1)).optional(),
    timezone: z.string().default('Asia/Kolkata'),
  })
  .optional();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;
    const rawBody = await request.text();
    const parsed = rawBody ? approveSchema.parse(JSON.parse(rawBody)) : undefined;

    const postsCol = await getCollection<ContentPost>('content_posts');
    const post = await postsCol.findOne({ id, user_id: user.id });

    if (!post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    if (!post.caption || post.caption.trim().length === 0) {
      return jsonError('INVALID_POST', 'Cannot approve a post with an empty caption', 400);
    }

    const nextStatus =
      parsed?.scheduled_at && parsed.social_account_ids?.length ? 'scheduled' : 'approved';

    const updatedPost = await postsCol.findOneAndUpdate(
      { id, user_id: user.id },
      {
        $set: {
          status: nextStatus,
          approved_at: new Date().toISOString(),
          approved_by: user.id,
          rejection_reason: null,
        },
      },
      { returnDocument: 'after' }
    );

    if (!updatedPost) {
      return jsonError('DB_ERROR', 'Failed to approve post', 500);
    }

    const createdSchedules: PostingSchedule[] = [];
    if (parsed?.scheduled_at && parsed.social_account_ids?.length) {
      const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
      for (const accountId of parsed.social_account_ids) {
        const sched: PostingSchedule = {
          id: crypto.randomUUID(),
          post_id: updatedPost.id,
          social_account_id: accountId,
          scheduled_at: parsed.scheduled_at,
          timezone: parsed.timezone || 'Asia/Kolkata',
          status: 'pending',
          created_at: new Date().toISOString(),
        };
        await schedulesCol.insertOne({ ...sched });
        createdSchedules.push(sched);

        await inngest
          .send({
            name: 'socialpilot/post.scheduled',
            data: {
              scheduleId: sched.id,
              scheduledAt: sched.scheduled_at,
            },
          })
          .catch(() => {});
      }
    }

    return jsonSuccess({ post: updatedPost, schedules: createdSchedules });
  } catch (err) {
    return handleApiError(err);
  }
}
