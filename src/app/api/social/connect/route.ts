import { NextRequest } from 'next/server';
import { buildMetaOAuthUrl } from '@/lib/meta/client';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { signOAuthState } from '@/lib/security/encryption';
import { getAuthenticatedUser } from '@/lib/supabase/server';

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { data, error } = await supabase
      .from('social_accounts')
      .select('id, business_id, platform, account_id, account_name, token_expires_at, status, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ accounts: data ?? [] });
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

    const body = await request.json().catch(() => ({}));
    const state = signOAuthState({
      userId: user.id,
      businessId: typeof body.business_id === 'string' ? body.business_id : undefined,
    });

    const authUrl = buildMetaOAuthUrl(state);
    return jsonSuccess({ auth_url: authUrl });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const accountId = request.nextUrl.searchParams.get('id');
    if (!accountId) {
      return jsonError('INVALID_REQUEST', 'Account id query parameter is required', 400);
    }

    const { data, error } = await supabase
      .from('social_accounts')
      .update({
        status: 'disconnected',
        encrypted_access_token: null,
      })
      .eq('id', accountId)
      .eq('user_id', user.id)
      .select('id, platform, account_name, status')
      .single();

    if (error || !data) {
      return jsonError('NOT_FOUND', 'Social account not found', 404);
    }

    return jsonSuccess({ account: data });
  } catch (err) {
    return handleApiError(err);
  }
}
