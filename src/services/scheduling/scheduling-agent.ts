import { generateStructuredJson } from '@/lib/openai/client';
import { ContentFormat, RecommendedFrequency } from '@/types/database';

export interface ScheduleSuggestionInput {
  industry: string;
  targetAudience: string;
  timezone: string;
  format: ContentFormat;
  goals: string;
  historicalBestHours?: number[];
}

/**
 * Agent 5: Scheduling Agent.
 * Separates AI recommendation from actual background job execution.
 */
export async function recommendPostingSchedule(
  input: ScheduleSuggestionInput
): Promise<RecommendedFrequency & { next_best_iso: string }> {
  const systemPrompt = `You are Agent 5 (Scheduling Agent) for SocialPilot AI.
Recommend optimal weekly posting frequency and the next best posting time in JSON:
{
  "posts_per_week": 5,
  "stories_per_week": 4,
  "confidence": "initial_estimate" | "moderate" | "high",
  "suggested_days": ["Monday", "Wednesday", "Friday"],
  "suggested_times": ["10:30", "19:00"],
  "next_best_iso": "ISO-8601 timestamp"
}`;

  const userPrompt = `Industry: ${input.industry}
Target Audience: ${input.targetAudience}
Timezone: ${input.timezone}
Content Format: ${input.format}
Goals: ${input.goals}
Current UTC Time: ${new Date().toISOString()}
Historical Best Hours: ${input.historicalBestHours?.join(', ') || 'None yet'}`;

  const { data } = await generateStructuredJson<
    RecommendedFrequency & { next_best_iso: string }
  >(systemPrompt, userPrompt, 0.3);

  return data;
}
