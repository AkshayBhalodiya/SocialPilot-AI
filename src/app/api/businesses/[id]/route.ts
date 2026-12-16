import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { hasAiProviderConfigured } from '@/lib/openai/client';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { analyzeBusinessProfile } from '@/services/ai/business-agent';
import { Business } from '@/types/database';

const updateBusinessSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  industry: z.string().min(1).max(120).optional(),
  location: z.string().max(120).optional(),
  target_audience: z.string().max(500).optional(),
  language: z.string().optional(),
  goals: z.string().max(500).optional(),
  website_url: z.string().url().optional().or(z.literal('')),
  brand_tone: z.string().max(200).optional(),
  brand_kit: z
    .object({
      primary_color: z.string().max(20).optional(),
      secondary_color: z.string().max(20).optional(),
      logo_url: z.string().max(500).optional(),
      hashtag_sets: z
        .array(
          z.object({
            name: z.string().min(1).max(60),
            tags: z.array(z.string()),
          })
        )
        .optional(),
    })
    .optional(),
  reanalyze_ai: z.boolean().optional().default(false),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateBusinessSchema.parse(body);

    const col = await getCollection<Business>('businesses');
    const existing = await col.findOne({ id, user_id: user.id });

    if (!existing) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const { reanalyze_ai, ...fields } = parsed;
    let brandProfile = existing.brand_profile;

    if (reanalyze_ai && hasAiProviderConfigured()) {
      try {
        const aiRes = await analyzeBusinessProfile({
          name: fields.name ?? existing.name,
          industry: fields.industry ?? existing.industry,
          location: fields.location ?? existing.location,
          target_audience: fields.target_audience ?? existing.target_audience,
          language: fields.language ?? existing.language,
          goals: fields.goals ?? existing.goals,
          brand_tone: fields.brand_tone ?? existing.brand_tone,
        });
        brandProfile = aiRes.profile;
      } catch {
        // Keep existing profile
      }
    }

    const updateDoc: Partial<Business> = {
      ...fields,
      website_url: fields.website_url === '' ? null : fields.website_url,
      brand_profile: brandProfile,
    };

    const updated = await col.findOneAndUpdate(
      { id, user_id: user.id },
      { $set: updateDoc },
      { returnDocument: 'after' }
    );

    if (!updated) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    return jsonSuccess({ business: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const { id } = await context.params;
    const col = await getCollection<Business>('businesses');
    await col.deleteOne({ id, user_id: user.id });

    return jsonSuccess({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
