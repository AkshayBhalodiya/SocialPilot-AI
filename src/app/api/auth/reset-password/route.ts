import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { hashPassword } from '@/lib/auth/password';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';

const resetSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = resetSchema.parse(body);

    const tokenHash = crypto.createHash('sha256').update(parsed.token).digest('hex');
    const resetsCol = await getCollection<{
      id: string;
      user_id: string;
      token_hash: string;
      expires_at: string;
    }>('password_resets');

    const record = await resetsCol.findOne({ token_hash: tokenHash });
    if (!record || new Date(record.expires_at) <= new Date()) {
      return jsonError('INVALID_TOKEN', 'Reset link is invalid or has expired', 400);
    }

    const passwordHash = await hashPassword(parsed.password);
    const usersCol = await getCollection('users');
    await usersCol.updateOne({ id: record.user_id }, { $set: { password_hash: passwordHash } });
    await resetsCol.deleteMany({ user_id: record.user_id });

    return jsonSuccess({ reset: true });
  } catch (err) {
    return handleApiError(err);
  }
}
