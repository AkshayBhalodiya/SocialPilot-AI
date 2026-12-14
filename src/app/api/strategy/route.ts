import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { generateWeeklyStrategy } from '@/services/ai/strategy-agent';

const strategySchema = z.object({
  business_id: z.string().uuid('Business ID is required'),
  platforms: z.array(z.enum(['instagram', 'facebook'])).min(1).default(['instagram', 'facebook']),
  language: z.string().default('Gujarati'),
  planning_period: z.number().int().min(1).max(30).default(7),
  goal: z.string().min(1).default('increase_sales'),
  content_formats: z
    .array(z.enum(['image', 'carousel', 'reel', 'story', 'video']))
    .min(1)
    .default(['image', 'carousel', 'reel', 'story']),
});

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`strategy:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many strategy requests', 429);
    }

    const body = await request.json();
    const parsed = strategySchema.parse(body);

    const { data: business, error: bizError } = await supabase
      .from('businesses')
      .select('*')
      .eq('id', parsed.business_id)
      .eq('user_id', user.id)
      .single();

    if (bizError || !business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('timezone')
      .eq('id', user.id)
      .single();

    const { data: researchTopics } = await supabase
      .from('research_topics')
      .select('topic, recommended_format, relevance_score')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false })
      .limit(10);

    const { strategy, usageTokens } = await generateWeeklyStrategy({
      business,
      platforms: parsed.platforms,
      language: parsed.language,
      planningPeriodDays: parsed.planning_period,
      goal: parsed.goal,
      contentFormats: parsed.content_formats,
      researchTopics: researchTopics ?? [],
      timezone: profile?.timezone || 'Asia/Kolkata',
    });

    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + parsed.planning_period);

    const { data: planRow, error: planError } = await supabase
      .from('content_plans')
      .insert({
        business_id: business.id,
        user_id: user.id,
        strategy: strategy.strategy_summary,
        recommended_frequency: strategy.recommended_frequency,
        start_date: startDate.toISOString().slice(0, 10),
        end_date: endDate.toISOString().slice(0, 10),
        status: 'active',
      })
      .select('*')
      .single();

    if (planError || !planRow) {
      return jsonError('DB_ERROR', planError?.message || 'Failed to save content plan', 500);
    }

    // Create initial posts in pending_approval status
    const postsToInsert = strategy.posts.map((p) => ({
      user_id: user.id,
      business_id: business.id,
      plan_id: planRow.id,
      topic: p.topic,
      content_type: p.format,
      platforms: parsed.platforms,
      status: 'pending_approval',
    }));

    const { data: createdPosts } = await supabase
      .from('content_posts')
      .insert(postsToInsert)
      .select('*');

    await supabase.from('usage_logs').insert({
      user_id: user.id,
      service: 'strategy_agent',
      units: usageTokens,
      cost: 0,
    });

    return jsonSuccess(
      {
        plan_id: planRow.id,
        strategy: strategy.strategy_summary,
        recommended_frequency: strategy.recommended_frequency,
        posts: (createdPosts ?? []).map((post, idx) => ({
          ...post,
          suggested_time: strategy.posts[idx]?.suggested_time,
        })),
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
