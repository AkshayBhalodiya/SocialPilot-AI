import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';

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
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;
    const rawBody = await request.text();
    const parsed = rawBody ? rejectSchema.parse(JSON.parse(rawBody)) : undefined;

    const { data: updatedPost, error } = await supabase
      .from('content_posts')
      .update({
        status: 'rejected',
        approved_at: null,
        approved_by: null,
        rejection_reason: parsed?.reason || 'Rejected by user',
      })
      .eq('id', id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (error || !updatedPost) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    // Cancel any pending schedules for this rejected post
    await supabase
      .from('posting_schedules')
      .update({ status: 'cancelled' })
      .eq('post_id', id)
      .eq('status', 'pending');

    return jsonSuccess({ post: updatedPost });
  } catch (err) {
    return handleApiError(err);
  }
}
