import { inngest } from '@/inngest/client';
import { fetchMetaPostInsights } from '@/lib/meta/client';
import { decryptToken } from '@/lib/security/encryption';
import { createAdminClient } from '@/lib/supabase/admin';
import { executeScheduledPublish } from '@/services/publishing/publishing-service';
import { SocialPlatform } from '@/types/database';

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
      const admin = createAdminClient();
      const { data: logs } = await admin
        .from('publishing_logs')
        .select(
          `
          id,
          platform,
          external_post_id,
          job:publishing_jobs(
            schedule:posting_schedules(
              post_id,
              social_account:social_accounts(id, encrypted_access_token, status)
            )
          )
        `
        )
        .eq('status', 'published')
        .not('external_post_id', 'is', null)
        .order('published_at', { ascending: false })
        .limit(50);

      let count = 0;
      for (const log of logs ?? []) {
        const job = Array.isArray(log.job) ? log.job[0] : log.job;
        const schedule = job && (Array.isArray(job.schedule) ? job.schedule[0] : job.schedule);
        const account =
          schedule &&
          (Array.isArray(schedule.social_account)
            ? schedule.social_account[0]
            : schedule.social_account);

        if (
          !log.external_post_id ||
          !schedule?.post_id ||
          !account?.encrypted_access_token ||
          account.status !== 'connected'
        ) {
          continue;
        }

        try {
          const token = decryptToken(account.encrypted_access_token);
          const insights = await fetchMetaPostInsights(
            log.platform as SocialPlatform,
            log.external_post_id,
            token
          );
          await admin.from('post_analytics').insert({
            post_id: schedule.post_id,
            social_account_id: account.id,
            ...insights,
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

export const inngestFunctions = [publishScheduledPostFn, syncAnalyticsCronFn];
