import { describe, expect, it, vi } from 'vitest';

const mockConfigFindOne = vi.fn();
const mockAccountsToArray = vi.fn();

vi.mock('@/lib/db/mongodb', () => ({
  getCollection: async (name: string) => {
    if (name === 'autopilot_configs') {
      return { findOne: mockConfigFindOne, insertOne: vi.fn(), updateOne: vi.fn() };
    }
    if (name === 'social_accounts') {
      return { find: () => ({ toArray: mockAccountsToArray }) };
    }
    return {};
  },
}));

vi.mock('@/lib/security/subscription-guard', () => ({
  checkPlanAllowance: async () => ({ allowed: true, plan: 'pro' }),
}));

import { runDailyAutopilotForUser } from '@/services/ai/autopilot-service';

describe('Daily Autopilot Service', () => {
  it('skips execution when Autopilot is disabled and forceRun is false', async () => {
    mockConfigFindOne.mockResolvedValueOnce({
      id: 'cfg-1',
      user_id: 'user-1',
      enabled: false,
      platforms: ['instagram'],
    });

    const res = await runDailyAutopilotForUser('user-1', false);
    expect(res.posts_created).toBe(0);
    expect(res.skipped_reason).toMatch(/disabled/i);
  });

  it('skips execution when no connected accounts match target platforms', async () => {
    mockConfigFindOne.mockResolvedValueOnce({
      id: 'cfg-1',
      user_id: 'user-1',
      enabled: true,
      platforms: ['instagram'],
    });
    mockAccountsToArray.mockResolvedValueOnce([]);

    const res = await runDailyAutopilotForUser('user-1', true);
    expect(res.posts_created).toBe(0);
    expect(res.skipped_reason).toMatch(/No connected social accounts/);
  });
});
