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
