import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { runTopicResearch } from '@/services/research/research-agent';

const researchRequestSchema = z.object({
  business_id: z.string().uuid('Valid Business ID is required'),
  focus: z.string().max(200).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const businessId = request.nextUrl.searchParams.get('business_id');
    let query = supabase
      .from('research_topics')
      .select('*, sources:research_sources(*)')
      .order('created_at', { ascending: false })
      .limit(30);

    if (businessId) {
      query = query.eq('business_id', businessId);
    }

    const { data, error } = await query;
    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ topics: data ?? [] });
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

    const rl = checkRateLimit(`research:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many research requests. Please wait a moment.', 429);
    }

    const body = await request.json();
    const parsed = researchRequestSchema.parse(body);

    const { data: business, error: bizError } = await supabase
      .from('businesses')
      .select('*')
      .eq('id', parsed.business_id)
      .eq('user_id', user.id)
      .single();

    if (bizError || !business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const { topics, usageTokens } = await runTopicResearch(business, parsed.focus);

    const insertedTopics = [];
    for (const item of topics) {
      const primarySource = item.sources[0];
      const { data: topicRow, error: topicError } = await supabase
        .from('research_topics')
        .insert({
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
        })
        .select('*')
        .single();

      if (!topicError && topicRow) {
        if (item.sources.length > 0) {
          await supabase.from('research_sources').insert(
            item.sources.map((s) => ({
              topic_id: topicRow.id,
              title: s.title,
              url: s.url,
              published_at: s.published_at,
              verified: Boolean(s.verified),
              snippet: s.snippet || null,
            }))
          );
        }
        insertedTopics.push({ ...topicRow, sources: item.sources });
      }
    }

    await supabase.from('usage_logs').insert({
      user_id: user.id,
      service: 'research_agent',
      units: usageTokens,
      cost: 0,
    });

    return jsonSuccess({ topics: insertedTopics }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
