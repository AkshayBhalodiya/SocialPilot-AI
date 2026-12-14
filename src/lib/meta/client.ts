import { SocialPlatform } from '@/types/database';

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || 'v21.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export interface DiscoveredMetaAccount {
  platform: SocialPlatform;
  account_id: string;
  account_name: string;
  access_token: string;
}

export function buildMetaOAuthUrl(state: string): string {
  const appId = process.env.META_APP_ID;
  const redirectUri = process.env.META_REDIRECT_URI;
  if (!appId || !redirectUri) {
    throw new Error('META_APP_ID or META_REDIRECT_URI is not configured');
  }

  const scopes = [
    'pages_show_list',
    'pages_read_engagement',
    'pages_manage_posts',
    'instagram_basic',
    'instagram_content_publish',
    'instagram_manage_insights',
  ].join(',');

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    state,
    scope: scopes,
    response_type: 'code',
  });

  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
}

export async function exchangeMetaCode(code: string): Promise<{
  access_token: string;
  expires_in?: number;
}> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const redirectUri = process.env.META_REDIRECT_URI;

  if (!appId || !appSecret || !redirectUri) {
    throw new Error('Meta OAuth environment variables are not configured');
  }

  const params = new URLSearchParams({
    client_id: appId,
    client_secret: appSecret,
    redirect_uri: redirectUri,
    code,
  });

  const res = await fetch(`${GRAPH_BASE}/oauth/access_token?${params.toString()}`);
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || 'Meta OAuth code exchange failed');
  }
  return data;
}

export async function exchangeLongLivedToken(shortLivedToken: string): Promise<{
  access_token: string;
  expires_in?: number;
}> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) {
    throw new Error('META_APP_ID or META_APP_SECRET is not configured');
  }

  const params = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: appId,
    client_secret: appSecret,
    fb_exchange_token: shortLivedToken,
  });

  const res = await fetch(`${GRAPH_BASE}/oauth/access_token?${params.toString()}`);
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || 'Failed to exchange long-lived Meta token');
  }
  return data;
}

export async function fetchConnectedMetaAccounts(
  userAccessToken: string
): Promise<DiscoveredMetaAccount[]> {
  const params = new URLSearchParams({
    fields: 'id,name,access_token,instagram_business_account{id,username,name}',
    access_token: userAccessToken,
  });

  const res = await fetch(`${GRAPH_BASE}/me/accounts?${params.toString()}`);
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || 'Failed to fetch Meta pages');
  }

  const accounts: DiscoveredMetaAccount[] = [];
  for (const page of data.data ?? []) {
    if (page.id && page.access_token) {
      accounts.push({
        platform: 'facebook',
        account_id: String(page.id),
        account_name: String(page.name || page.id),
        access_token: String(page.access_token),
      });
    }

    if (page.instagram_business_account?.id) {
      accounts.push({
        platform: 'instagram',
        account_id: String(page.instagram_business_account.id),
        account_name: String(
          page.instagram_business_account.username ||
            page.instagram_business_account.name ||
            page.instagram_business_account.id
        ),
        access_token: String(page.access_token),
      });
    }
  }

  return accounts;
}

export interface PublishMediaInput {
  caption: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'reel' | 'story' | 'carousel';
}

export async function publishToInstagram(
  igUserId: string,
  accessToken: string,
  input: PublishMediaInput
): Promise<{ externalPostId: string; rawResponse: Record<string, unknown> }> {
  if (!input.mediaUrl) {
    throw new Error('Instagram publishing requires a valid media URL');
  }

  const containerParams = new URLSearchParams({
    access_token: accessToken,
    caption: input.caption,
  });

  if (input.mediaType === 'reel' || input.mediaType === 'video') {
    containerParams.set('media_type', 'REELS');
    containerParams.set('video_url', input.mediaUrl);
  } else if (input.mediaType === 'story') {
    containerParams.set('media_type', 'STORIES');
    containerParams.set('image_url', input.mediaUrl);
  } else {
    containerParams.set('image_url', input.mediaUrl);
  }

  // Step 1: Create media container
  const createRes = await fetch(`${GRAPH_BASE}/${igUserId}/media`, {
    method: 'POST',
    body: containerParams,
  });
  const createData = await createRes.json();
  if (!createRes.ok || createData.error || !createData.id) {
    throw new Error(createData.error?.message || 'Instagram media container creation failed');
  }

  // Step 2: Publish media container
  const publishParams = new URLSearchParams({
    creation_id: String(createData.id),
    access_token: accessToken,
  });

  const pubRes = await fetch(`${GRAPH_BASE}/${igUserId}/media_publish`, {
    method: 'POST',
    body: publishParams,
  });
  const pubData = await pubRes.json();
  if (!pubRes.ok || pubData.error || !pubData.id) {
    throw new Error(pubData.error?.message || 'Instagram media publish failed');
  }

  return {
    externalPostId: String(pubData.id),
    rawResponse: { container: createData, publish: pubData },
  };
}

