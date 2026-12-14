import { generateStructuredJson } from '@/lib/openai/client';
import { Business, ContentFormat, SocialPlatform, VideoScript } from '@/types/database';

export interface CreativeGenerationOutput {
  headline: string;
  caption: string;
  hashtags: string[];
  cta: string;
  image_prompt: string;
  video_script?: VideoScript;
}

export async function generatePostCreative(params: {
  business: Pick<Business, 'name' | 'industry' | 'location' | 'target_audience' | 'language' | 'brand_tone' | 'goals'>;
  topic: string;
  format: ContentFormat;
  platforms: SocialPlatform[];
  language?: string;
}): Promise<{ creative: CreativeGenerationOutput; usageTokens: number }> {
  const targetLang = params.language || params.business.language || 'Gujarati';
  const includeVideo = params.format === 'reel' || params.format === 'video';

  const systemPrompt = `You are Agent 4 (Creative Agent) for SocialPilot AI.
Generate high-converting social media content tailored to the brand guidelines.
Write the headline, caption, and CTA in ${targetLang} (or bilingual ${targetLang} + English hashtags if natural).
The image_prompt MUST be written in clear English for an AI image generator (no text overlays unless specified, high-craft visual description).
Return valid JSON:
{
  "headline": "short hook headline",
  "caption": "engaging caption with line breaks and emojis where appropriate",
  "hashtags": ["#tag1", "#tag2"],
  "cta": "clear call to action",
  "image_prompt": "detailed English prompt for image generation"${
    includeVideo
      ? `,
  "video_script": {
    "title": "Reel title",
    "hook": "First 3-second hook",
    "audio_suggestion": "Upbeat background music style",
    "scenes": [
      {
        "scene_number": 1,
        "duration_seconds": 4,
        "visual_prompt": "English visual description for scene 1",
        "subtitle_text": "On-screen subtitle in ${targetLang}",
        "transition": "fade"
      }
    ]
  }`
      : ''
  }
}`;

  const userPrompt = `Business: ${params.business.name}
Industry: ${params.business.industry}
Location: ${params.business.location || 'India'}
Audience: ${params.business.target_audience || 'Local customers'}
Brand Tone: ${params.business.brand_tone || 'Warm, authentic, modern'}
Goal: ${params.business.goals || 'Increase engagement and inquiries'}
Topic: ${params.topic}
Format: ${params.format}
Platforms: ${params.platforms.join(', ')}`;

  const { data, usageTokens } = await generateStructuredJson<CreativeGenerationOutput>(
    systemPrompt,
    userPrompt,
    0.7
  );

  return {
    creative: {
      ...data,
      hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
    },
    usageTokens,
  };
}
