import { generateStructuredJson } from '@/lib/openai/client';
import { Business, CarouselSlide } from '@/types/database';

export interface CarouselGenerationResult {
  headline: string;
  caption: string;
  hashtags: string[];
  cta: string;
  slides: CarouselSlide[];
}

export async function generateMultiSlideCarousel(params: {
  business: Business;
  topic: string;
  slideCount?: number;
  language?: string;
}): Promise<{ carousel: CarouselGenerationResult; usageTokens: number }> {
  const count = Math.min(6, Math.max(3, params.slideCount || 5));
  const lang = params.language || params.business.language || 'Gujarati';

  const systemPrompt = `You are a Carousel Storytelling Specialist for SocialPilot AI.
Create a ${count}-slide Instagram/LinkedIn carousel post written in ${lang}.
Slide 1 must be a bold scroll-stopping hook. Slides 2..${count - 1} deliver value/tips/products. Final slide is a strong CTA.
Return valid JSON:
{
  "headline": "overall carousel title",
  "caption": "post caption summarizing the carousel",
  "hashtags": ["#tag1", "#tag2"],
  "cta": "clear call to action",
  "slides": [
    {
      "slide_number": 1,
      "headline": "short slide headline (max 8 words)",
      "body_text": "concise slide body (max 25 words)",
      "visual_prompt": "English AI image prompt for slide background"
    }
  ]
}`;

  const userPrompt = `Business: ${params.business.name} (${params.business.industry})
Audience: ${params.business.target_audience || 'General consumers'}
Brand Tone: ${params.business.brand_tone || 'Modern & trustworthy'}
Topic: ${params.topic}
Slide Count: ${count}`;

  const { data, usageTokens } = await generateStructuredJson<CarouselGenerationResult>(
    systemPrompt,
    userPrompt,
    0.55
  );

  return {
    carousel: {
      ...data,
      slides: Array.isArray(data.slides) ? data.slides.slice(0, count) : [],
      hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
    },
    usageTokens,
  };
}
