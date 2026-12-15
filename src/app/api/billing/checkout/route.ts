import { NextRequest } from 'next/server';
import Razorpay from 'razorpay';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { getUserPlan, PLAN_LIMITS } from '@/lib/security/subscription-guard';
import { Subscription } from '@/types/database';

const PLAN_PRICES_PAISE = {
  starter: 29900,
  pro: 79900,
  business: 149900,
  agency: 299900,
} as const;

const checkoutSchema = z.object({
  plan_name: z.enum(['starter', 'pro', 'business', 'agency']),
});

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const subsCol = await getCollection<Subscription>('subscriptions');
    const subscription = await subsCol.findOne(
      { user_id: user.id },
      { sort: { created_at: -1 } }
    );

    const usageCol = await getCollection('usage_logs');
    const usage = await usageCol
      .find({ user_id: user.id })
      .sort({ created_at: -1 })
      .limit(20)
      .toArray();

    const planName = await getUserPlan(user.id);
    const limits = PLAN_LIMITS[planName];
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const [businessesUsed, monthlyPostsUsed] = await Promise.all([
      (await getCollection('businesses')).countDocuments({ user_id: user.id }),
      (await getCollection('content_posts')).countDocuments({
        user_id: user.id,
        created_at: { $gte: startOfMonth.toISOString() },
      }),
    ]);

    return jsonSuccess({
      subscription: subscription ?? { plan_name: 'free', status: 'active' },
      usage,
      quota_usage: {
        plan: planName,
        businesses_used: businessesUsed,
        businesses_limit: limits.maxBusinesses,
        monthly_posts_used: monthlyPostsUsed,
        monthly_posts_limit: limits.maxMonthlyAiPosts,
        video_enabled: limits.allowVideoRendering,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return jsonError('CONFIG_ERROR', 'Razorpay keys are not configured', 500);
    }

    const body = await request.json();
    const parsed = checkoutSchema.parse(body);
    const amount = PLAN_PRICES_PAISE[parsed.plan_name];

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount,
      currency: 'INR',
      receipt: `sp_${user.id.slice(0, 8)}_${Date.now()}`,
      notes: {
        user_id: user.id,
        plan_name: parsed.plan_name,
      },
    });

    return jsonSuccess({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: keyId,
      plan_name: parsed.plan_name,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
