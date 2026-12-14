import { describe, expect, it } from 'vitest';
import { checkPlanAllowance, PLAN_LIMITS } from '@/lib/security/subscription-guard';

function createMockSupabase(options: {
  planName: string;
  status?: string;
  businessCount?: number;
  postCount?: number;
}) {
  return {
    from: (table: string) => {
      if (table === 'subscriptions') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  single: async () => ({
                    data: {
                      plan_name: options.planName,
                      status: options.status || 'active',
                      current_period_end: null,
                    },
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'businesses') {
        return {
          select: () => ({
            eq: async () => ({ count: options.businessCount ?? 0 }),
          }),
        };
      }
      if (table === 'content_posts') {
        return {
          select: () => ({
            eq: () => ({
              gte: async () => ({ count: options.postCount ?? 0 }),
            }),
          }),
        };
      }
      return {};
    },
  } as never;
}

describe('Subscription Plan Allowance', () => {
  it('blocks video rendering on free and starter plans', async () => {
    const freeRes = await checkPlanAllowance(
      createMockSupabase({ planName: 'free' }),
      'u1',
      'video'
    );
    expect(freeRes.allowed).toBe(false);

    const proRes = await checkPlanAllowance(
      createMockSupabase({ planName: 'pro' }),
      'u1',
      'video'
    );
    expect(proRes.allowed).toBe(true);
  });

  it('enforces maxBusinesses limit per plan', async () => {
    const freeLimit = PLAN_LIMITS.free.maxBusinesses;
    const res = await checkPlanAllowance(
      createMockSupabase({ planName: 'free', businessCount: freeLimit }),
      'u1',
      'business'
    );
    expect(res.allowed).toBe(false);
    expect(res.reason).toMatch(/Business limit reached/);
  });

  it('enforces monthly AI post quota per plan', async () => {
    const starterLimit = PLAN_LIMITS.starter.maxMonthlyAiPosts;
    const res = await checkPlanAllowance(
      createMockSupabase({ planName: 'starter', postCount: starterLimit }),
      'u1',
      'ai_post'
    );
    expect(res.allowed).toBe(false);
    expect(res.reason).toMatch(/Monthly AI post limit/);
  });
});
