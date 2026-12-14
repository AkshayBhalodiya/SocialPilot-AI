import { NextRequest, NextResponse } from 'next/server';
import {
  exchangeLongLivedToken,
  exchangeMetaCode,
  fetchConnectedMetaAccounts,
} from '@/lib/meta/client';
import { encryptToken, verifyOAuthState } from '@/lib/security/encryption';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const oauthError = searchParams.get('error');

  if (oauthError || !code || !state) {
    return NextResponse.redirect(
      `${origin}/social-accounts?error=${encodeURIComponent(oauthError || 'missing_code_or_state')}`
    );
  }

  try {
    const statePayload = verifyOAuthState(state);
    const shortToken = await exchangeMetaCode(code);
    const longToken = await exchangeLongLivedToken(shortToken.access_token);
    const expiresAt = longToken.expires_in
      ? new Date(Date.now() + longToken.expires_in * 1000).toISOString()
      : new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString();

    const accounts = await fetchConnectedMetaAccounts(longToken.access_token);
    const admin = createAdminClient();

    for (const acc of accounts) {
      const encrypted = encryptToken(acc.access_token);
      await admin.from('social_accounts').upsert(
        {
          user_id: statePayload.userId,
          business_id: statePayload.businessId || null,
          platform: acc.platform,
          account_id: acc.account_id,
          account_name: acc.account_name,
          encrypted_access_token: encrypted,
          token_expires_at: expiresAt,
          status: 'connected',
        },
        { onConflict: 'user_id,platform,account_id' }
      );
    }

    return NextResponse.redirect(`${origin}/social-accounts?connected=${accounts.length}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'oauth_failed';
    return NextResponse.redirect(`${origin}/social-accounts?error=${encodeURIComponent(msg)}`);
  }
}
