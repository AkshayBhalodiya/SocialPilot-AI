import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { hasAiProviderConfigured } from '@/lib/openai/client';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { analyzeBusinessProfile } from '@/services/ai/business-agent';
import { Business } from '@/types/database';

const createBusinessSchema = z.object({
  name: z.string().min(1, 'Business name is required').max(120),
  industry: z.string().min(1, 'Industry is required').max(120),
  location: z.string().max(120).optional(),
  target_audience: z.string().max(500).optional(),
  language: z.string().default('Gujarati'),
  goals: z.string().max(500).optional(),
  website_url: z.string().url().optional().or(z.literal('')),
  brand_tone: z.string().max(200).optional(),
  run_ai_profile: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const col = await getCollection<Business>('businesses');
    const businesses = await col
      .find({ user_id: user.id })
      .sort({ created_at: -1 })
      .toArray();

    return jsonSuccess({ businesses });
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

    const allowance = await checkPlanAllowance(user.id, 'business');
    if (!allowance.allowed) {
      return jsonError('PLAN_LIMIT_REACHED', allowance.reason || 'Plan limit reached', 403);
    }

    const body = await request.json();
    const parsed = createBusinessSchema.parse(body);

    let brandProfile = null;
    if (parsed.run_ai_profile && hasAiProviderConfigured()) {
      try {
        const aiResult = await analyzeBusinessProfile({
          name: parsed.name,
          industry: parsed.industry,
          location: parsed.location || null,
          target_audience: parsed.target_audience || null,
          language: parsed.language,
          goals: parsed.goals || null,
          brand_tone: parsed.brand_tone || null,
        });
        brandProfile = aiResult.profile;

        const usageCol = await getCollection('usage_logs');
        await usageCol.insertOne({
          id: crypto.randomUUID(),
          user_id: user.id,
          service: 'business_understanding_agent',
          units: aiResult.usageTokens,
          cost: 0,
          created_at: new Date().toISOString(),
        });
      } catch {
        // Proceed even if optional AI profiling fails
      }
    }

    const business: Business = {
      id: crypto.randomUUID(),
      user_id: user.id,
      name: parsed.name,
      industry: parsed.industry,
      location: parsed.location || null,
      target_audience: parsed.target_audience || null,
      language: parsed.language,
      goals: parsed.goals || null,
      website_url: parsed.website_url || null,
      brand_tone: parsed.brand_tone || null,
      brand_profile: brandProfile,
      created_at: new Date().toISOString(),
    };

    const col = await getCollection<Business>('businesses');
    await col.insertOne({ ...business });

    return jsonSuccess({ business }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
