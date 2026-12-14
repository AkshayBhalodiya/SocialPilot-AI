import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { ContentPost } from '@/types/database';

const patchPostSchema = z.object({
  topic: z.string().min(1).optional(),
  headline: z.string().optional(),
  caption: z.string().optional(),
  hashtags: z.array(z.string()).optional(),
  cta: z.string().optional(),
  content_type: z.enum(['image', 'carousel', 'reel', 'story', 'video']).optional(),
  platforms: z.array(z.enum(['instagram', 'facebook'])).min(1).optional(),
});

export async function PATCH(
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
    const parsed = patchPostSchema.parse(body);

    const postsCol = await getCollection<ContentPost>('content_posts');
    const updated = await postsCol.findOneAndUpdate(
      { id, user_id: user.id },
      {
        $set: {
          ...parsed,
          status: 'pending_approval',
          approved_at: null,
          approved_by: null,
        },
      },
      { returnDocument: 'after' }
    );

    if (!updated) {
      return jsonError('NOT_FOUND', 'Post not found or update failed', 404);
    }

    return jsonSuccess({ post: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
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
    await postsCol.deleteOne({ id, user_id: user.id });

    return jsonSuccess({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
