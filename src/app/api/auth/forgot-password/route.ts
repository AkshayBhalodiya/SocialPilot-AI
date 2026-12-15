import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonSuccess } from '@/lib/security/api-response';

const forgotSchema = z.object({
  email: z.string().email('Valid email is required'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = forgotSchema.parse(body);
    const email = parsed.email.toLowerCase().trim();

    const usersCol = await getCollection<{ id: string; email: string }>('users');
    const user = await usersCol.findOne({ email });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

      const resetsCol = await getCollection('password_resets');
      await resetsCol.deleteMany({ user_id: user.id });
      await resetsCol.insertOne({
        id: crypto.randomUUID(),
        user_id: user.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
        created_at: new Date().toISOString(),
      });

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

      if (process.env.RESEND_API_KEY) {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.NOTIFICATION_FROM_EMAIL || 'SocialPilot AI <noreply@socialpilot.ai>',
            to: [email],
            subject: 'Reset your SocialPilot AI password',
            text: `Click the link below to reset your password (valid for 1 hour):\n\n${resetUrl}`,
          }),
        }).catch(() => {});
      }
    }

    // Always return generic success to prevent email enumeration
    return jsonSuccess({
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (err) {
    return handleApiError(err);
  }
}
