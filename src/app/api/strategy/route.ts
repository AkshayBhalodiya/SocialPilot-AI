import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { generateWeeklyStrategy } from '@/services/ai/strategy-agent';
import { Business, ContentPlan, ContentPost, Profile, ResearchTopic } from '@/types/database';

const strategySchema = z.object({
  business_id: z.string().min(1, 'Business ID is required'),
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
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`strategy:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many strategy requests', 429);
    }

    const allowance = await checkPlanAllowance(user.id, 'ai_post');
    if (!allowance.allowed) {
      return jsonError('PLAN_LIMIT_REACHED', allowance.reason || 'Plan limit reached', 403);
    }

    const body = await request.json();
    const parsed = strategySchema.parse(body);

    const bizCol = await getCollection<Business>('businesses');
    const business = await bizCol.findOne({ id: parsed.business_id, user_id: user.id });

    if (!business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const profilesCol = await getCollection<Profile>('profiles');
    const profile = await profilesCol.findOne({ id: user.id });

    const topicsCol = await getCollection<ResearchTopic>('research_topics');
    const researchTopics = await topicsCol
      .find({ business_id: business.id })
      .sort({ created_at: -1 })
      .limit(10)
      .toArray();

    const { strategy, usageTokens } = await generateWeeklyStrategy({
      business,
      platforms: parsed.platforms,
      language: parsed.language,
      planningPeriodDays: parsed.planning_period,
      goal: parsed.goal,
      contentFormats: parsed.content_formats,
      researchTopics,
      timezone: profile?.timezone || 'Asia/Kolkata',
    });

    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + parsed.planning_period);
    const now = new Date().toISOString();

    const planRow: ContentPlan = {
      id: crypto.randomUUID(),
      business_id: business.id,
      user_id: user.id,
      strategy: strategy.strategy_summary,
      recommended_frequency: strategy.recommended_frequency,
      start_date: startDate.toISOString().slice(0, 10),
      end_date: endDate.toISOString().slice(0, 10),
      status: 'active',
      created_at: now,
    };

    const plansCol = await getCollection<ContentPlan>('content_plans');
    await plansCol.insertOne({ ...planRow });

    const postsToInsert: ContentPost[] = strategy.posts.map((p) => ({
      id: crypto.randomUUID(),
      user_id: user.id,
      business_id: business.id,
      plan_id: planRow.id,
      topic: p.topic,
      headline: null,
      caption: null,
      hashtags: [],
      cta: null,
      image_prompt: null,
      video_script: null,
      content_type: p.format,
      platforms: parsed.platforms,
      status: 'pending_approval',
      rejection_reason: null,
      approved_at: null,
      approved_by: null,
      created_at: now,
    }));

    if (postsToInsert.length > 0) {
      const postsCol = await getCollection<ContentPost>('content_posts');
      await postsCol.insertMany(postsToInsert.map((p) => ({ ...p })));
    }

    const usageCol = await getCollection('usage_logs');
    await usageCol.insertOne({
      id: crypto.randomUUID(),
      user_id: user.id,
      service: 'strategy_agent',
      units: usageTokens,
      cost: 0,
      created_at: now,
    });

    return jsonSuccess(
      {
        plan_id: planRow.id,
        strategy: strategy.strategy_summary,
        recommended_frequency: strategy.recommended_frequency,
        posts: postsToInsert.map((post, idx) => ({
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
