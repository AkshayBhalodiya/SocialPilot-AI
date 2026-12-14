import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { jsonError, jsonSuccess } from '@/lib/security/api-response';
import { verifyHmacSha256Signature } from '@/lib/security/encryption';
import { Subscription, SubscriptionPlan } from '@/types/database';

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return jsonError('CONFIG_ERROR', 'RAZORPAY_WEBHOOK_SECRET is not configured', 500);
  }

  const signature = request.headers.get('x-razorpay-signature');
  if (!signature) {
    return jsonError('INVALID_SIGNATURE', 'Missing Razorpay signature header', 401);
  }

  const rawBody = await request.text();
  const isValid = verifyHmacSha256Signature(rawBody, signature, webhookSecret);
  if (!isValid) {
    return jsonError('INVALID_SIGNATURE', 'Razorpay webhook signature verification failed', 401);
  }

  const event = JSON.parse(rawBody);
  const eventType = event.event as string;

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const entity = event.payload?.payment?.entity || event.payload?.order?.entity;
    const notes = entity?.notes || {};
    const userId = notes.user_id as string | undefined;
    const planName = notes.plan_name as SubscriptionPlan | undefined;

    if (userId && planName) {
      const periodEnd = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
      const subsCol = await getCollection<Subscription>('subscriptions');

      await subsCol.updateOne(
        { user_id: userId },
        {
          $set: {
            plan_name: planName,
            status: 'active',
            provider_subscription_id: String(entity?.id || ''),
            current_period_end: periodEnd,
          },
          $setOnInsert: {
            id: crypto.randomUUID(),
            user_id: userId,
            created_at: new Date().toISOString(),
          },
        },
        { upsert: true }
      );
    }
  }

  return jsonSuccess({ received: true });
}
