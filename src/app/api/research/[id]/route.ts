import { NextRequest } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { Business, ResearchSource, ResearchTopic } from '@/types/database';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;
    const topicsCol = await getCollection<ResearchTopic>('research_topics');
    const topic = await topicsCol.findOne({ id });

    if (!topic) {
      return jsonError('NOT_FOUND', 'Research topic not found', 404);
    }

    const bizCol = await getCollection<Business>('businesses');
    const biz = await bizCol.findOne({ id: topic.business_id, user_id: user.id });
    if (!biz) {
      return jsonError('NOT_FOUND', 'Research topic not found', 404);
    }

    const sourcesCol = await getCollection<ResearchSource>('research_sources');
    const sources = await sourcesCol.find({ topic_id: topic.id }).toArray();

    return jsonSuccess({ topic: { ...topic, sources } });
  } catch (err) {
    return handleApiError(err);
  }
}
