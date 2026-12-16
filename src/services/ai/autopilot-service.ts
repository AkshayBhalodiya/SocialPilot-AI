import crypto from 'crypto';
import { inngest } from '@/inngest/client';
import { getCollection } from '@/lib/db/mongodb';
import { fetchMetaProfileDetails } from '@/lib/meta/client';
import { decryptToken } from '@/lib/security/encryption';
import { checkPlanAllowance } from '@/lib/security/subscription-guard';
import { generatePostCreative } from '@/services/ai/creative-agent';
import { analyzeSocialProfile } from '@/services/ai/profile-audit-agent';
import { generateAndStorePostImage } from '@/services/image/image-service';
import { sendUserNotification } from '@/services/notifications/notification-service';
import { renderAndStoreReelVideo } from '@/services/video/video-service';
import {
  AutopilotConfig,
  Business,
  ContentFormat,
  ContentPost,
  PostingSchedule,
  ResearchTopic,
  SocialAccount,
} from '@/types/database';

export async function getOrCreateAutopilotConfig(userId: string): Promise<AutopilotConfig> {
  const col = await getCollection<AutopilotConfig>('autopilot_configs');
  const existing = await col.findOne({ user_id: userId });
  if (existing) return existing;

  const defaultConfig: AutopilotConfig = {
    id: crypto.randomUUID(),
    user_id: userId,
    enabled: false,
    posts_per_day: 1,
    preferred_times: ['10:30'],
    timezone: 'Asia/Kolkata',
    platforms: ['instagram', 'facebook'],
    formats: ['image', 'carousel', 'reel'],
    generate_image: true,
    auto_publish_without_manual_approval: false,
    last_run_at: null,
    total_autopilot_posts: 0,
    updated_at: new Date().toISOString(),
  };

  await col.insertOne({ ...defaultConfig });
  return defaultConfig;
}

function computeNextSlotIso(timeHHMM: string): string {
  const [hhStr, mmStr] = timeHHMM.split(':');
  const hh = Math.min(23, Math.max(0, Number(hhStr) || 10));
  const mm = Math.min(59, Math.max(0, Number(mmStr) || 30));

  const now = new Date();
  const target = new Date(now);
  target.setHours(hh, mm, 0, 0);

  // If today's preferred slot already passed, schedule 2 minutes from now so it runs today
  if (target.getTime() <= now.getTime()) {
    return new Date(now.getTime() + 2 * 60 * 1000).toISOString();
  }
  return target.toISOString();
}

export interface AutopilotRunResult {
  posts_created: number;
  schedules_created: number;
  post_ids: string[];
  skipped_reason?: string;
}

/**
 * Runs Daily Autopilot for a user:
 * 1. Audits any connected Meta profile missing an audit
 * 2. Picks a tailored topic from profile audit / research / niche
 * 3. Generates caption, hashtags, CTA + AI image
 * 4. Creates post & schedules across all connected social accounts
 */
