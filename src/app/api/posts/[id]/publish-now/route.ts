import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { executeScheduledPublish } from '@/services/publishing/publishing-service';
import { ContentPost, PostingSchedule } from '@/types/database';

const publishNowSchema = z.object({
  social_account_ids: z.array(z.string().min(1)).min(1, 'Select at least one target account'),
});

/**
 * Approves (if pending) and immediately executes publishing across selected accounts
 * using the mandatory human-approval + idempotent publishing service.
 */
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
    const body = await request.json();
    const parsed = publishNowSchema.parse(body);

    const postsCol = await getCollection<ContentPost>('content_posts');
    const post = await postsCol.findOne({ id, user_id: user.id });

    if (!post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    if (!post.caption || post.caption.trim().length === 0) {
      return jsonError('INVALID_POST', 'Cannot publish a post with an empty caption', 400);
    }

    const now = new Date().toISOString();
    await postsCol.updateOne(
      { id: post.id, user_id: user.id },
      {
        $set: {
          status: 'approved',
          approved_at: post.approved_at || now,
          approved_by: user.id,
          rejection_reason: null,
        },
      }
    );

    const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
    const results = [];

    for (const accountId of parsed.social_account_ids) {
      const sched: PostingSchedule = {
        id: crypto.randomUUID(),
        post_id: post.id,
        social_account_id: accountId,
        scheduled_at: now,
        timezone: 'Asia/Kolkata',
        status: 'pending',
        created_at: now,
      };
      await schedulesCol.insertOne({ ...sched });
      const res = await executeScheduledPublish(sched.id);
      results.push({ account_id: accountId, ...res });
    }

    return jsonSuccess({ results });
  } catch (err) {
    return handleApiError(err);
  }
}
