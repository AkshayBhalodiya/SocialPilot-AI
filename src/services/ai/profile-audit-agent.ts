import { MetaProfileSnapshot } from '@/lib/meta/client';
import { generateStructuredJson } from '@/lib/openai/client';
import { Business, ProfileAudit } from '@/types/database';

export async function analyzeSocialProfile(params: {
  snapshot: MetaProfileSnapshot;
  business?: Pick<Business, 'name' | 'industry' | 'location' | 'target_audience' | 'language' | 'goals'> | null;
}): Promise<{ audit: ProfileAudit; usageTokens: number }> {
  const { snapshot, business } = params;
  const language = business?.language || 'Gujarati';

  const systemPrompt = `You are Agent 7 (Social Profile Audit & Growth Strategist) for SocialPilot AI.
Analyze the connected ${snapshot.platform} account profile and recent posts, then return a JSON object:
{
  "profile_score": 0-100,
  "score_label": "Needs Work" | "Good" | "Strong" | "Excellent",
  "strengths": ["specific strength 1", "specific strength 2"],
  "improvements_needed": [
    {
      "area": "Bio & CTA" | "Content Mix" | "Posting Consistency" | "Website Link" | "Visual Branding",
      "priority": "high" | "medium" | "low",
      "recommendation": "actionable recommendation"
    }
  ],
  "suggested_bio": "optimized bio with clear value proposition and CTA (in ${language} or English)",
  "suggested_topics": [
    {
      "topic": "specific post topic tailored to this account",
      "format": "image" | "carousel" | "reel" | "story",
      "hook": "attention-grabbing opening line in ${language}",
      "reason": "why this post will perform well for this account"
    }
  ]
}
Provide 3-5 improvements_needed and 5 diverse suggested_topics.`;

  const userPrompt = `Platform: ${snapshot.platform}
Account Name: ${snapshot.account_name}
Bio / About: ${snapshot.biography || 'Not set'}
Category: ${snapshot.category || 'Not specified'}
Website: ${snapshot.website || 'Not set'}
Followers: ${snapshot.followers_count ?? 'Unknown'}
Media / Posts Count: ${snapshot.media_count ?? 'Unknown'}

Recent Captions (up to 10):
${
  snapshot.recent_captions.length > 0
    ? snapshot.recent_captions.map((c, i) => `${i + 1}. ${c.slice(0, 200)}`).join('\n')
    : 'No recent captions available.'
}

${
  business
    ? `Linked Business Context:
Name: ${business.name}
Industry: ${business.industry}
Location: ${business.location || 'India'}
Target Audience: ${business.target_audience || 'General customers'}
Language: ${business.language}
Goals: ${business.goals || 'Growth & sales'}`
    : ''
}`;

  const { data, usageTokens } = await generateStructuredJson<ProfileAudit>(
    systemPrompt,
    userPrompt,
    0.4
  );

  const clampedScore = Math.min(100, Math.max(0, Math.round(Number(data.profile_score) || 65)));
  const scoreLabel: ProfileAudit['score_label'] =
    clampedScore >= 85
      ? 'Excellent'
      : clampedScore >= 70
        ? 'Strong'
        : clampedScore >= 50
          ? 'Good'
          : 'Needs Work';

  return {
    audit: {
      profile_score: clampedScore,
      score_label: data.score_label || scoreLabel,
      strengths: Array.isArray(data.strengths) ? data.strengths : [],
      improvements_needed: Array.isArray(data.improvements_needed) ? data.improvements_needed : [],
      suggested_bio: data.suggested_bio || '',
      suggested_topics: Array.isArray(data.suggested_topics) ? data.suggested_topics : [],
      metrics_snapshot: {
        followers_count: snapshot.followers_count,
        media_count: snapshot.media_count,
        biography: snapshot.biography,
        category: snapshot.category,
      },
    },
    usageTokens,
  };
}
