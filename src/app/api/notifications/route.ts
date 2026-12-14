import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import {
  getNotificationSettings,
  NotificationSettings,
  sendUserNotification,
} from '@/services/notifications/notification-service';

const updateSettingsSchema = z.object({
  email_enabled: z.boolean().optional(),
  email_address: z.string().email().optional().or(z.literal('')),
  whatsapp_enabled: z.boolean().optional(),
  whatsapp_number: z.string().max(25).optional(),
  notify_on_pending_approval: z.boolean().optional(),
  notify_on_publish_failure: z.boolean().optional(),
});

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const settings = await getNotificationSettings(user.id, user.email);
    return jsonSuccess({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const body = await request.json();
    const parsed = updateSettingsSchema.parse(body);

    const col = await getCollection<NotificationSettings>('notification_settings');
    const updated = await col.findOneAndUpdate(
      { user_id: user.id },
      {
        $set: {
          ...parsed,
          updated_at: new Date().toISOString(),
        },
        $setOnInsert: {
          user_id: user.id,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    return jsonSuccess({ settings: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const result = await sendUserNotification({
      userId: user.id,
      event: 'test',
      subject: 'SocialPilot AI: Test Notification',
      message: 'Your Approval & Publishing alerts are configured and working.',
    });

    return jsonSuccess({ result });
  } catch (err) {
    return handleApiError(err);
  }
}
