import { generateStructuredJson } from '@/lib/openai/client';
import { Business, ContentFormat, ResearchSource } from '@/types/database';

export interface SearchResultItem {
  title: string;
  url: string;
  published_date: string | null;
  content: string;
}

export interface ResearchedTopicOutput {
  topic: string;
  relevance_score: number;
  freshness: 'recent' | 'evergreen' | 'seasonal';
  business_relevance: 'high' | 'medium' | 'low';
  sources: ResearchSource[];
  recommended_format: ContentFormat;
}

/**
 * Queries the configured Search API provider (Tavily or Serper) for live market trends.
 */
export async function searchLiveTrends(query: string): Promise<SearchResultItem[]> {
  const provider = (process.env.SEARCH_API_PROVIDER || 'tavily').toLowerCase();
  const apiKey = process.env.SEARCH_API_KEY;

  if (!apiKey) {
    throw new Error('SEARCH_API_KEY is not configured for live research');
  }

  if (provider === 'serper') {
    const res = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q: query, num: 8 }),
    });
    if (!res.ok) {
      throw new Error(`Serper search failed with status ${res.status}`);
    }
    const data = await res.json();
    return (data.organic ?? []).map((item: Record<string, unknown>) => ({
      title: String(item.title || 'Untitled'),
      url: String(item.link || ''),
      published_date: item.date ? String(item.date) : null,
      content: String(item.snippet || ''),
    }));
  }

  // Default: Tavily Search API
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: 'basic',
      max_results: 8,
      include_answer: false,
    }),
  });
  if (!res.ok) {
    throw new Error(`Tavily search failed with status ${res.status}`);
  }
  const data = await res.json();
  return (data.results ?? []).map((item: Record<string, unknown>) => ({
    title: String(item.title || 'Untitled'),
    url: String(item.url || ''),
    published_date: item.published_date ? String(item.published_date) : null,
    content: String(item.content || ''),
  }));
}

/**
 * Agent 2: Research Agent.
 * Synthesizes verified topics from live search results without fabricating URLs.
 */
export async function runTopicResearch(
  business: Pick<Business, 'name' | 'industry' | 'location' | 'target_audience' | 'language' | 'goals'>,
  customFocus?: string
): Promise<{ topics: ResearchedTopicOutput[]; usageTokens: number }> {
  const query = [
    business.industry,
    business.location || 'India',
    customFocus || 'social media trends customer interests',
    new Date().getFullYear(),
  ]
    .filter(Boolean)
    .join(' ');

  const searchResults = await searchLiveTrends(query);
  const validResults = searchResults.filter((r) => r.url && r.url.startsWith('http'));

  const systemPrompt = `You are Agent 2 (Research Agent) for SocialPilot AI.
Using ONLY the provided search results, identify 5 high-impact social media topics for the business.
CRITICAL RULES:
- Never invent or fabricate URLs. Every source URL in your output MUST come verbatim from the provided search results.
- Do not treat unverified search snippets as absolute facts; mark "verified": true only when backed by a reputable source URL from the list.
- Respond in valid JSON with shape:
{
  "topics": [
    {
      "topic": "string",
      "relevance_score": 85,
      "freshness": "recent",
      "business_relevance": "high",
      "sources": [
        { "title": "string", "url": "https://...", "published_at": "YYYY-MM-DD or null", "verified": true, "snippet": "string" }
      ],
      "recommended_format": "image" | "carousel" | "reel" | "story"
    }
  ]
}`;

  const userPrompt = `Business: ${business.name} (${business.industry})
Location: ${business.location || 'India'}
Target Audience: ${business.target_audience || 'General consumers'}
Language: ${business.language}
Goals: ${business.goals || 'Engagement & Sales'}

Search Results:
${JSON.stringify(validResults, null, 2)}`;

  const { data, usageTokens } = await generateStructuredJson<{
    topics: ResearchedTopicOutput[];
  }>(systemPrompt, userPrompt, 0.3);

  const allowedUrls = new Set(validResults.map((r) => r.url));
  const sanitizedTopics = (data.topics ?? []).map((t) => ({
    ...t,
    relevance_score: Math.min(100, Math.max(1, Number(t.relevance_score) || 70)),
    sources: (t.sources ?? []).filter((s) => allowedUrls.has(s.url)),
  }));

  return { topics: sanitizedTopics, usageTokens };
}
