import { NextRequest } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { buildMetaOAuthUrl } from '@/lib/meta/client';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { signOAuthState } from '@/lib/security/encryption';
import { SocialAccount } from '@/types/database';

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const col = await getCollection<SocialAccount>('social_accounts');
    const accounts = await col
      .find(
        { user_id: user.id },
        { projection: { encrypted_access_token: 0 } }
      )
      .sort({ created_at: -1 })
      .toArray();

    return jsonSuccess({ accounts });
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
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const accountId = request.nextUrl.searchParams.get('id');
    if (!accountId) {
      return jsonError('INVALID_REQUEST', 'Account id query parameter is required', 400);
    }

    const col = await getCollection<SocialAccount>('social_accounts');
    const updated = await col.findOneAndUpdate(
      { id: accountId, user_id: user.id },
      {
        $set: {
          status: 'disconnected',
          encrypted_access_token: null,
        },
      },
      {
        returnDocument: 'after',
        projection: { encrypted_access_token: 0 },
      }
    );

    if (!updated) {
      return jsonError('NOT_FOUND', 'Social account not found', 404);
    }

    return jsonSuccess({ account: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
