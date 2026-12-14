import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { recommendPostingSchedule } from '@/services/scheduling/scheduling-agent';
import { Business, Profile } from '@/types/database';

const recommendSchema = z.object({
  business_id: z.string().min(1),
  format: z.enum(['image', 'carousel', 'reel', 'story', 'video']).default('image'),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const body = await request.json();
    const parsed = recommendSchema.parse(body);

    const bizCol = await getCollection<Business>('businesses');
    const business = await bizCol.findOne({ id: parsed.business_id, user_id: user.id });

    if (!business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const profilesCol = await getCollection<Profile>('profiles');
    const profile = await profilesCol.findOne({ id: user.id });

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
