import { NextRequest } from 'next/server';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import {
  analyzePerformanceFeedback,
  PostWithAnalyticsRow,
} from '@/services/ai/analytics-agent';

export async function GET(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const includeAi = request.nextUrl.searchParams.get('ai') === 'true';

    const { data: posts, error } = await supabase
      .from('content_posts')
      .select(
        `
        id,
        topic,
        content_type,
        status,
        created_at,
        post_analytics(reach, impressions, likes, comments, shares, saves, recorded_at)
      `
      )
      .eq('user_id', user.id)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    let totalReach = 0;
    let totalImpressions = 0;
    let totalLikes = 0;
    let totalComments = 0;
    let totalShares = 0;
    let totalSaves = 0;

    const rowsForAgent: PostWithAnalyticsRow[] = (posts ?? []).map((p) => {
      const analytics = Array.isArray(p.post_analytics) ? p.post_analytics : [];
      for (const a of analytics) {
        totalReach += a.reach || 0;
        totalImpressions += a.impressions || 0;
        totalLikes += a.likes || 0;
        totalComments += a.comments || 0;
        totalShares += a.shares || 0;
        totalSaves += a.saves || 0;
      }
      return {
        post_id: p.id,
        topic: p.topic,
        content_type: p.content_type,
        created_at: p.created_at,
        analytics,
      };
    });

    let recommendations = null;
    if (includeAi) {
      const result = await analyzePerformanceFeedback(rowsForAgent);
      recommendations = result.recommendations;
    }

    return jsonSuccess({
      summary: {
        published_count: posts?.length ?? 0,
        total_reach: totalReach,
        total_impressions: totalImpressions,
        total_engagement: totalLikes + totalComments + totalShares + totalSaves,
        likes: totalLikes,
        comments: totalComments,
        shares: totalShares,
        saves: totalSaves,
      },
      posts: posts ?? [],
      recommendations,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