export async function publishToFacebookPage(
  pageId: string,
  pageAccessToken: string,
  input: PublishMediaInput
): Promise<{ externalPostId: string; rawResponse: Record<string, unknown> }> {
  let endpoint = `${GRAPH_BASE}/${pageId}/feed`;
  const params = new URLSearchParams({
    access_token: pageAccessToken,
  });

  if ((input.mediaType === 'reel' || input.mediaType === 'video') && input.mediaUrl) {
    endpoint = `${GRAPH_BASE}/${pageId}/videos`;
    params.set('file_url', input.mediaUrl);
    params.set('description', input.caption);
  } else if (input.mediaUrl) {
    endpoint = `${GRAPH_BASE}/${pageId}/photos`;
    params.set('url', input.mediaUrl);
    params.set('caption', input.caption);
  } else {
    params.set('message', input.caption);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    body: params,
  });
  const data = await res.json();
  if (!res.ok || data.error || !data.id) {
    throw new Error(data.error?.message || 'Facebook Page publish failed');
  }

  return {
    externalPostId: String(data.id),
    rawResponse: data,
  };
}

export async function fetchMetaPostInsights(
  platform: SocialPlatform,
  externalPostId: string,
  accessToken: string
): Promise<{
  reach: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}> {
  const metrics =
    platform === 'instagram'
      ? 'reach,impressions,likes,comments,shares,saved'
      : 'post_impressions,post_impressions_unique,post_engaged_users';

  const params = new URLSearchParams({
    metric: metrics,
    access_token: accessToken,
  });

  const res = await fetch(`${GRAPH_BASE}/${externalPostId}/insights?${params.toString()}`);
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || 'Failed to fetch Meta post insights');
  }

  const result = {
    reach: 0,
    impressions: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
  };

  for (const item of data.data ?? []) {
    const val = Number(item.values?.[0]?.value ?? 0);
    if (item.name === 'reach' || item.name === 'post_impressions_unique') result.reach = val;
    if (item.name === 'impressions' || item.name === 'post_impressions') result.impressions = val;
    if (item.name === 'likes') result.likes = val;
    if (item.name === 'comments') result.comments = val;
    if (item.name === 'shares') result.shares = val;
    if (item.name === 'saved') result.saves = val;
  }

  return result;
}

export interface MetaProfileSnapshot {
  platform: SocialPlatform;
  account_id: string;
  account_name: string;
  biography?: string;
  website?: string;
  category?: string;
  followers_count?: number;
  follows_count?: number;
  media_count?: number;
  recent_captions: string[];
}

/**
 * Fetches live Instagram Business or Facebook Page profile info & recent captions
 * for AI Profile Audit and Topic Suggestions.
 */
export async function fetchMetaProfileDetails(
  platform: SocialPlatform,
  accountId: string,
  accessToken: string,
  fallbackName?: string
): Promise<MetaProfileSnapshot> {
  if (platform === 'instagram') {
    const profileParams = new URLSearchParams({
      fields: 'id,username,name,biography,website,followers_count,follows_count,media_count',
      access_token: accessToken,
    });
    const mediaParams = new URLSearchParams({
      fields: 'caption,media_type,like_count,comments_count',
      limit: '10',
      access_token: accessToken,
    });

    const [profileRes, mediaRes] = await Promise.all([
      fetch(`${GRAPH_BASE}/${accountId}?${profileParams.toString()}`),
      fetch(`${GRAPH_BASE}/${accountId}/media?${mediaParams.toString()}`),
    ]);

    const profileData = await profileRes.json().catch(() => ({}));
    const mediaData = await mediaRes.json().catch(() => ({}));

    const captions: string[] = Array.isArray(mediaData?.data)
      ? mediaData.data
          .map((m: { caption?: string }) => m.caption)
          .filter((c: unknown): c is string => typeof c === 'string' && c.trim().length > 0)
      : [];

    return {
      platform,
      account_id: accountId,
      account_name: String(profileData.username || profileData.name || fallbackName || accountId),
      biography: profileData.biography ? String(profileData.biography) : undefined,
      website: profileData.website ? String(profileData.website) : undefined,
      followers_count:
        typeof profileData.followers_count === 'number' ? profileData.followers_count : undefined,
      follows_count:
        typeof profileData.follows_count === 'number' ? profileData.follows_count : undefined,
      media_count:
        typeof profileData.media_count === 'number' ? profileData.media_count : undefined,
      recent_captions: captions,
    };
  }

  // Facebook Page
  const pageParams = new URLSearchParams({
    fields: 'id,name,about,category,fan_count,followers_count,website',
    access_token: accessToken,
  });
  const postsParams = new URLSearchParams({
    fields: 'message,created_time',
    limit: '10',
    access_token: accessToken,
  });

  const [pageRes, postsRes] = await Promise.all([
    fetch(`${GRAPH_BASE}/${accountId}?${pageParams.toString()}`),
    fetch(`${GRAPH_BASE}/${accountId}/posts?${postsParams.toString()}`),
  ]);

  const pageData = await pageRes.json().catch(() => ({}));
  const postsData = await postsRes.json().catch(() => ({}));

  const captions: string[] = Array.isArray(postsData?.data)
    ? postsData.data
        .map((p: { message?: string }) => p.message)
        .filter((m: unknown): m is string => typeof m === 'string' && m.trim().length > 0)
    : [];

  return {
    platform,
    account_id: accountId,
    account_name: String(pageData.name || fallbackName || accountId),
    biography: pageData.about ? String(pageData.about) : undefined,
    category: pageData.category ? String(pageData.category) : undefined,
    website: pageData.website ? String(pageData.website) : undefined,
    followers_count:
      typeof pageData.followers_count === 'number'
        ? pageData.followers_count
        : typeof pageData.fan_count === 'number'
          ? pageData.fan_count
          : undefined,
    media_count: captions.length,
    recent_captions: captions,
  };
}