export async function runDailyAutopilotForUser(
  userId: string,
  forceRun = false
): Promise<AutopilotRunResult> {
  const config = await getOrCreateAutopilotConfig(userId);
  if (!config.enabled && !forceRun) {
    return { posts_created: 0, schedules_created: 0, post_ids: [], skipped_reason: 'Autopilot disabled' };
  }

  const allowance = await checkPlanAllowance(userId, 'ai_post');
  if (!allowance.allowed) {
    return {
      posts_created: 0,
      schedules_created: 0,
      post_ids: [],
      skipped_reason: allowance.reason || 'Plan quota reached',
    };
  }

  const accountsCol = await getCollection<SocialAccount>('social_accounts');
  const connectedAccounts = await accountsCol
    .find({ user_id: userId, status: 'connected' })
    .toArray();

  const targetAccounts = connectedAccounts.filter((acc) =>
    config.platforms.includes(acc.platform)
  );

  if (targetAccounts.length === 0) {
    return {
      posts_created: 0,
      schedules_created: 0,
      post_ids: [],
      skipped_reason: 'No connected social accounts matching selected platforms',
    };
  }

  const bizCol = await getCollection<Business>('businesses');
  const business = await bizCol.findOne({ user_id: userId }, { sort: { created_at: -1 } });

  // Ensure at least one connected Meta account has a fresh profile audit
  for (const acc of targetAccounts) {
    if (
      !acc.profile_audit &&
      (acc.platform === 'instagram' || acc.platform === 'facebook') &&
      acc.encrypted_access_token
    ) {
      try {
        const token = decryptToken(acc.encrypted_access_token);
        const snapshot = await fetchMetaProfileDetails(
          acc.platform,
          acc.account_id,
          token,
          acc.account_name || undefined
        );
        const { audit } = await analyzeSocialProfile({ snapshot, business });
        acc.profile_audit = audit;
        await accountsCol.updateOne(
          { id: acc.id },
          { $set: { profile_audit: audit, last_audited_at: new Date().toISOString() } }
        );
      } catch {
        // Non-blocking fallback
      }
    }
  }

  // Gather candidate topics from Profile Audits & Research Topics
  const auditTopics = targetAccounts.flatMap(
    (a) => a.profile_audit?.suggested_topics ?? []
  );
  const topicsCol = await getCollection<ResearchTopic>('research_topics');
  const researchTopics = business
    ? await topicsCol.find({ business_id: business.id, status: 'new' }).limit(10).toArray()
    : [];

  const postsCol = await getCollection<ContentPost>('content_posts');
  const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
  const countToCreate = Math.min(3, Math.max(1, config.posts_per_day || 1));

  const createdPostIds: string[] = [];
  let schedulesCreated = 0;

  const fallbackBusiness: Pick<
    Business,
    'name' | 'industry' | 'location' | 'target_audience' | 'language' | 'brand_tone' | 'goals'
  > = business || {
    name: targetAccounts[0].account_name || 'Our Brand',
    industry: targetAccounts[0].profile_audit?.metrics_snapshot?.category || 'Small Business',
    location: 'India',
    target_audience: 'Social media followers and potential customers',
    language: 'English',
    brand_tone: 'Engaging, authentic, modern',
    goals: 'Daily audience growth and engagement',
  };

  for (let i = 0; i < countToCreate; i++) {
    const auditPick = auditTopics[i];
    const researchPick = researchTopics[i];
    const format: ContentFormat =
      auditPick?.format ||
      researchPick?.recommended_format ||
      config.formats[i % config.formats.length] ||
      'image';

    const topic =
      auditPick?.topic ||
      researchPick?.topic ||
      `Daily ${fallbackBusiness.industry} highlight & customer tip (${new Date().toLocaleDateString()})`;

    const { creative } = await generatePostCreative({
      business: fallbackBusiness,
      topic,
      format,
      platforms: config.platforms,
      language: fallbackBusiness.language,
    });

    const now = new Date().toISOString();
    const postId = crypto.randomUUID();
    const autoApproved = Boolean(config.auto_publish_without_manual_approval);

    const post: ContentPost = {
      id: postId,
      user_id: userId,
      business_id: business?.id || null,
      plan_id: null,
      topic,
      headline: creative.headline,
      caption: creative.caption,
      hashtags: creative.hashtags,
      cta: creative.cta,
      image_prompt: creative.image_prompt,
      video_script: creative.video_script || null,
      content_type: format,
      platforms: config.platforms,
      status: autoApproved ? 'scheduled' : 'pending_approval',
      rejection_reason: null,
      approved_at: autoApproved ? now : null,
      approved_by: autoApproved ? userId : null,
      created_at: now,
    };

    await postsCol.insertOne({ ...post });
    createdPostIds.push(postId);

    if (researchPick?.id) {
      await topicsCol.updateOne({ id: researchPick.id }, { $set: { status: 'used' } });
    }

    // Render 9:16 Reel video if Reel/YouTube is targeted, otherwise generate AI image
    let mediaCreated = false;
    if (
      (format === 'reel' || format === 'video' || config.platforms.includes('youtube')) &&
      creative.video_script
    ) {
      try {
        await renderAndStoreReelVideo({
          userId,
          postId,
          script: creative.video_script,
          brandName: fallbackBusiness.name,
          includeVoiceover: true,
          brandLogoUrl: business?.brand_kit?.logo_url || null,
        });
        mediaCreated = true;
      } catch {
        mediaCreated = false;
      }
    }

    if (
      !mediaCreated &&
      (config.generate_image || config.platforms.includes('instagram')) &&
      creative.image_prompt
    ) {
      try {
        await generateAndStorePostImage({
          userId,
          postId,
          prompt: creative.image_prompt,
          aspect: format === 'story' || format === 'reel' ? 'portrait' : 'square',
        });
      } catch {
        // Non-blocking if image API is unavailable
      }
    }

    if (autoApproved) {
      const slotTime =
        config.preferred_times[i % Math.max(1, config.preferred_times.length)] || '10:30';
      const scheduledAt = computeNextSlotIso(slotTime);

      for (const acc of targetAccounts) {
        const sched: PostingSchedule = {
          id: crypto.randomUUID(),
          post_id: postId,
          social_account_id: acc.id,
          scheduled_at: scheduledAt,
          timezone: config.timezone || 'Asia/Kolkata',
          status: 'pending',
          created_at: now,
        };
        await schedulesCol.insertOne({ ...sched });
        schedulesCreated += 1;

        await inngest
          .send({
            name: 'socialpilot/post.scheduled',
            data: {
              scheduleId: sched.id,
              scheduledAt: sched.scheduled_at,
            },
          })
          .catch(() => {});
      }
    } else {
      await sendUserNotification({
        userId,
        event: 'pending_approval',
        subject: 'SocialPilot AI Autopilot: Daily Post Ready for Approval',
        message: `Autopilot drafted "${topic}". Review and approve it in your Approval Center.`,
      }).catch(() => {});
    }
  }

  const configCol = await getCollection<AutopilotConfig>('autopilot_configs');
  await configCol.updateOne(
    { user_id: userId },
    {
      $set: { last_run_at: new Date().toISOString(), updated_at: new Date().toISOString() },
      $inc: { total_autopilot_posts: createdPostIds.length },
    }
  );

  return {
    posts_created: createdPostIds.length,
    schedules_created: schedulesCreated,
    post_ids: createdPostIds,
  };
}
