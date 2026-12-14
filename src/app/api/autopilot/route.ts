import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import {
  getOrCreateAutopilotConfig,
  runDailyAutopilotForUser,
} from '@/services/ai/autopilot-service';
import { AutopilotConfig, SocialAccount } from '@/types/database';

const updateAutopilotSchema = z.object({
  enabled: z.boolean().optional(),
  posts_per_day: z.number().int().min(1).max(3).optional(),
  preferred_times: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(3).optional(),
  timezone: z.string().min(1).max(60).optional(),
  platforms: z
    .array(z.enum(['instagram', 'facebook', 'linkedin', 'youtube']))
    .min(1)
    .optional(),
  formats: z.array(z.enum(['image', 'carousel', 'reel', 'story', 'video'])).min(1).optional(),
  generate_image: z.boolean().optional(),
  auto_publish_without_manual_approval: z.boolean().optional(),
});

export async function GET() {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const config = await getOrCreateAutopilotConfig(user.id);
    const accountsCol = await getCollection<SocialAccount>('social_accounts');
    const connectedAccounts = await accountsCol
      .find(
        { user_id: user.id, status: 'connected' },
        { projection: { encrypted_access_token: 0 } }
      )
      .toArray();

    return jsonSuccess({ config, connected_accounts: connectedAccounts });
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

    await getOrCreateAutopilotConfig(user.id);
    const body = await request.json();
    const parsed = updateAutopilotSchema.parse(body);

    const col = await getCollection<AutopilotConfig>('autopilot_configs');
    const updated = await col.findOneAndUpdate(
      { user_id: user.id },
      {
        $set: {
          ...parsed,
          updated_at: new Date().toISOString(),
        },
      },
      { returnDocument: 'after' }
    );

    return jsonSuccess({ config: updated });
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

    const result = await runDailyAutopilotForUser(user.id, true);
    if (result.skipped_reason) {
      return jsonError('AUTOPILOT_SKIPPED', result.skipped_reason, 400);
    }

    return jsonSuccess({ result }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
