import { describe, expect, it, vi } from 'vitest';
import { analyzePerformanceFeedback } from '@/services/ai/analytics-agent';

// Mock Supabase admin client to test mandatory approval gate in isolation
const mockSingle = vi.fn();
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          single: mockSingle,
        }),
      }),
    }),
  }),
}));

import { executeScheduledPublish } from '@/services/publishing/publishing-service';

describe('Human Approval & Analytics Guards', () => {
  it('blocks publishing if post status is pending_approval', async () => {
    mockSingle.mockResolvedValueOnce({
      data: {
        id: 'sched-1',
        status: 'pending',
        post: {
          id: 'post-1',
          user_id: 'user-1',
          status: 'pending_approval',
          caption: 'Test caption',
          approved_at: null,
          approved_by: null,
        },
        social_account: {
          id: 'acc-1',
          platform: 'facebook',
          status: 'connected',
          encrypted_access_token: 'abc:def:ghi',
        },
      },
      error: null,
    });

    await expect(executeScheduledPublish('sched-1')).rejects.toThrow(
      /Explicit human approval is required/
    );
  });

  it('blocks publishing if approved_by does not match post owner', async () => {
    mockSingle.mockResolvedValueOnce({
      data: {
        id: 'sched-2',
        status: 'pending',
        post: {
          id: 'post-2',
          user_id: 'user-1',
          status: 'approved',
          caption: 'Test caption',
          approved_at: new Date().toISOString(),
          approved_by: 'other-user',
        },
        social_account: {
          id: 'acc-1',
          platform: 'facebook',
          status: 'connected',
          encrypted_access_token: 'abc:def:ghi',
        },
      },
      error: null,
    });

    await expect(executeScheduledPublish('sched-2')).rejects.toThrow(
      /missing valid owner approval metadata/
    );
  });

  it('returns low_confidence in Analytics Agent when fewer than 5 posts exist', async () => {
    const result = await analyzePerformanceFeedback([
      {
        post_id: 'p1',
        topic: 'Summer Sale',
        content_type: 'image',
        created_at: new Date().toISOString(),
        analytics: [{ reach: 100, impressions: 120, likes: 10, comments: 2, shares: 1, saves: 0 }],
      },
    ]);

    expect(result.recommendations.confidence).toBe('low_confidence');
    expect(result.usageTokens).toBe(0);
  });
});
