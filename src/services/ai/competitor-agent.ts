import { generateStructuredJson } from '@/lib/openai/client';
import { searchLiveTrends } from '@/services/research/research-agent';
import { Business, ContentFormat } from '@/types/database';

export interface CompetitorAnalysisResult {
  competitors_analyzed: string[];
  summary: string;
  content_gaps: string[];
  winning_angles: {
    topic: string;
    format: ContentFormat;
    why_it_beats_competitors: string;
  }[];
  recommended_frequency: string;
}

export async function analyzeCompetitors(params: {
  business: Business;
  competitors: string[];
}): Promise<{ analysis: CompetitorAnalysisResult; usageTokens: number }> {
  const query = `${params.business.industry} ${params.competitors.join(' ')} social media marketing strategy`;
  let searchSnippets: { title: string; url: string; content: string }[] = [];

  if (process.env.SEARCH_API_KEY) {
    try {
      const results = await searchLiveTrends(query);
      searchSnippets = results.map((r) => ({ title: r.title, url: r.url, content: r.content }));
    } catch {
      // Fallback to LLM industry analysis if live search is unavailable
    }
  }

  const systemPrompt = `You are a Competitive Social Media Strategist for SocialPilot AI.
Analyze the listed competitors in ${params.business.industry} (${params.business.location || 'India'}) and identify content gaps and winning post ideas in ${params.business.language || 'Gujarati'}.
Return valid JSON:
{
  "competitors_analyzed": ["name1", "name2"],
  "summary": "2-3 sentence competitive landscape summary",
  "content_gaps": ["gap 1", "gap 2", "gap 3"],
  "winning_angles": [
    {
      "topic": "specific post idea",
      "format": "image" | "carousel" | "reel" | "story",
      "why_it_beats_competitors": "brief rationale"
    }
  ],
  "recommended_frequency": "e.g. 4 Reels + 3 Carousels per week"
}`;

  const userPrompt = `Our Business: ${params.business.name} (${params.business.industry})
Location: ${params.business.location || 'India'}
Competitors: ${params.competitors.join(', ')}
Live Search Context:
${JSON.stringify(searchSnippets.slice(0, 6), null, 2)}`;

  const { data, usageTokens } = await generateStructuredJson<CompetitorAnalysisResult>(
    systemPrompt,
    userPrompt,
    0.4
  );

  return { analysis: data, usageTokens };
}
