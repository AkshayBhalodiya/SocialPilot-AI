import { NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyPassword } from '@/lib/auth/password';
import {
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';

const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.parse(body);
    const email = parsed.email.toLowerCase().trim();

    const usersCol = await getCollection<{
      id: string;
      email: string;
      full_name?: string;
      password_hash: string;
    }>('users');

    const user = await usersCol.findOne({ email });
    if (!user) {
      return jsonError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const valid = await verifyPassword(parsed.password, user.password_hash);
    if (!valid) {
      return jsonError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const token = await signSessionToken({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
    });

    const response = jsonSuccess({
      user: { id: user.id, email: user.email, full_name: user.full_name },
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
