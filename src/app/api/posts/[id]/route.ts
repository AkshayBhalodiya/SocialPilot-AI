import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';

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
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchPostSchema.parse(body);

    // Editing content resets approval so modified content must be re-approved
    const updatePayload = {
      ...parsed,
      status: 'pending_approval',
      approved_at: null,
      approved_by: null,
    };

    const { data, error } = await supabase
      .from('content_posts')
      .update(updatePayload)
      .eq('id', id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (error || !data) {
      return jsonError('NOT_FOUND', 'Post not found or update failed', 404);
    }

    return jsonSuccess({ post: data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;

    const { error } = await supabase
      .from('content_posts')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
