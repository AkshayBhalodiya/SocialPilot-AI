import { getCollection } from '@/lib/db/mongodb';

export interface NotificationSettings {
  user_id: string;
  email_enabled: boolean;
  email_address: string;
  whatsapp_enabled: boolean;
  whatsapp_number: string;
  notify_on_pending_approval: boolean;
  notify_on_publish_failure: boolean;
  updated_at: string;
}

export async function getNotificationSettings(
  userId: string,
  fallbackEmail = ''
): Promise<NotificationSettings> {
  const col = await getCollection<NotificationSettings>('notification_settings');
  const existing = await col.findOne({ user_id: userId });
  if (existing) return existing;

  return {
    user_id: userId,
    email_enabled: true,
    email_address: fallbackEmail,
    whatsapp_enabled: false,
    whatsapp_number: '',
    notify_on_pending_approval: true,
    notify_on_publish_failure: true,
    updated_at: new Date().toISOString(),
  };
}

export async function sendUserNotification(params: {
  userId: string;
  event: 'pending_approval' | 'publish_failed' | 'test';
  subject: string;
  message: string;
}): Promise<{ emailSent: boolean; whatsappSent: boolean }> {
  const settings = await getNotificationSettings(params.userId);
  let emailSent = false;
  let whatsappSent = false;

  if (
    params.event === 'pending_approval' &&
    !settings.notify_on_pending_approval
  ) {
    return { emailSent, whatsappSent };
  }

  if (
    params.event === 'publish_failed' &&
    !settings.notify_on_publish_failure
  ) {
    return { emailSent, whatsappSent };
  }

  // 1. Email via Resend API (when RESEND_API_KEY is configured)
  if (
    settings.email_enabled &&
    settings.email_address &&
    process.env.RESEND_API_KEY
  ) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.NOTIFICATION_FROM_EMAIL || 'SocialPilot AI <notifications@socialpilot.ai>',
          to: [settings.email_address],
          subject: params.subject,
          text: params.message,
        }),
      });
      emailSent = res.ok;
    } catch {
      emailSent = false;
    }
  }

  // 2. WhatsApp via Meta WhatsApp Cloud API (when WHATSAPP_ACCESS_TOKEN is configured)
  if (
    settings.whatsapp_enabled &&
    settings.whatsapp_number &&
    process.env.WHATSAPP_ACCESS_TOKEN &&
    process.env.WHATSAPP_PHONE_NUMBER_ID
  ) {
    try {
      const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: settings.whatsapp_number.replace(/[^0-9]/g, ''),
          type: 'text',
          text: { body: `${params.subject}\n\n${params.message}` },
        }),
      });
      whatsappSent = res.ok;
    } catch {
      whatsappSent = false;
    }
  }

  return { emailSent, whatsappSent };
}
