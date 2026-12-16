import { NextRequest } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { ContentPost, PostingSchedule, SocialAccount } from '@/types/database';

export async function GET(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const from = request.nextUrl.searchParams.get('from');
    const to = request.nextUrl.searchParams.get('to');
    const businessId = request.nextUrl.searchParams.get('business_id');

    const postsCol = await getCollection<ContentPost>('content_posts');
    const postFilter: Record<string, unknown> = { user_id: user.id };
    if (businessId) postFilter.business_id = businessId;
    const userPosts = await postsCol.find(postFilter).toArray();
    const postIds = userPosts.map((p) => p.id);

    if (postIds.length === 0) {
      return jsonSuccess({ events: [] });
    }

    const filter: Record<string, unknown> = { post_id: { $in: postIds } };
    if (from || to) {
      const range: Record<string, string> = {};
      if (from) range.$gte = from;
      if (to) range.$lte = to;
      filter.scheduled_at = range;
    }

    const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
    const schedules = await schedulesCol
      .find(filter)
      .sort({ scheduled_at: 1 })
      .toArray();

    const accountsCol = await getCollection<SocialAccount>('social_accounts');
    const accounts = await accountsCol.find({ user_id: user.id }).toArray();

    const scheduledPostIds = new Set(schedules.map((s) => s.post_id));

    const scheduledEvents = schedules.map((s) => {
      const post = userPosts.find((p) => p.id === s.post_id);
      const account = accounts.find((a) => a.id === s.social_account_id);
      return {
        id: s.id,
        kind: 'scheduled' as const,
        scheduled_at: s.scheduled_at,
        timezone: s.timezone,
        status: s.status,
        post: post
          ? {
              id: post.id,
              topic: post.topic,
              headline: post.headline,
              content_type: post.content_type,
              status: post.status,
              platforms: post.platforms,
            }
          : null,
        social_account: account
          ? {
              id: account.id,
              platform: account.platform,
              account_name: account.account_name,
            }
          : null,
      };
    });

    // Also include pending_approval & approved posts so the Calendar reflects the full pipeline
    const unscheduledPipelineEvents = userPosts
      .filter(
        (p) =>
          !scheduledPostIds.has(p.id) &&
          (p.status === 'pending_approval' || p.status === 'approved')
      )
      .map((p) => ({
        id: `post-${p.id}`,
        kind: 'unscheduled' as const,
        scheduled_at: p.created_at,
        timezone: 'Asia/Kolkata',
        status: p.status,
        post: {
          id: p.id,
          topic: p.topic,
          headline: p.headline,
          content_type: p.content_type,
          status: p.status,
          platforms: p.platforms,
        },
        social_account: null,
      }));

    const events = [...scheduledEvents, ...unscheduledPipelineEvents].sort(
      (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    );

    return jsonSuccess({ events });
  } catch (err) {
    return handleApiError(err);
  }
}
