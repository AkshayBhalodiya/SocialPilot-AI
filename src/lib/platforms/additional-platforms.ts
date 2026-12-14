export function buildLinkedInOAuthUrl(state: string): string {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const redirectUri = process.env.LINKEDIN_REDIRECT_URI;
  if (!clientId || !redirectUri) {
    throw new Error('LINKEDIN_CLIENT_ID or LINKEDIN_REDIRECT_URI is not configured');
  }

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
    scope: 'openid profile w_member_social',
  });

  return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
}

export async function exchangeLinkedInCode(code: string): Promise<{
  access_token: string;
  expires_in: number;
}> {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  const redirectUri = process.env.LINKEDIN_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error('LinkedIn OAuth environment variables are not configured');
  }

  const params = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'LinkedIn token exchange failed');
  }
  return data;
}

export async function fetchLinkedInProfile(accessToken: string): Promise<{
  id: string;
  name: string;
}> {
  const res = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  if (!res.ok || !data.sub) {
    throw new Error('Failed to fetch LinkedIn userinfo');
  }
  return {
    id: String(data.sub),
    name: String(data.name || data.email || data.sub),
  };
}

export async function publishToLinkedIn(
  personId: string,
  accessToken: string,
  caption: string
): Promise<{ externalPostId: string; rawResponse: Record<string, unknown> }> {
  const body = {
    author: `urn:li:person:${personId}`,
    lifecycleState: 'PUBLISHED',
    specificContent: {
      'com.linkedin.ugc.ShareContent': {
        shareCommentary: { text: caption },
        shareMediaCategory: 'NONE',
      },
    },
    visibility: {
      'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
    },
  };

  const res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `LinkedIn publish failed (${res.status})`);
  }

  const postId = res.headers.get('x-restli-id') || String(data.id || `li_${Date.now()}`);
  return { externalPostId: postId, rawResponse: data };
}

export function buildYouTubeOAuthUrl(state: string): string {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.YOUTUBE_REDIRECT_URI;
  if (!clientId || !redirectUri) {
    throw new Error('GOOGLE_CLIENT_ID or YOUTUBE_REDIRECT_URI is not configured');
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    state,
    scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeYouTubeCode(code: string): Promise<{
  access_token: string;
  expires_in: number;
}> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.YOUTUBE_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error('Google / YouTube OAuth environment variables are not configured');
  }

  const params = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'YouTube token exchange failed');
  }
  return data;
}

export async function fetchYouTubeChannel(accessToken: string): Promise<{
  id: string;
  name: string;
}> {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const data = await res.json();
  const channel = data.items?.[0];
  if (!res.ok || !channel?.id) {
    throw new Error('No YouTube channel found for this Google account');
  }
  return {
    id: String(channel.id),
    name: String(channel.snippet?.title || channel.id),
  };
}

export async function publishToYouTubeShort(params: {
  accessToken: string;
  title: string;
  description: string;
  videoUrl?: string;
}): Promise<{ externalPostId: string; rawResponse: Record<string, unknown> }> {
  if (!params.videoUrl) {
    throw new Error('YouTube Shorts publishing requires a rendered video asset');
  }

  const videoRes = await fetch(params.videoUrl);
  if (!videoRes.ok) {
    throw new Error('Failed to fetch rendered video for YouTube upload');
  }
  const videoBuffer = await videoRes.arrayBuffer();

  const metadata = {
    snippet: {
      title: params.title.slice(0, 95),
      description: `${params.description}\n\n#Shorts`,
      categoryId: '22',
    },
    status: {
      privacyStatus: 'public',
    },
  };

  // Resumable upload initiation
  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata),
    }
  );

  const uploadUrl = initRes.headers.get('location');
  if (!initRes.ok || !uploadUrl) {
    throw new Error(`YouTube upload init failed (${initRes.status})`);
  }

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/mp4' },
    body: videoBuffer,
  });

  const data = await uploadRes.json().catch(() => ({}));
  if (!uploadRes.ok || !data.id) {
    throw new Error(data.error?.message || 'YouTube Shorts upload failed');
  }

  return { externalPostId: String(data.id), rawResponse: data };
}
