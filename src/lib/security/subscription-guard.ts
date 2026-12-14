import { SupabaseClient } from '@supabase/supabase-js';
import { SubscriptionPlan } from '@/types/database';

export interface PlanLimits {
  maxBusinesses: number;
  maxMonthlyAiPosts: number;
  allowLiveResearch: boolean;
  allowVideoRendering: boolean;
  allowScheduling: boolean;
}

export const PLAN_LIMITS: Record<SubscriptionPlan, PlanLimits> = {
  free: {
    maxBusinesses: 1,
    maxMonthlyAiPosts: 10,
    allowLiveResearch: true,
    allowVideoRendering: false,
    allowScheduling: true,
  },
  starter: {
    maxBusinesses: 1,
    maxMonthlyAiPosts: 30,
    allowLiveResearch: true,
    allowVideoRendering: false,
    allowScheduling: true,
  },
  pro: {
    maxBusinesses: 2,
    maxMonthlyAiPosts: 100,
    allowLiveResearch: true,
    allowVideoRendering: true,
    allowScheduling: true,
  },
  business: {
    maxBusinesses: 5,
    maxMonthlyAiPosts: 300,
    allowLiveResearch: true,
    allowVideoRendering: true,
    allowScheduling: true,
  },
  agency: {
    maxBusinesses: 25,
    maxMonthlyAiPosts: 1500,
    allowLiveResearch: true,
    allowVideoRendering: true,
    allowScheduling: true,
  },
};

export type GatedFeature = 'business' | 'ai_post' | 'research' | 'video' | 'scheduling';

export async function getUserPlan(
  supabase: SupabaseClient,
  userId: string
): Promise<SubscriptionPlan> {
  const { data } = await supabase
    .from('subscriptions')
    .select('plan_name, status, current_period_end')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (!data || data.status !== 'active') {
    return 'free';
  }
  if (data.current_period_end && new Date(data.current_period_end) < new Date()) {
    return 'free';
  }
  return (data.plan_name as SubscriptionPlan) || 'free';
}

export async function checkPlanAllowance(
  supabase: SupabaseClient,
  userId: string,
  feature: GatedFeature
): Promise<{ allowed: boolean; plan: SubscriptionPlan; reason?: string }> {
  const plan = await getUserPlan(supabase, userId);
  const limits = PLAN_LIMITS[plan];

  if (feature === 'video' && !limits.allowVideoRendering) {
    return {
      allowed: false,
      plan,
      reason: `Video/Reel rendering requires Pro, Business, or Agency plan (current: ${plan}).`,
    };
  }

  if (feature === 'research' && !limits.allowLiveResearch) {
    return {
      allowed: false,
      plan,
      reason: `Live research is not enabled on the ${plan} plan.`,
    };
  }

  if (feature === 'scheduling' && !limits.allowScheduling) {
    return {
      allowed: false,
      plan,
      reason: `Scheduling is not enabled on the ${plan} plan.`,
    };
  }

  if (feature === 'business') {
    const { count } = await supabase
      .from('businesses')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    if ((count ?? 0) >= limits.maxBusinesses) {
      return {
        allowed: false,
        plan,
        reason: `Business limit reached (${limits.maxBusinesses}) for ${plan} plan. Upgrade to add more.`,
      };
    }
  }

  if (feature === 'ai_post') {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const { count } = await supabase
      .from('content_posts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', startOfMonth.toISOString());

    if ((count ?? 0) >= limits.maxMonthlyAiPosts) {
      return {
        allowed: false,
        plan,
        reason: `Monthly AI post limit (${limits.maxMonthlyAiPosts}) reached for ${plan} plan.`,
      };
    }
  }

  return { allowed: true, plan };
}
