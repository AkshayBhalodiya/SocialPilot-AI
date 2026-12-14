import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { hashPassword } from '@/lib/auth/password';
import {
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';

const signupSchema = z.object({
  full_name: z.string().min(1, 'Full name is required').max(120),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = signupSchema.parse(body);
    const email = parsed.email.toLowerCase().trim();

    const usersCol = await getCollection('users');
    const existing = await usersCol.findOne({ email });
    if (existing) {
      return jsonError('EMAIL_EXISTS', 'An account with this email already exists', 409);
    }

    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = await hashPassword(parsed.password);

    await usersCol.insertOne({
      id: userId,
      email,
      full_name: parsed.full_name.trim(),
      password_hash: passwordHash,
      created_at: now,
    });

    const profilesCol = await getCollection('profiles');
    await profilesCol.insertOne({
      id: userId,
      full_name: parsed.full_name.trim(),
      email,
      timezone: 'Asia/Kolkata',
      created_at: now,
    });

    const subsCol = await getCollection('subscriptions');
    await subsCol.insertOne({
      id: crypto.randomUUID(),
      user_id: userId,
      plan_name: 'free',
      status: 'active',
      provider_subscription_id: null,
      current_period_end: null,
      created_at: now,
    });

    const token = await signSessionToken({
      id: userId,
      email,
      full_name: parsed.full_name.trim(),
    });

    const response = jsonSuccess(
      { user: { id: userId, email, full_name: parsed.full_name.trim() } },
      201
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
