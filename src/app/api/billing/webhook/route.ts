import { NextRequest } from 'next/server';
import { jsonError, jsonSuccess } from '@/lib/security/api-response';
import { verifyHmacSha256Signature } from '@/lib/security/encryption';
import { createAdminClient } from '@/lib/supabase/admin';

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
    const planName = notes.plan_name as string | undefined;

    if (userId && planName) {
      const admin = createAdminClient();
      const periodEnd = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();

      await admin.from('subscriptions').upsert(
        {
          user_id: userId,
          plan_name: planName,
          status: 'active',
          provider_subscription_id: String(entity?.id || ''),
          current_period_end: periodEnd,
        },
        { onConflict: 'user_id' }
      );
    }
  }

  return jsonSuccess({ received: true });
}
