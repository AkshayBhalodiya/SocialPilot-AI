import { generateStructuredJson } from '@/lib/openai/client';
import { Business, ContentFormat } from '@/types/database';

export interface UpcomingFestival {
  name: string;
  date: string;
  days_away: number;
  category: 'Cultural' | 'National' | 'Seasonal' | 'Retail';
  recommended_format: ContentFormat;
  campaign_angle: string;
}

const ANNUAL_FESTIVALS: {
  name: string;
  month: number; // 1-12
  day: number;
  category: UpcomingFestival['category'];
  recommended_format: ContentFormat;
  campaign_angle: string;
}[] = [
  { name: 'New Year Celebration', month: 1, day: 1, category: 'Seasonal', recommended_format: 'reel', campaign_angle: 'New Year wishes + fresh start offer' },
  { name: 'Uttarayan (Makar Sankranti)', month: 1, day: 14, category: 'Cultural', recommended_format: 'reel', campaign_angle: 'Kite festival special combos & family celebration' },
  { name: 'Republic Day', month: 1, day: 26, category: 'National', recommended_format: 'image', campaign_angle: 'Patriotic tribute + special community offer' },
  { name: 'Maha Shivratri', month: 2, day: 26, category: 'Cultural', recommended_format: 'image', campaign_angle: 'Devotional wishes & serene brand greeting' },
  { name: 'Holi & Dhuleti', month: 3, day: 14, category: 'Cultural', recommended_format: 'reel', campaign_angle: 'Colorful festive collection & celebration deals' },
  { name: 'Gudi Padwa / Cheti Chand', month: 3, day: 30, category: 'Cultural', recommended_format: 'image', campaign_angle: 'New beginnings & auspicious festive launch' },
  { name: 'Independence Day', month: 8, day: 15, category: 'National', recommended_format: 'carousel', campaign_angle: 'Freedom Day pride & special customer appreciation' },
  { name: 'Raksha Bandhan', month: 8, day: 19, category: 'Cultural', recommended_format: 'carousel', campaign_angle: 'Gift hampers & sibling celebration bundles' },
  { name: 'Janmashtami', month: 8, day: 26, category: 'Cultural', recommended_format: 'image', campaign_angle: 'Festive greetings & traditional specials' },
  { name: 'Ganesh Chaturthi', month: 9, day: 7, category: 'Cultural', recommended_format: 'reel', campaign_angle: 'Ganpati Bappa welcoming post & festive menu/collection' },
  { name: 'Navratri Garba Nights', month: 10, day: 3, category: 'Cultural', recommended_format: 'reel', campaign_angle: '9-day Garba fashion, food & festive offers' },
  { name: 'Dussehra (Vijayadashami)', month: 10, day: 12, category: 'Cultural', recommended_format: 'image', campaign_angle: 'Victory of good + auspicious festive deal' },
  { name: 'Diwali & Gujarati New Year', month: 10, day: 31, category: 'Cultural', recommended_format: 'carousel', campaign_angle: 'Biggest festive gifting, lighting & Bestu Varas wishes' },
  { name: 'Christmas & Year-End Sale', month: 12, day: 25, category: 'Seasonal', recommended_format: 'reel', campaign_angle: 'Holiday cheer & year-end clearance offers' },
];

export function getUpcomingFestivals(limit = 6): UpcomingFestival[] {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const upcoming = ANNUAL_FESTIVALS.map((f) => {
    let target = new Date(now.getFullYear(), f.month - 1, f.day);
    if (target < todayStart) {
      target = new Date(now.getFullYear() + 1, f.month - 1, f.day);
    }
    const diffDays = Math.round((target.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));
    return {
      name: f.name,
      date: target.toISOString().slice(0, 10),
      days_away: diffDays,
      category: f.category,
      recommended_format: f.recommended_format,
      campaign_angle: f.campaign_angle,
    };
  });

  return upcoming.sort((a, b) => a.days_away - b.days_away).slice(0, limit);
}

export async function generateFestivalCampaignPost(params: {
  business: Business;
  festivalName: string;
  festivalDate: string;
}): Promise<{
  headline: string;
  caption: string;
  hashtags: string[];
  cta: string;
  image_prompt: string;
  usageTokens: number;
}> {
  const systemPrompt = `You are a Festival Marketing Specialist for SocialPilot AI.
Create a warm, culturally authentic festive social media post in ${params.business.language || 'Gujarati'}.
Return valid JSON:
{
  "headline": "festive hook headline",
  "caption": "engaging festive greeting + subtle business offer",
  "hashtags": ["#FestivalTag", "#BrandTag"],
  "cta": "clear festive call to action",
  "image_prompt": "detailed English prompt for a vibrant festive visual without embedded text"
}`;

  const userPrompt = `Business: ${params.business.name} (${params.business.industry})
Location: ${params.business.location || 'India'}
Brand Tone: ${params.business.brand_tone || 'Warm and celebratory'}
Festival: ${params.festivalName} (Date: ${params.festivalDate})
Goals: ${params.business.goals || 'Festive brand engagement and sales'}`;

  const { data, usageTokens } = await generateStructuredJson<{
    headline: string;
    caption: string;
    hashtags: string[];
    cta: string;
    image_prompt: string;
  }>(systemPrompt, userPrompt, 0.6);

  return { ...data, usageTokens };
}
