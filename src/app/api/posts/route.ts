import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, jsonError, jsonSuccess } from '@/lib/security/api-response';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const createPostSchema = z.object({
  business_id: z.string().uuid(),
  topic: z.string().min(1),
  headline: z.string().optional(),
  caption: z.string().optional(),
  hashtags: z.array(z.string()).optional(),
  cta: z.string().optional(),
  content_type: z.enum(['image', 'carousel', 'reel', 'story', 'video']).default('image'),
  platforms: z.array(z.enum(['instagram', 'facebook'])).min(1).default(['instagram', 'facebook']),
});

export async function GET(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const status = request.nextUrl.searchParams.get('status');
    const businessId = request.nextUrl.searchParams.get('business_id');

    let query = supabase
      .from('content_posts')
      .select('*, media_assets(*), posting_schedules(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }
    if (businessId) {
      query = query.eq('business_id', businessId);
    }

    const { data, error } = await query;
    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    // Generate short-lived signed URLs for private media assets
    const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : null;
    const postsWithSignedMedia = await Promise.all(
      (data ?? []).map(async (post) => {
        if (!admin || !Array.isArray(post.media_assets) || post.media_assets.length === 0) {
          return post;
        }
        const enrichedAssets = await Promise.all(
          post.media_assets.map(async (asset: { storage_path: string }) => {
            const { data: signed } = await admin.storage
              .from('socialpilot-media')
              .createSignedUrl(asset.storage_path, 3600);
            return { ...asset, signed_url: signed?.signedUrl || '' };
          })
        );
        return { ...post, media_assets: enrichedAssets };
      })
    );

    return jsonSuccess({ posts: postsWithSignedMedia });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return jsonError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const body = await request.json();
    const parsed = createPostSchema.parse(body);

    const { data, error } = await supabase
      .from('content_posts')
      .insert({
        user_id: user.id,
        business_id: parsed.business_id,
        topic: parsed.topic,
        headline: parsed.headline || null,
        caption: parsed.caption || null,
        hashtags: parsed.hashtags || [],
        cta: parsed.cta || null,
        content_type: parsed.content_type,
        platforms: parsed.platforms,
        status: 'pending_approval',
      })
      .select('*')
      .single();

    if (error) {
      return jsonError('DB_ERROR', error.message, 500);
    }

    return jsonSuccess({ post: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
