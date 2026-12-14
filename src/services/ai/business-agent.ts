import { generateStructuredJson } from '@/lib/openai/client';
import { BrandProfile, Business } from '@/types/database';

export async function analyzeBusinessProfile(
  business: Pick<
    Business,
    'name' | 'industry' | 'location' | 'target_audience' | 'language' | 'goals' | 'brand_tone'
  >
): Promise<{ profile: BrandProfile; usageTokens: number }> {
  const systemPrompt = `You are Agent 1 (Business Understanding Agent) for SocialPilot AI.
Analyze the provided business details and return a JSON object with:
{
  "target_audience_profile": "concise summary of ideal customers, pain points, and buying triggers",
  "brand_voice": "tone, style, and language guidance",
  "business_categories": ["category1", "category2"],
  "content_pillars": ["pillar1", "pillar2", "pillar3", "pillar4"]
}`;

  const userPrompt = `Business Name: ${business.name}
Industry: ${business.industry}
Location: ${business.location || 'India'}
Target Audience: ${business.target_audience || 'General local customers'}
Language: ${business.language || 'Gujarati'}
Marketing Goals: ${business.goals || 'Brand awareness and sales'}
Preferred Brand Tone: ${business.brand_tone || 'Friendly, trustworthy, modern'}`;

  const { data, usageTokens } = await generateStructuredJson<BrandProfile>(
    systemPrompt,
    userPrompt,
    0.3
  );

  return { profile: data, usageTokens };
}
