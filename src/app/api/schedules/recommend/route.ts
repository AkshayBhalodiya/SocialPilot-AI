import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { recommendPostingSchedule } from '@/services/scheduling/scheduling-agent';

const recommendSchema = z.object({
  business_id: z.string().uuid(),
  format: z.enum(['image', 'carousel', 'reel', 'story', 'video']).default('image'),
});

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const body = await request.json();
    const parsed = recommendSchema.parse(body);

    const { data: business, error: bizError } = await supabase
      .from('businesses')
      .select('industry, target_audience, goals')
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

    const recommendation = await recommendPostingSchedule({
      industry: business.industry,
      targetAudience: business.target_audience || 'General customers',
      timezone: profile?.timezone || 'Asia/Kolkata',
      format: parsed.format,
      goals: business.goals || 'Increase engagement and reach',
    });

    return jsonSuccess({ recommendation });
  } catch (err) {
    return handleApiError(err);
  }
}
