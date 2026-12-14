import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { ContentPost, PostingSchedule, PublishingJob, PublishingLog } from '@/types/database';

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const postsCol = await getCollection<ContentPost>('content_posts');
    const userPosts = await postsCol.find({ user_id: user.id }).toArray();
    const postIds = userPosts.map((p) => p.id);

    if (postIds.length === 0) {
      return jsonSuccess({ logs: [] });
    }

    const schedulesCol = await getCollection<PostingSchedule>('posting_schedules');
    const schedules = await schedulesCol.find({ post_id: { $in: postIds } }).toArray();
    const scheduleIds = schedules.map((s) => s.id);

    const jobsCol = await getCollection<PublishingJob>('publishing_jobs');
    const jobs =
      scheduleIds.length > 0
        ? await jobsCol.find({ schedule_id: { $in: scheduleIds } }).toArray()
        : [];
    const jobIds = jobs.map((j) => j.id);

    const logsCol = await getCollection<PublishingLog>('publishing_logs');
    const logs =
      jobIds.length > 0
        ? await logsCol.find({ job_id: { $in: jobIds } }).sort({ created_at: -1 }).limit(50).toArray()
        : [];

    const enriched = logs.map((log) => {
      const job = jobs.find((j) => j.id === log.job_id);
      const sched = job ? schedules.find((s) => s.id === job.schedule_id) : undefined;
      const post = sched ? userPosts.find((p) => p.id === sched.post_id) : undefined;
      return {
        ...log,
        post_id: post?.id || null,
        post_topic: post?.topic || null,
        last_error: job?.last_error || null,
      };
    });

    return jsonSuccess({ logs: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}
