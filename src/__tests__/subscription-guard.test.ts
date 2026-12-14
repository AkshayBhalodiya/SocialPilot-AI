import { describe, expect, it, vi } from 'vitest';

const mockSubFindOne = vi.fn();
const mockBizCount = vi.fn();
const mockPostsCount = vi.fn();

vi.mock('@/lib/db/mongodb', () => ({
  getCollection: async (name: string) => {
    if (name === 'subscriptions') return { findOne: mockSubFindOne };
    if (name === 'businesses') return { countDocuments: mockBizCount };
    if (name === 'content_posts') return { countDocuments: mockPostsCount };
    return {};
  },
}));

import { checkPlanAllowance, PLAN_LIMITS } from '@/lib/security/subscription-guard';

describe('Subscription Plan Allowance (MongoDB)', () => {
  it('blocks video rendering on free and starter plans', async () => {
    mockSubFindOne.mockResolvedValueOnce({ plan_name: 'free', status: 'active' });
    const freeRes = await checkPlanAllowance('u1', 'video');
    expect(freeRes.allowed).toBe(false);

    mockSubFindOne.mockResolvedValueOnce({ plan_name: 'pro', status: 'active' });
    const proRes = await checkPlanAllowance('u1', 'video');
    expect(proRes.allowed).toBe(true);
  });

  it('enforces maxBusinesses limit per plan', async () => {
    mockSubFindOne.mockResolvedValueOnce({ plan_name: 'free', status: 'active' });
    mockBizCount.mockResolvedValueOnce(PLAN_LIMITS.free.maxBusinesses);

    const res = await checkPlanAllowance('u1', 'business');
    expect(res.allowed).toBe(false);
    expect(res.reason).toMatch(/Business limit reached/);
  });

  it('enforces monthly AI post quota per plan', async () => {
    mockSubFindOne.mockResolvedValueOnce({ plan_name: 'starter', status: 'active' });
    mockPostsCount.mockResolvedValueOnce(PLAN_LIMITS.starter.maxMonthlyAiPosts);

    const res = await checkPlanAllowance('u1', 'ai_post');
    expect(res.allowed).toBe(false);
    expect(res.reason).toMatch(/Monthly AI post limit/);
  });
});
