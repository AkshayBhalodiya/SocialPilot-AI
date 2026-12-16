import OpenAI from 'openai';

let cachedClient: OpenAI | null = null;

export function hasAiProviderConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}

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

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

async function generateStructuredJsonWithGemini<T>(
  systemPrompt: string,
  userPrompt: string,
  temperature: number
): Promise<{ data: T; usageTokens: number }> {
  const apiKey = process.env.GEMINI_API_KEY!;
  const model = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
      },
    }),
  });

  const payload = await res.json();
  if (!res.ok || payload.error) {
    throw new Error(payload.error?.message || `Gemini API failed (${res.status})`);
  }

  const textPart = payload.candidates?.[0]?.content?.parts?.find(
    (p: { text?: string }) => typeof p.text === 'string'
  );
  if (!textPart?.text) {
    throw new Error('Gemini API returned an empty response');
  }

  const parsed = JSON.parse(extractJsonText(textPart.text)) as T;
  const usageTokens = Number(payload.usageMetadata?.totalTokenCount ?? 0);
  return { data: parsed, usageTokens };
}

export async function generateStructuredJson<T>(
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.4
): Promise<{ data: T; usageTokens: number }> {
  if (process.env.GEMINI_API_KEY) {
    return await generateStructuredJsonWithGemini<T>(systemPrompt, userPrompt, temperature);
  }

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

  const parsed = JSON.parse(extractJsonText(content)) as T;
  const usageTokens = response.usage?.total_tokens ?? 0;

  return { data: parsed, usageTokens };
}

async function generateImageBufferWithGemini(
  prompt: string,
  size: '1024x1024' | '1024x1536' | '1536x1024'
): Promise<{ buffer: Buffer; mimeType: string }> {
  const apiKey = process.env.GEMINI_API_KEY!;
  const model = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';

  // Imagen models use :predict; Gemini native image models use :generateContent
  if (model.startsWith('imagen-')) {
    const aspectRatio =
      size === '1024x1536' ? '9:16' : size === '1536x1024' ? '16:9' : '1:1';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:predict?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: { sampleCount: 1, aspectRatio },
        }),
      }
    );
    const data = await res.json();
    const b64 = data.predictions?.[0]?.bytesBase64Encoded;
    if (!res.ok || !b64) {
      throw new Error(data.error?.message || 'Gemini Imagen generation failed');
    }
    return {
      buffer: Buffer.from(b64, 'base64'),
      mimeType: String(data.predictions?.[0]?.mimeType || 'image/png'),
    };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['IMAGE'],
        },
      }),
    }
  );

  const payload = await res.json();
  if (!res.ok || payload.error) {
    throw new Error(payload.error?.message || `Gemini Image API failed (${res.status})`);
  }

  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find(
    (p: { inlineData?: { data?: string; mimeType?: string } }) => p.inlineData?.data
  );

  if (!imagePart?.inlineData?.data) {
    throw new Error('Gemini Image API did not return image data');
  }

  return {
    buffer: Buffer.from(imagePart.inlineData.data, 'base64'),
    mimeType: String(imagePart.inlineData.mimeType || 'image/png'),
  };
}

export async function generateImageBuffer(
  prompt: string,
  size: '1024x1024' | '1024x1536' | '1536x1024' = '1024x1024'
): Promise<{ buffer: Buffer; mimeType: string }> {
  if (process.env.GEMINI_API_KEY) {
    return await generateImageBufferWithGemini(prompt, size);
  }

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
