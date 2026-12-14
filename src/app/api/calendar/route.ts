import { NextRequest } from 'next/server';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const from = request.nextUrl.searchParams.get('from');
    const to = request.nextUrl.searchParams.get('to');

    let query = supabase
      .from('posting_schedules')
      .select(
        `
        id,
        scheduled_at,
        timezone,
        status,
        post:content_posts(id, topic, headline, content_type, status, platforms),
        social_account:social_accounts(id, platform, account_name)
      `
      )
      .order('scheduled_at', { ascending: true });

    if (from) query = query.gte('scheduled_at', from);
    if (to) query = query.lte('scheduled_at', to);

    const { data: schedules, error } = await query;
    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ events: schedules ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}
