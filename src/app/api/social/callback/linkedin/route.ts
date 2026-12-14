import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import {
  exchangeLinkedInCode,
  fetchLinkedInProfile,
} from '@/lib/platforms/additional-platforms';
import { encryptToken, verifyOAuthState } from '@/lib/security/encryption';
import { SocialAccount } from '@/types/database';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const oauthError = searchParams.get('error');

  if (oauthError || !code || !state) {
    return NextResponse.redirect(
      `${origin}/social-accounts?error=${encodeURIComponent(oauthError || 'linkedin_oauth_failed')}`
    );
  }

  try {
    const statePayload = verifyOAuthState(state);
    const tokenData = await exchangeLinkedInCode(code);
    const profile = await fetchLinkedInProfile(tokenData.access_token);
    const expiresAt = new Date(
      Date.now() + (tokenData.expires_in || 60 * 24 * 3600) * 1000
    ).toISOString();

    const col = await getCollection<SocialAccount>('social_accounts');
    await col.updateOne(
      {
        user_id: statePayload.userId,
        platform: 'linkedin',
        account_id: profile.id,
      },
      {
        $set: {
          business_id: statePayload.businessId || null,
          account_name: profile.name,
          encrypted_access_token: encryptToken(tokenData.access_token),
          token_expires_at: expiresAt,
          status: 'connected',
        },
        $setOnInsert: {
          id: crypto.randomUUID(),
          user_id: statePayload.userId,
          platform: 'linkedin',
          account_id: profile.id,
          created_at: new Date().toISOString(),
        },
      },
      { upsert: true }
    );

    return NextResponse.redirect(`${origin}/social-accounts?connected=1`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'linkedin_oauth_failed';
    return NextResponse.redirect(`${origin}/social-accounts?error=${encodeURIComponent(msg)}`);
  }
}
