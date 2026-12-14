import { NextRequest } from 'next/server';
import { z } from 'zod';
import { inngest } from '@/inngest/client';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const createScheduleSchema = z.object({
  post_id: z.string().uuid('Post ID is required'),
  social_account_id: z.string().uuid('Social Account ID is required'),
  scheduled_at: z.string().datetime('Valid ISO scheduled_at timestamp is required'),
  timezone: z.string().default('Asia/Kolkata'),
});

const updateScheduleSchema = z.object({
  schedule_id: z.string().uuid(),
  status: z.enum(['pending', 'paused', 'cancelled']),
});

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { data, error } = await supabase
      .from('posting_schedules')
      .select(
        `
        *,
        post:content_posts(id, topic, headline, content_type, status),
        social_account:social_accounts(id, platform, account_name)
      `
      )
      .order('scheduled_at', { ascending: true });

    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ schedules: data ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const body = await request.json();
    const parsed = createScheduleSchema.parse(body);

    // Verify post is approved before scheduling
    const { data: post, error: postError } = await supabase
      .from('content_posts')
      .select('id, status, approved_at, approved_by')
      .eq('id', parsed.post_id)
      .eq('user_id', user.id)
      .single();

    if (postError || !post) {
      return jsonError('NOT_FOUND', 'Post not found', 404);
    }

    if (post.status !== 'approved' && post.status !== 'scheduled') {
      return jsonError(
        'APPROVAL_REQUIRED',
        'Post must be explicitly approved before scheduling',
        400
      );
    }

    const { data: schedule, error: schedError } = await supabase
      .from('posting_schedules')
      .insert({
        post_id: parsed.post_id,
        social_account_id: parsed.social_account_id,
        scheduled_at: parsed.scheduled_at,
        timezone: parsed.timezone,
        status: 'pending',
      })
      .select('*')
      .single();

    if (schedError || !schedule) {
      return jsonError('DB_ERROR', schedError?.message || 'Failed to create schedule', 500);
    }

    await supabase
      .from('content_posts')
      .update({ status: 'scheduled' })
      .eq('id', parsed.post_id)
      .eq('user_id', user.id);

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
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const body = await request.json();
    const parsed = updateScheduleSchema.parse(body);

    const { data, error } = await supabase
      .from('posting_schedules')
      .update({ status: parsed.status })
      .eq('id', parsed.schedule_id)
      .select('*')
      .single();

    if (error || !data) {
      return jsonError('NOT_FOUND', 'Schedule not found', 404);
    }

    return jsonSuccess({ schedule: data });
  } catch (err) {
    return handleApiError(err);
  }
}
