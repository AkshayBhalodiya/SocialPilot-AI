import { NextRequest } from 'next/server';
import { z } from 'zod';
import { inngest } from '@/inngest/client';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const approveSchema = z
  .object({
    scheduled_at: z.string().datetime().optional(),
    social_account_ids: z.array(z.string().uuid()).optional(),
    timezone: z.string().default('Asia/Kolkata'),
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
    const parsed = rawBody ? approveSchema.parse(JSON.parse(rawBody)) : undefined;

    const { data: post, error: fetchError } = await supabase
      .from('content_posts')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (fetchError || !post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    if (!post.caption || post.caption.trim().length === 0) {
      return jsonError('INVALID_POST', 'Cannot approve a post with an empty caption', 400);
    }

    const nextStatus =
      parsed?.scheduled_at && parsed.social_account_ids?.length ? 'scheduled' : 'approved';

    const { data: updatedPost, error: updateError } = await supabase
      .from('content_posts')
      .update({
        status: nextStatus,
        approved_at: new Date().toISOString(),
        approved_by: user.id,
        rejection_reason: null,
      })
      .eq('id', id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updateError || !updatedPost) {
      return jsonError('DB_ERROR', updateError?.message || 'Failed to approve post', 500);
    }

    const createdSchedules = [];
    if (parsed?.scheduled_at && parsed.social_account_ids?.length) {
      for (const accountId of parsed.social_account_ids) {
        const { data: sched } = await supabase
          .from('posting_schedules')
          .insert({
            post_id: updatedPost.id,
            social_account_id: accountId,
            scheduled_at: parsed.scheduled_at,
            timezone: parsed.timezone || 'Asia/Kolkata',
            status: 'pending',
          })
          .select('*')
          .single();

        if (sched) {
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
    }

    return jsonSuccess({ post: updatedPost, schedules: createdSchedules });
  } catch (err) {
    return handleApiError(err);
  }
}
