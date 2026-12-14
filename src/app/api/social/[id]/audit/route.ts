import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { fetchMetaProfileDetails, MetaProfileSnapshot } from '@/lib/meta/client';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { decryptToken } from '@/lib/security/encryption';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { analyzeSocialProfile } from '@/services/ai/profile-audit-agent';
import { Business, ResearchTopic, SocialAccount } from '@/types/database';

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`social_audit:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many profile audit requests. Please wait.', 429);
    }

    const { id } = await context.params;
    const accountsCol = await getCollection<SocialAccount>('social_accounts');
    const account = await accountsCol.findOne({ id, user_id: user.id });

    if (!account) {
      return jsonError('NOT_FOUND', 'Social account not found', 404);
    }

    if (account.status !== 'connected' || !account.encrypted_access_token) {
      return jsonError('ACCOUNT_DISCONNECTED', 'Social account must be connected to audit', 400);
    }

    const accessToken = decryptToken(account.encrypted_access_token);

    let snapshot: MetaProfileSnapshot;
    try {
      snapshot = await fetchMetaProfileDetails(
        account.platform,
        account.account_id,
        accessToken,
        account.account_name || undefined
      );
    } catch {
      snapshot = {
        platform: account.platform,
        account_id: account.account_id,
        account_name: account.account_name || account.account_id,
        recent_captions: [],
      };
    }

    const bizCol = await getCollection<Business>('businesses');
    const business = account.business_id
      ? await bizCol.findOne({ id: account.business_id, user_id: user.id })
      : await bizCol.findOne({ user_id: user.id }, { sort: { created_at: -1 } });

    const { audit, usageTokens } = await analyzeSocialProfile({
      snapshot,
      business,
    });

    const now = new Date().toISOString();
    const updatedAccount = await accountsCol.findOneAndUpdate(
      { id: account.id, user_id: user.id },
      {
        $set: {
          profile_audit: audit,
          last_audited_at: now,
        },
      },
      {
        returnDocument: 'after',
        projection: { encrypted_access_token: 0 },
      }
    );

    // Save suggested topics into research_topics if user has a business
    if (business && audit.suggested_topics.length > 0) {
      const topicsCol = await getCollection<ResearchTopic>('research_topics');
      await topicsCol.insertMany(
        audit.suggested_topics.map((t) => ({
          id: crypto.randomUUID(),
          business_id: business.id,
          topic: t.topic,
          source_url: null,
          source_title: `${account.platform.toUpperCase()} Profile Audit (${account.account_name || account.account_id})`,
          source_date: now,
          relevance_score: audit.profile_score,
          freshness: 'recent',
          business_relevance: 'high',
          recommended_format: t.format,
          status: 'new',
          created_at: now,
        }))
      );
    }

    const usageCol = await getCollection('usage_logs');
    await usageCol.insertOne({
      id: crypto.randomUUID(),
      user_id: user.id,
      service: 'profile_audit_agent',
      units: usageTokens,
      cost: 0,
      created_at: now,
    });

    return jsonSuccess({ account: updatedAccount, audit });
  } catch (err) {
    return handleApiError(err);
  }
}
