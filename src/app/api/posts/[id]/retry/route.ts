import { NextRequest } from 'next/server';
import { inngest } from '@/inngest/client';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;

    const { data: post, error: postError } = await supabase
      .from('content_posts')
      .select('id, user_id, status, approved_at, approved_by')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (postError || !post) {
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

    const { data: schedules } = await supabase
      .from('posting_schedules')
      .select('id, status')
      .eq('post_id', post.id)
      .eq('status', 'failed');

    if (!schedules || schedules.length === 0) {
      return jsonError('NOT_FOUND', 'No failed schedules found for this post', 404);
    }

    const immediateIso = new Date().toISOString();
    await supabase
      .from('content_posts')
      .update({ status: 'scheduled' })
      .eq('id', post.id)
      .eq('user_id', user.id);

    for (const sched of schedules) {
      await supabase
        .from('posting_schedules')
        .update({ status: 'pending', scheduled_at: immediateIso })
        .eq('id', sched.id);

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
