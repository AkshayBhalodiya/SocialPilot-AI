import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { verifyHmacSha256Signature } from '@/lib/security/encryption';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  plan_name: z.enum(['starter', 'pro', 'business', 'agency']),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return jsonError('CONFIG_ERROR', 'RAZORPAY_KEY_SECRET is not configured', 500);
    }

    const body = await request.json();
    const parsed = verifyPaymentSchema.parse(body);

    const expectedPayload = `${parsed.razorpay_order_id}|${parsed.razorpay_payment_id}`;
    const valid = verifyHmacSha256Signature(
      expectedPayload,
      parsed.razorpay_signature,
      keySecret
    );

    if (!valid) {
      return jsonError('INVALID_SIGNATURE', 'Payment signature verification failed', 400);
    }

    const admin = createAdminClient();
    const periodEnd = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();

    const { data: subscription, error } = await admin
      .from('subscriptions')
      .upsert(
        {
          user_id: user.id,
          plan_name: parsed.plan_name,
          status: 'active',
          provider_subscription_id: parsed.razorpay_payment_id,
          current_period_end: periodEnd,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();

    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ subscription });
  } catch (err) {
    return handleApiError(err);
  }
}
