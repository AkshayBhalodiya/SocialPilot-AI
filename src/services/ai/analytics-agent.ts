import { generateStructuredJson } from '@/lib/openai/client';
import { ContentFormat, PostAnalytics } from '@/types/database';

export interface AnalyticsRecommendationResult {
  confidence: 'low_confidence' | 'moderate' | 'high';
  summary: string;
  top_topics: string[];
  best_formats: ContentFormat[];
  best_posting_windows: string[];
  underperforming_patterns: string[];
  next_week_actions: string[];
}

export interface PostWithAnalyticsRow {
  post_id: string;
  topic: string;
  content_type: ContentFormat;
  created_at: string;
  analytics: Pick<PostAnalytics, 'reach' | 'impressions' | 'likes' | 'comments' | 'shares' | 'saves'>[];
}

/**
 * Agent 6: Analytics Agent.
 * Prevents false causation by returning low_confidence when sample size < 5 posts.
 */
export async function analyzePerformanceFeedback(
  rows: PostWithAnalyticsRow[],
  language = 'English'
): Promise<{ recommendations: AnalyticsRecommendationResult; usageTokens: number }> {
  const sampleSize = rows.length;

  if (sampleSize < 5) {
    return {
      usageTokens: 0,
      recommendations: {
        confidence: 'low_confidence',
        summary: `Only ${sampleSize} published post(s) with analytics recorded so far. At least 5 published posts with metrics are needed before drawing reliable causal patterns.`,
        top_topics: rows.slice(0, 3).map((r) => r.topic),
        best_formats: ['image', 'reel'],
        best_posting_windows: ['10:00 AM - 12:00 PM IST', '6:30 PM - 8:30 PM IST'],
        underperforming_patterns: ['Insufficient historical data to determine underperforming patterns.'],
        next_week_actions: [
          'Publish at least 5 varied posts (images, carousels, and reels) to build a baseline.',
          'Keep monitoring reach and saves per format over the next 7 days.',
        ],
      },
    };
  }

  const systemPrompt = `You are Agent 6 (Analytics Agent) for SocialPilot AI.
Analyze post performance data and recommend improvements for next week's content strategy.
Do NOT claim causation if variance is small; set confidence to "moderate" for 5-14 posts and "high" for 15+ posts.
Write text in ${language}.
Return valid JSON:
{
  "confidence": "moderate" | "high",
  "summary": "string",
  "top_topics": ["string"],
  "best_formats": ["image" | "carousel" | "reel" | "story"],
  "best_posting_windows": ["string"],
  "underperforming_patterns": ["string"],
  "next_week_actions": ["string"]
}`;

  const userPrompt = `Total Analyzed Posts: ${sampleSize}
Performance Data:
${JSON.stringify(rows, null, 2)}`;

  const { data, usageTokens } = await generateStructuredJson<AnalyticsRecommendationResult>(
    systemPrompt,
    userPrompt,
    0.2
  );

  return { recommendations: data, usageTokens };
}
