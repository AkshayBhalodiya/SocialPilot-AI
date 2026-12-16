import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import {
  exchangeLongLivedToken,
  exchangeMetaCode,
  fetchConnectedMetaAccounts,
  fetchMetaProfileDetails,
} from '@/lib/meta/client';
import { hasAiProviderConfigured } from '@/lib/openai/client';
import { encryptToken, verifyOAuthState } from '@/lib/security/encryption';
import { analyzeSocialProfile } from '@/services/ai/profile-audit-agent';
import { Business, SocialAccount } from '@/types/database';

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
    const col = await getCollection<SocialAccount>('social_accounts');
    const bizCol = await getCollection<Business>('businesses');
    const business = statePayload.businessId
      ? await bizCol.findOne({ id: statePayload.businessId, user_id: statePayload.userId })
      : await bizCol.findOne({ user_id: statePayload.userId }, { sort: { created_at: -1 } });

    const now = new Date().toISOString();

    for (const acc of accounts) {
      const encrypted = encryptToken(acc.access_token);

      // Automatically run Profile Audit & Topic Suggestions when linking
      let profileAudit = null;
      let lastAuditedAt = null;
      if (hasAiProviderConfigured()) {
        try {
          const snapshot = await fetchMetaProfileDetails(
            acc.platform,
            acc.account_id,
            acc.access_token,
            acc.account_name
          );
          const { audit } = await analyzeSocialProfile({ snapshot, business });
          profileAudit = audit;
          lastAuditedAt = now;
        } catch {
          // Non-blocking: user can also run/refresh audit from Social Accounts page
        }
      }

      await col.updateOne(
        {
          user_id: statePayload.userId,
          platform: acc.platform,
          account_id: acc.account_id,
        },
        {
          $set: {
            business_id: statePayload.businessId || business?.id || null,
            account_name: acc.account_name,
            encrypted_access_token: encrypted,
            token_expires_at: expiresAt,
            status: 'connected',
            ...(profileAudit ? { profile_audit: profileAudit, last_audited_at: lastAuditedAt } : {}),
          },
          $setOnInsert: {
            id: crypto.randomUUID(),
            user_id: statePayload.userId,
            platform: acc.platform,
            account_id: acc.account_id,
            created_at: now,
          },
        },
        { upsert: true }
      );
    }

    return NextResponse.redirect(`${origin}/social-accounts?connected=${accounts.length}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'oauth_failed';
    return NextResponse.redirect(`${origin}/social-accounts?error=${encodeURIComponent(msg)}`);
  }
}
