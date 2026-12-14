import OpenAI from 'openai';

let cachedClient: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY environment variable is not configured');
  }
  if (!cachedClient) {
    cachedClient = new OpenAI({ apiKey });
  }
  return cachedClient;
}

export async function generateStructuredJson<T>(
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.4
): Promise<{ data: T; usageTokens: number }> {
  const client = getOpenAIClient();
  const model = process.env.OPENAI_TEXT_MODEL || 'gpt-4o-mini';

  const response = await client.chat.completions.create({
    model,
    temperature,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('OpenAI returned an empty response');
  }

  const parsed = JSON.parse(content) as T;
  const usageTokens = response.usage?.total_tokens ?? 0;

  return { data: parsed, usageTokens };
}

export async function generateImageBuffer(
  prompt: string,
  size: '1024x1024' | '1024x1536' | '1536x1024' = '1024x1024'
): Promise<{ buffer: Buffer; mimeType: string }> {
  const client = getOpenAIClient();
  const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';

  const result = await client.images.generate({
    model,
    prompt,
    size,
    n: 1,
  });

  const first = result.data?.[0];
  if (first?.b64_json) {
    return {
      buffer: Buffer.from(first.b64_json, 'base64'),
      mimeType: 'image/png',
    };
  }

  if (first?.url) {
    const res = await fetch(first.url);
    if (!res.ok) {
      throw new Error(`Failed to download generated image: ${res.status}`);
    }
    const arrayBuffer = await res.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      mimeType: res.headers.get('content-type') || 'image/png',
    };
  }

  throw new Error('OpenAI Images API did not return image data');
}
