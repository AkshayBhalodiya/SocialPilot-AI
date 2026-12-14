import {
  publishToFacebookPage,
  publishToInstagram,
} from '@/lib/meta/client';
import { decryptToken } from '@/lib/security/encryption';
import { createAdminClient } from '@/lib/supabase/admin';
import { SocialPlatform } from '@/types/database';

export interface PublishExecutionResult {
  published: boolean;
  skipped?: boolean;
  reason?: string;
  externalPostId?: string;
}

/**
 * Executes a scheduled post publication with mandatory server-side
 * human-approval verification, idempotent job claiming, and full audit logging.
 */
export async function executeScheduledPublish(
  scheduleId: string
): Promise<PublishExecutionResult> {
  const admin = createAdminClient();

  // 1. Load schedule, post, media assets, and social account
  const { data: schedule, error: schedError } = await admin
    .from('posting_schedules')
    .select(
      `
      *,
      post:content_posts(*, media_assets(*)),
      social_account:social_accounts(*)
    `
    )
    .eq('id', scheduleId)
    .single();

  if (schedError || !schedule) {
    throw new Error(`Schedule ${scheduleId} not found`);
  }

  if (schedule.status === 'cancelled' || schedule.status === 'paused') {
    return { published: false, skipped: true, reason: `Schedule is ${schedule.status}` };
  }

  if (schedule.status === 'completed') {
    return { published: false, skipped: true, reason: 'Schedule already completed' };
  }

  const post = schedule.post;
  const account = schedule.social_account;

  if (!post || !account) {
    throw new Error('Schedule missing linked post or social account');
  }

  // 2. Mandatory Human Approval Verification (Server-Side)
  const allowedStatuses = new Set(['approved', 'scheduled', 'publishing']);
  if (!allowedStatuses.has(post.status)) {
    throw new Error(
      `Publishing blocked: post status is '${post.status}'. Explicit human approval is required.`
    );
  }

  if (!post.approved_at || !post.approved_by || post.approved_by !== post.user_id) {
    throw new Error(
      'Publishing blocked: missing valid owner approval metadata (approved_at / approved_by).'
    );
  }

  // 3. Validate social account status and token
  if (account.status !== 'connected' || !account.encrypted_access_token) {
    throw new Error(`Social account ${account.id} is not connected or missing token`);
  }

  if (account.token_expires_at && new Date(account.token_expires_at) <= new Date()) {
    await admin
      .from('social_accounts')
      .update({ status: 'expired' })
      .eq('id', account.id);
    throw new Error('Social account OAuth token has expired');
  }

  // 4. Validate caption & media
  const captionText = [
    post.caption || '',
    Array.isArray(post.hashtags) && post.hashtags.length > 0 ? post.hashtags.join(' ') : '',
  ]
    .filter(Boolean)
    .join('\n\n')
    .trim();

  if (!captionText) {
    throw new Error('Publishing blocked: post caption is empty');
  }

  const assets = Array.isArray(post.media_assets) ? post.media_assets : [];
  let mediaUrl: string | undefined;

  if (assets.length > 0) {
    const primaryAsset = assets[0];
    const { data: signed, error: signError } = await admin.storage
      .from('socialpilot-media')
      .createSignedUrl(primaryAsset.storage_path, 1800);
    if (signError || !signed?.signedUrl) {
      throw new Error('Failed to generate signed URL for media asset');
    }
    mediaUrl = signed.signedUrl;
  }

  if (account.platform === 'instagram' && !mediaUrl) {
    throw new Error('Instagram publishing requires at least one image or video media asset');
  }

  // 5. Atomic Idempotent Job Claim
  const idempotencyKey = `publish:${schedule.id}:${post.id}:${account.id}`;
  const { data: claimRows, error: claimError } = await admin.rpc('claim_publishing_job', {
    p_schedule_id: schedule.id,
    p_idempotency_key: idempotencyKey,
  });

  if (claimError || !claimRows || claimRows.length === 0) {
    throw new Error(`Failed to claim publishing job: ${claimError?.message}`);
  }

  const claim = claimRows[0] as {
    job_id: string;
    claimed: boolean;
    current_status: string;
    attempt_count: number;
  };

  if (!claim.claimed) {
    return {
      published: false,
      skipped: true,
      reason: `Job already ${claim.current_status} (idempotent skip)`,
    };
  }

  // Mark post and schedule as processing
  await admin.from('content_posts').update({ status: 'publishing' }).eq('id', post.id);
  await admin.from('posting_schedules').update({ status: 'processing' }).eq('id', schedule.id);

  // 6. Decrypt token and call Meta Graph API
  const accessToken = decryptToken(account.encrypted_access_token);
  const platform = account.platform as SocialPlatform;

  try {
    const publishRes =
      platform === 'instagram'
        ? await publishToInstagram(account.account_id, accessToken, {
            caption: captionText,
            mediaUrl,
            mediaType: post.content_type,
          })
        : await publishToFacebookPage(account.account_id, accessToken, {
            caption: captionText,
            mediaUrl,
            mediaType: post.content_type,
          });

    const publishedAt = new Date().toISOString();

    await admin.from('publishing_logs').insert({
      job_id: claim.job_id,
      platform,
      external_post_id: publishRes.externalPostId,
      response: publishRes.rawResponse,
      status: 'published',
      published_at: publishedAt,
    });

    await admin
      .from('publishing_jobs')
      .update({ status: 'completed', last_error: null })
      .eq('id', claim.job_id);

    await admin
      .from('posting_schedules')
      .update({ status: 'completed' })
      .eq('id', schedule.id);

    await admin
      .from('content_posts')
      .update({ status: 'published' })
      .eq('id', post.id);

    return {
      published: true,
      externalPostId: publishRes.externalPostId,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown publishing error';

    await admin.from('publishing_logs').insert({
      job_id: claim.job_id,
      platform,
      external_post_id: null,
      response: { error: message },
      status: 'failed',
      published_at: null,
    });

    await admin
      .from('publishing_jobs')
      .update({ status: 'failed', last_error: message })
      .eq('id', claim.job_id);

    await admin
      .from('posting_schedules')
      .update({ status: 'failed' })
      .eq('id', schedule.id);

    await admin
      .from('content_posts')
      .update({ status: 'failed' })
      .eq('id', post.id);

    throw err;
  }
}
