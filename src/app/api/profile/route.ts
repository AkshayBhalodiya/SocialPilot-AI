import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { Profile } from '@/types/database';

const updateProfileSchema = z.object({
  full_name: z.string().max(120).optional(),
  timezone: z.string().min(1).max(60).optional(),
});

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const profilesCol = await getCollection<Profile>('profiles');
    const profile = await profilesCol.findOne({ id: user.id });

    return jsonSuccess({
      profile: profile ?? {
        id: user.id,
        full_name: user.full_name || '',
        email: user.email,
        timezone: 'Asia/Kolkata',
      },
    });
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
    const parsed = updateProfileSchema.parse(body);

    const profilesCol = await getCollection<Profile>('profiles');
    await profilesCol.updateOne(
      { id: user.id },
      {
        $set: {
          ...parsed,
          email: user.email,
        },
        $setOnInsert: {
          id: user.id,
          created_at: new Date().toISOString(),
        },
      },
      { upsert: true }
    );

    const updated = await profilesCol.findOne({ id: user.id });
    return jsonSuccess({ profile: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
