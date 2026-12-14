import { NextRequest } from 'next/server';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getAuthenticatedUser } from '@/lib/supabase/server';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;

    const { data: topic, error } = await supabase
      .from('research_topics')
      .select('*, sources:research_sources(*)')
      .eq('id', id)
      .single();

    if (error || !topic) {
      return jsonError('NOT_FOUND', 'Research topic not found', 404);
    }

    return jsonSuccess({ topic });
  } catch (err) {
    return handleApiError(err);
  }
}
