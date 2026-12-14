import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { ContentPost, PostingSchedule } from '@/types/database';

const rejectSchema = z
  .object({
    reason: z.string().max(500).optional(),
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
    const parsed = rawBody ? rejectSchema.parse(JSON.parse(rawBody)) : undefined;

    const postsCol = await getCollection<ContentPost>('content_posts');
    const updatedPost = await postsCol.findOneAndUpdate(
      { id, user_id: user.id },
      {
        $set: {
          status: 'rejected',
          approved_at: null,
          approved_by: null,
          rejection_reason: parsed?.reason || 'Rejected by user',
        },
      },
      { returnDocument: 'after' }
    );

    if (!updatedPost) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
    await schedulesCol.updateMany(
      { post_id: id, status: 'pending' },
      { $set: { status: 'cancelled' } }
    );

    return jsonSuccess({ post: updatedPost });
  } catch (err) {
    return handleApiError(err);
  }
}
