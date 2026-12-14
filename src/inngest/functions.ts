import crypto from 'crypto';
import { inngest } from '@/inngest/client';
import { getCollection } from '@/lib/db/mongodb';
import { fetchMetaPostInsights } from '@/lib/meta/client';
import { decryptToken } from '@/lib/security/encryption';
import { runDailyAutopilotForUser } from '@/services/ai/autopilot-service';
import { executeScheduledPublish } from '@/services/publishing/publishing-service';
import {
  AutopilotConfig,
  PostAnalytics,
  PostingSchedule,
  PublishingJob,
  PublishingLog,
  SocialAccount,
  SocialPlatform,
} from '@/types/database';

/**
 * Inngest Background Workflow:
 * Waits until scheduled_at, then verifies approval, account token, media,
 * and publishes idempotently to Meta Graph API with automatic retries.
 */
export const publishScheduledPostFn = inngest.createFunction(
  {
    id: 'publish-scheduled-post',
    retries: 3,
    triggers: [{ event: 'socialpilot/post.scheduled' }],
  },
  async ({ event, step }) => {
    const { scheduleId, scheduledAt } = event.data as {
      scheduleId: string;
      scheduledAt: string;
    };

    if (scheduledAt && new Date(scheduledAt).getTime() > Date.now()) {
      await step.sleepUntil('wait-until-scheduled-time', scheduledAt);
    }

    const result = await step.run('verify-and-publish', async () => {
      return await executeScheduledPublish(scheduleId);
    });

    return result;
  }
);

/**
 * Inngest Cron Workflow:
 * Every 6 hours, fetches insights for recently published posts and updates post_analytics.
 */
export const syncAnalyticsCronFn = inngest.createFunction(
  {
    id: 'sync-post-analytics',
    triggers: [{ cron: '0 */6 * * *' }],
  },
  async ({ step }) => {
    const syncedCount = await step.run('fetch-recent-post-insights', async () => {
      const logsCol = await getCollection<PublishingLog>('publishing_logs');
      const jobsCol = await getCollection<PublishingJob>('publishing_jobs');
      const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
      const accountsCol = await getCollection<SocialAccount>('social_accounts');
      const analyticsCol = await getCollection<PostAnalytics>('post_analytics');

      const logs = await logsCol
        .find({ status: 'published', external_post_id: { $ne: null } })
        .sort({ published_at: -1 })
        .limit(50)
        .toArray();

      let count = 0;
      for (const log of logs) {
        if (!log.external_post_id) continue;
        const job = await jobsCol.findOne({ id: log.job_id });
        if (!job) continue;
        const schedule = await schedulesCol.findOne({ id: job.schedule_id });
        if (!schedule) continue;
        const account = await accountsCol.findOne({ id: schedule.social_account_id });
        if (!account?.encrypted_access_token || account.status !== 'connected') continue;

        try {
          const token = decryptToken(account.encrypted_access_token);
          const insights = await fetchMetaPostInsights(
            log.platform as SocialPlatform,
            log.external_post_id,
            token
          );
          await analyticsCol.insertOne({
            id: crypto.randomUUID(),
            post_id: schedule.post_id,
            social_account_id: account.id,
            ...insights,
            recorded_at: new Date().toISOString(),
          });
          count += 1;
        } catch {
          // Skip individual failures without halting batch sync
        }
      }

      return count;
    });

    return { syncedCount };
  }
);

/**
 * Inngest Daily Autopilot Cron:
 * Runs every day at 03:00 UTC (08:30 AM IST) to generate & schedule
 * daily posts across all connected social accounts for Autopilot-enabled users.
 */
export const dailyAutopilotCronFn = inngest.createFunction(
  {
    id: 'daily-autopilot-generator',
    triggers: [{ cron: '0 3 * * *' }],
  },
  async ({ step }) => {
    const processed = await step.run('run-daily-autopilot-all-users', async () => {
      const configCol = await getCollection<AutopilotConfig>('autopilot_configs');
      const activeConfigs = await configCol.find({ enabled: true }).toArray();

      let totalCreated = 0;
      for (const cfg of activeConfigs) {
        try {
          const res = await runDailyAutopilotForUser(cfg.user_id, false);
          totalCreated += res.posts_created;
        } catch {
          // Continue processing other users if one fails
        }
      }
      return { users: activeConfigs.length, posts_created: totalCreated };
    });

    return processed;
  }
);

export const inngestFunctions = [
  publishScheduledPostFn,
  syncAnalyticsCronFn,
  dailyAutopilotCronFn,
];
