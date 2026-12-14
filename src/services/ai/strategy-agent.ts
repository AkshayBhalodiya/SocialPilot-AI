import { generateStructuredJson } from '@/lib/openai/client';
import {
  Business,
  ContentFormat,
  RecommendedFrequency,
  ResearchTopic,
  SocialPlatform,
} from '@/types/database';

export interface StrategyPostSuggestion {
  day_offset: number;
  topic: string;
  format: ContentFormat;
  suggested_time: string;
  rationale: string;
}

export interface StrategyGenerationResult {
  strategy_summary: string;
  recommended_frequency: RecommendedFrequency;
  posts: StrategyPostSuggestion[];
}

export async function generateWeeklyStrategy(params: {
  business: Business;
  platforms: SocialPlatform[];
  language: string;
  planningPeriodDays: number;
  goal: string;
  contentFormats: ContentFormat[];
  researchTopics: Pick<ResearchTopic, 'topic' | 'recommended_format' | 'relevance_score'>[];
  timezone?: string;
}): Promise<{ strategy: StrategyGenerationResult; usageTokens: number }> {
  const tz = params.timezone || 'Asia/Kolkata';
  const startDate = new Date();

  const systemPrompt = `You are Agent 3 (Strategy Agent) for SocialPilot AI.
Create a practical social media content plan for the requested planning period.
Always tailor content to the business language (${params.language}), target audience, and goals.
Return valid JSON matching:
{
  "strategy_summary": "2-3 sentence overview of the weekly strategy",
  "recommended_frequency": {
    "posts_per_week": 5,
    "stories_per_week": 4,
    "confidence": "initial_estimate",
    "suggested_days": ["Monday", "Tuesday", "Thursday", "Friday", "Sunday"],
    "suggested_times": ["10:00", "18:30"]
  },
  "posts": [
    {
      "day_offset": 0,
      "topic": "Topic title",
      "format": "image" | "carousel" | "reel" | "story",
      "suggested_time": "ISO-8601 timestamp with timezone offset",
      "rationale": "Why this post fits the goal"
    }
  ]
}`;

  const userPrompt = `Business: ${params.business.name} (${params.business.industry})
Location: ${params.business.location || 'India'}
Target Audience: ${params.business.target_audience || 'Local customers'}
Brand Tone: ${params.business.brand_tone || 'Friendly and professional'}
Platforms: ${params.platforms.join(', ')}
Language: ${params.language}
Planning Period: ${params.planningPeriodDays} days starting ${startDate.toISOString()}
Timezone: ${tz}
Goal: ${params.goal}
Allowed Formats: ${params.contentFormats.join(', ')}

Available Research Topics:
${
  params.researchTopics.length > 0
    ? params.researchTopics
        .map((t) => `- ${t.topic} (score: ${t.relevance_score ?? 75}, format: ${t.recommended_format ?? 'image'})`)
        .join('\n')
    : 'No prior research topics saved; propose strong industry-relevant topics.'
}`;

  const { data, usageTokens } = await generateStructuredJson<StrategyGenerationResult>(
    systemPrompt,
    userPrompt,
    0.5
  );

  return { strategy: data, usageTokens };
}
