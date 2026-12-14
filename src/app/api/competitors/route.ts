import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { analyzeCompetitors } from '@/services/ai/competitor-agent';
import { Business } from '@/types/database';

const competitorSchema = z.object({
  business_id: z.string().min(1),
  competitors: z.array(z.string().min(1)).min(1).max(3),
});

export async function GET(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const businessId = request.nextUrl.searchParams.get('business_id');
    const bizCol = await getCollection<Business>('businesses');
    const userBiz = await bizCol.find({ user_id: user.id }).toArray();
    const userBizIds = userBiz.map((b) => b.id);

    if (businessId && !userBizIds.includes(businessId)) {
      return jsonSuccess({ analyses: [] });
    }

    const col = await getCollection('competitor_analyses');
    const analyses = await col
      .find({ business_id: businessId ? businessId : { $in: userBizIds } })
      .sort({ created_at: -1 })
      .limit(10)
      .toArray();

    return jsonSuccess({ analyses });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const rl = checkRateLimit(`competitors:${user.id}`, 8, 60_000);
    if (!rl.allowed) {
      return jsonError('RATE_LIMITED', 'Too many competitor analysis requests', 429);
    }

    const body = await request.json();
    const parsed = competitorSchema.parse(body);

    const bizCol = await getCollection<Business>('businesses');
    const business = await bizCol.findOne({ id: parsed.business_id, user_id: user.id });
    if (!business) {
      return jsonError('NOT_FOUND', 'Business not found', 404);
    }

    const { analysis, usageTokens } = await analyzeCompetitors({
      business,
      competitors: parsed.competitors,
    });

    const doc = {
      id: crypto.randomUUID(),
      business_id: business.id,
      user_id: user.id,
      ...analysis,
      created_at: new Date().toISOString(),
    };

    const col = await getCollection('competitor_analyses');
    await col.insertOne({ ...doc });

    const usageCol = await getCollection('usage_logs');
    await usageCol.insertOne({
      id: crypto.randomUUID(),
      user_id: user.id,
      service: 'competitor_agent',
      units: usageTokens,
      cost: 0,
      created_at: new Date().toISOString(),
    });

    return jsonSuccess({ analysis: doc }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
