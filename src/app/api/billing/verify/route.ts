import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { verifyHmacSha256Signature } from '@/lib/security/encryption';
import { Subscription } from '@/types/database';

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

    const periodEnd = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    const subsCol = await getCollection<Subscription>('subscriptions');

    const subscription = await subsCol.findOneAndUpdate(
      { user_id: user.id },
      {
        $set: {
          plan_name: parsed.plan_name,
          status: 'active',
          provider_subscription_id: parsed.razorpay_payment_id,
          current_period_end: periodEnd,
        },
        $setOnInsert: {
          id: crypto.randomUUID(),
          user_id: user.id,
          created_at: new Date().toISOString(),
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    return jsonSuccess({ subscription });
  } catch (err) {
    return handleApiError(err);
  }
}
