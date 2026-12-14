import crypto from 'crypto';
import { claimPublishingJob, getCollection } from '@/lib/db/mongodb';
import { createSignedMediaUrl } from '@/lib/media/storage';
import { publishToFacebookPage, publishToInstagram } from '@/lib/meta/client';
import { publishToLinkedIn, publishToYouTubeShort } from '@/lib/platforms/additional-platforms';
import { decryptToken } from '@/lib/security/encryption';
import { sendUserNotification } from '@/services/notifications/notification-service';
import {
  ContentPost,
  MediaAsset,
  PostingSchedule,
  PublishingJob,
  PublishingLog,
  SocialAccount,
  SocialPlatform,
} from '@/types/database';

export interface PublishExecutionResult {
  published: boolean;
  skipped?: boolean;
  reason?: string;
  externalPostId?: string;
}

/**
 * Executes a scheduled post publication with mandatory server-side
 * human-approval verification, atomic MongoDB job claiming, and full audit logging.
 */
export async function executeScheduledPublish(
  scheduleId: string
): Promise<PublishExecutionResult> {
  const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
  const postsCol = await getCollection<ContentPost>('content_posts');
  const assetsCol = await getCollection<MediaAsset>('media_assets');
  const accountsCol = await getCollection<SocialAccount>('social_accounts');
  const jobsCol = await getCollection<PublishingJob>('publishing_jobs');
  const logsCol = await getCollection<PublishingLog>('publishing_logs');

  // 1. Load schedule, post, media assets, and social account
  const schedule = await schedulesCol.findOne({ id: scheduleId });
  if (!schedule) {
    throw new Error(`Schedule ${scheduleId} not found`);
  }

  if (schedule.status === 'cancelled' || schedule.status === 'paused') {
    return { published: false, skipped: true, reason: `Schedule is ${schedule.status}` };
  }

  if (schedule.status === 'completed') {
    return { published: false, skipped: true, reason: 'Schedule already completed' };
  }

  const [post, account, assets] = await Promise.all([
    postsCol.findOne({ id: schedule.post_id }),
    accountsCol.findOne({ id: schedule.social_account_id }),
    assetsCol.find({ post_id: schedule.post_id }).toArray(),
  ]);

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
    await accountsCol.updateOne({ id: account.id }, { $set: { status: 'expired' } });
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

  let mediaUrl: string | undefined;
  if (assets.length > 0) {
    mediaUrl = createSignedMediaUrl(assets[0].id, 1800);
  }

  if (account.platform === 'instagram' && !mediaUrl) {
    throw new Error('Instagram publishing requires at least one image or video media asset');
  }

  // 5. Atomic Idempotent Job Claim
  const idempotencyKey = `publish:${schedule.id}:${post.id}:${account.id}`;
  const claim = await claimPublishingJob(schedule.id, idempotencyKey);

  if (!claim.claimed) {
    return {
      published: false,
      skipped: true,
      reason: `Job already ${claim.current_status} (idempotent skip)`,
    };
  }

  await postsCol.updateOne({ id: post.id }, { $set: { status: 'publishing' } });
  await schedulesCol.updateOne({ id: schedule.id }, { $set: { status: 'processing' } });

  // 6. Decrypt token and call Meta Graph API
  const accessToken = decryptToken(account.encrypted_access_token);
  const platform = account.platform as SocialPlatform;

  try {
    let publishRes: { externalPostId: string; rawResponse: Record<string, unknown> };
    if (platform === 'instagram') {
      publishRes = await publishToInstagram(account.account_id, accessToken, {
        caption: captionText,
        mediaUrl,
        mediaType: post.content_type,
      });
    } else if (platform === 'linkedin') {
      publishRes = await publishToLinkedIn(account.account_id, accessToken, captionText);
    } else if (platform === 'youtube') {
      publishRes = await publishToYouTubeShort({
        accessToken,
        title: post.headline || post.topic,
        description: captionText,
        videoUrl: mediaUrl,
      });
    } else {
      publishRes = await publishToFacebookPage(account.account_id, accessToken, {
        caption: captionText,
        mediaUrl,
        mediaType: post.content_type,
      });
    }

    const publishedAt = new Date().toISOString();

    await logsCol.insertOne({
      id: crypto.randomUUID(),
      job_id: claim.job_id,
      platform,
      external_post_id: publishRes.externalPostId,
      response: publishRes.rawResponse,
      status: 'published',
      published_at: publishedAt,
      created_at: publishedAt,
    });

    await jobsCol.updateOne(
      { id: claim.job_id },
      { $set: { status: 'completed', last_error: null } }
    );
    await schedulesCol.updateOne({ id: schedule.id }, { $set: { status: 'completed' } });
    await postsCol.updateOne({ id: post.id }, { $set: { status: 'published' } });

    return {
      published: true,
      externalPostId: publishRes.externalPostId,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown publishing error';

    await logsCol.insertOne({
      id: crypto.randomUUID(),
      job_id: claim.job_id,
      platform,
      external_post_id: null,
      response: { error: message },
      status: 'failed',
      published_at: null,
      created_at: new Date().toISOString(),
    });

    await jobsCol.updateOne(
      { id: claim.job_id },
      { $set: { status: 'failed', last_error: message } }
    );
    await schedulesCol.updateOne({ id: schedule.id }, { $set: { status: 'failed' } });
    await postsCol.updateOne({ id: post.id }, { $set: { status: 'failed' } });

    await sendUserNotification({
      userId: post.user_id,
      event: 'publish_failed',
      subject: `SocialPilot AI: Publishing Failed (${platform})`,
      message: `Post "${post.topic}" failed to publish to ${platform}: ${message}`,
    }).catch(() => {});

    throw err;
  }
}
