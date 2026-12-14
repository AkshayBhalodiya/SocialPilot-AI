import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { analyzeBusinessProfile } from '@/services/ai/business-agent';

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
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { data, error } = await supabase
      .from('businesses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ businesses: data ?? [] });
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

    const allowance = await checkPlanAllowance(supabase, user.id, 'business');
    if (!allowance.allowed) {
      return jsonError('PLAN_LIMIT_REACHED', allowance.reason || 'Plan limit reached', 403);
    }

    const body = await request.json();
    const parsed = createBusinessSchema.parse(body);

    let brandProfile = null;
    if (parsed.run_ai_profile && process.env.OPENAI_API_KEY) {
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

        await supabase.from('usage_logs').insert({
          user_id: user.id,
          service: 'business_understanding_agent',
          units: aiResult.usageTokens,
          cost: 0,
        });
      } catch {
        // Proceed with business creation even if optional AI profiling fails
      }
    }

    const { data, error } = await supabase
      .from('businesses')
      .insert({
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
      })
      .select('*')
      .single();

    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ business: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
