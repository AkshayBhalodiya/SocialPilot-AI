import { NextRequest } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import {
  analyzePerformanceFeedback,
  PostWithAnalyticsRow,
} from '@/services/ai/analytics-agent';
import { ContentPost, PostAnalytics } from '@/types/database';

export async function GET(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const includeAi = request.nextUrl.searchParams.get('ai') === 'true';

    const postsCol = await getCollection<ContentPost>('content_posts');
    const posts = await postsCol
      .find({ user_id: user.id, status: 'published' })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray();

    const postIds = posts.map((p) => p.id);
    const analyticsCol = await getCollection<PostAnalytics>('post_analytics');
    const allAnalytics =
      postIds.length > 0
        ? await analyticsCol.find({ post_id: { $in: postIds } }).toArray()
        : [];

    let totalReach = 0;
    let totalImpressions = 0;
    let totalLikes = 0;
    let totalComments = 0;
    let totalShares = 0;
    let totalSaves = 0;

    const rowsForAgent: PostWithAnalyticsRow[] = posts.map((p) => {
      const analytics = allAnalytics.filter((a) => a.post_id === p.id);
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
        published_count: posts.length,
        total_reach: totalReach,
        total_impressions: totalImpressions,
        total_engagement: totalLikes + totalComments + totalShares + totalSaves,
        likes: totalLikes,
        comments: totalComments,
        shares: totalShares,
        saves: totalSaves,
      },
      posts,
      recommendations,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
