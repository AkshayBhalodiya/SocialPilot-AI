import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { runTopicResearch } from '@/services/research/research-agent';
import { Business, ResearchSource, ResearchTopic } from '@/types/database';

const researchRequestSchema = z.object({
  business_id: z.string().min(1, 'Valid Business ID is required'),
  focus: z.string().max(200).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const businessId = request.nextUrl.searchParams.get('business_id');
    const bizCol = await getCollection<Business>('businesses');
    const userBiz = await bizCol.find({ user_id: user.id }).toArray();
    const userBizIds = userBiz.map((b) => b.id);

    if (businessId && !userBizIds.includes(businessId)) {
      return jsonSuccess({ topics: [] });
    }

    const topicsCol = await getCollection<ResearchTopic>('research_topics');
    const sourcesCol = await getCollection<ResearchSource>('research_sources');

    const topics = await topicsCol
      .find({ business_id: businessId ? businessId : { $in: userBizIds } })
      .sort({ created_at: -1 })
      .limit(30)
      .toArray();

    const topicIds = topics.map((t) => t.id);
    const allSources =
      topicIds.length > 0
        ? await sourcesCol.find({ topic_id: { $in: topicIds } }).toArray()
        : [];

    const enriched = topics.map((t) => ({
      ...t,
      sources: allSources.filter((s) => s.topic_id === t.id),
    }));

    return jsonSuccess({ topics: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`research:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many research requests. Please wait a moment.', 429);
    }

    const body = await request.json();
    const parsed = researchRequestSchema.parse(body);

    const bizCol = await getCollection<Business>('businesses');
    const business = await bizCol.findOne({ id: parsed.business_id, user_id: user.id });

    if (!business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const { topics, usageTokens } = await runTopicResearch(business, parsed.focus);
    const topicsCol = await getCollection<ResearchTopic>('research_topics');
    const sourcesCol = await getCollection<ResearchSource>('research_sources');

    const insertedTopics: ResearchTopic[] = [];
    const now = new Date().toISOString();

    for (const item of topics) {
      const primarySource = item.sources[0];
      const topicRow: ResearchTopic = {
        id: crypto.randomUUID(),
        business_id: business.id,
        topic: item.topic,
        source_url: primarySource?.url || null,
        source_title: primarySource?.title || null,
        source_date: primarySource?.published_at || null,
        relevance_score: item.relevance_score,
        freshness: item.freshness,
        business_relevance: item.business_relevance,
        recommended_format: item.recommended_format,
        status: 'new',
        created_at: now,
      };

      await topicsCol.insertOne({ ...topicRow });

      if (item.sources.length > 0) {
        const sourceDocs = item.sources.map((s) => ({
          id: crypto.randomUUID(),
          topic_id: topicRow.id,
          title: s.title,
          url: s.url,
          published_at: s.published_at,
          verified: Boolean(s.verified),
          snippet: s.snippet || null,
          created_at: now,
        }));
        await sourcesCol.insertMany(sourceDocs);
      }

      insertedTopics.push({ ...topicRow, sources: item.sources });
    }

    const usageCol = await getCollection('usage_logs');
    await usageCol.insertOne({
      id: crypto.randomUUID(),
      user_id: user.id,
      service: 'research_agent',
      units: usageTokens,
      cost: 0,
      created_at: now,
    });

    return jsonSuccess({ topics: insertedTopics }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
