import { NextRequest } from 'next/server';
import { inngest } from '@/inngest/client';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { ContentPost, PostingSchedule } from '@/types/database';

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;
    const postsCol = await getCollection<ContentPost>('content_posts');
    const post = await postsCol.findOne({ id, user_id: user.id });

    if (!post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    if (post.status !== 'failed') {
      return jsonError('INVALID_STATE', 'Only failed posts can be retried', 400);
    }

    if (!post.approved_at || post.approved_by !== user.id) {
      return jsonError(
        'APPROVAL_REQUIRED',
        'Post lacks valid owner approval and cannot be retried',
        400
      );
    }

    const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
    const schedules = await schedulesCol
      .find({ post_id: post.id, status: 'failed' })
      .toArray();

    if (schedules.length === 0) {
      return jsonError('NOT_FOUND', 'No failed schedules found for this post', 404);
    }

    const immediateIso = new Date().toISOString();
    await postsCol.updateOne(
      { id: post.id, user_id: user.id },
      { $set: { status: 'scheduled' } }
    );

    for (const sched of schedules) {
      await schedulesCol.updateOne(
        { id: sched.id },
        { $set: { status: 'pending', scheduled_at: immediateIso } }
      );

      await inngest
        .send({
          name: 'socialpilot/post.scheduled',
          data: {
            scheduleId: sched.id,
            scheduledAt: immediateIso,
          },
        })
        .catch(() => {});
    }

    return jsonSuccess({ retried_schedules: schedules.length });
  } catch (err) {
    return handleApiError(err);
  }
}
