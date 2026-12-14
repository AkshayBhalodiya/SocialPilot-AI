export type PostStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'failed';

export type ContentFormat = 'image' | 'carousel' | 'reel' | 'story' | 'video';

export type SocialPlatform = 'instagram' | 'facebook' | 'linkedin' | 'youtube';

export type SubscriptionPlan = 'free' | 'starter' | 'pro' | 'business' | 'agency';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  timezone: string;
  created_at: string;
}

export interface BrandProfile {
  target_audience_profile: string;
  brand_voice: string;
  business_categories: string[];
  content_pillars: string[];
}

export interface HashtagSet {
  name: string;
  tags: string[];
}

export interface BrandKit {
  primary_color?: string;
  secondary_color?: string;
  logo_url?: string;
  hashtag_sets?: HashtagSet[];
}

export interface Business {
  id: string;
  user_id: string;
  name: string;
  industry: string;
  location: string | null;
  target_audience: string | null;
  language: string;
  goals: string | null;
  website_url: string | null;
  brand_tone: string | null;
  brand_profile: BrandProfile | null;
  brand_kit?: BrandKit | null;
  created_at: string;
}

export interface ProfileImprovement {
  area: string;
  priority: 'high' | 'medium' | 'low';
  recommendation: string;
}

export interface ProfileTopicSuggestion {
  topic: string;
  format: ContentFormat;
  hook: string;
  reason: string;
}

export interface ProfileAudit {
  profile_score: number;
  score_label: 'Needs Work' | 'Good' | 'Strong' | 'Excellent';
  strengths: string[];
  improvements_needed: ProfileImprovement[];
  suggested_bio: string;
  suggested_topics: ProfileTopicSuggestion[];
  metrics_snapshot?: {
    followers_count?: number;
    media_count?: number;
    biography?: string;
    category?: string;
  };
}

export interface SocialAccount {
  id: string;
  user_id: string;
  business_id: string | null;
  platform: SocialPlatform;
  account_id: string;
  account_name: string | null;
  encrypted_access_token?: string | null;
  token_expires_at: string | null;
  status: 'connected' | 'expired' | 'revoked' | 'disconnected';
  profile_audit?: ProfileAudit | null;
  last_audited_at?: string | null;
  created_at: string;
}

export interface ResearchSource {
  id?: string;
  topic_id?: string;
  title: string;
  url: string;
  published_at: string | null;
  verified?: boolean;
  snippet?: string | null;
}

export interface ResearchTopic {
  id: string;
  business_id: string;
  topic: string;
  source_url: string | null;
  source_title: string | null;
  source_date: string | null;
  relevance_score: number | null;
  freshness: string | null;
  business_relevance: string | null;
  recommended_format: ContentFormat | null;
  status: 'new' | 'used' | 'archived';
  created_at: string;
  sources?: ResearchSource[];
}

export interface RecommendedFrequency {
  posts_per_week: number;
  stories_per_week: number;
  confidence: 'initial_estimate' | 'low_confidence' | 'moderate' | 'high';
  suggested_days?: string[];
  suggested_times?: string[];
}

export interface ContentPlan {
  id: string;
  business_id: string;
  user_id: string;
  strategy: string | null;
  recommended_frequency: RecommendedFrequency | null;
  start_date: string | null;
  end_date: string | null;
  status: 'draft' | 'active' | 'completed' | 'archived';
  created_at: string;
}

export interface VideoScene {
  scene_number: number;
  duration_seconds: number;
  visual_prompt: string;
  subtitle_text: string;
  transition: string;
}

export interface VideoScript {
  title: string;
  hook: string;
  audio_suggestion: string;
  scenes: VideoScene[];
}

export interface MediaAsset {
  id: string;
  post_id: string;
  storage_path: string;
  media_type: 'image' | 'video' | 'audio';
  mime_type: string | null;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  created_at: string;
  signed_url?: string;
}

export interface CarouselSlide {
  slide_number: number;
  headline: string;
  body_text: string;
  visual_prompt: string;
  signed_url?: string;
}

export interface ContentPost {
  id: string;
  user_id: string;
  business_id: string | null;
  plan_id: string | null;
  topic: string;
  headline: string | null;
  caption: string | null;
  hashtags: string[] | null;
  cta: string | null;
  image_prompt: string | null;
  video_script: VideoScript | null;
  carousel_slides?: CarouselSlide[] | null;
  content_type: ContentFormat;
  platforms: SocialPlatform[];
  status: PostStatus;
  rejection_reason: string | null;
  approved_at: string | null;
  approved_by: string | null;
  created_at: string;
  media_assets?: MediaAsset[];
}

export interface PostingSchedule {
  id: string;
  post_id: string;
  social_account_id: string;
  scheduled_at: string;
  timezone: string;
  status: 'pending' | 'paused' | 'processing' | 'completed' | 'failed' | 'cancelled';
  created_at: string;
}

export interface PublishingJob {
  id: string;
  schedule_id: string;
  idempotency_key: string;
  attempt_count: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  last_error: string | null;
  created_at: string;
}

export interface PublishingLog {
  id: string;
  job_id: string;
  platform: SocialPlatform | null;
  external_post_id: string | null;
  response: Record<string, unknown> | null;
  status: string | null;
  published_at: string | null;
  created_at: string;
}

export interface PostAnalytics {
  id: string;
  post_id: string;
  social_account_id: string | null;
  reach: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  recorded_at: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan_name: SubscriptionPlan;
  status: 'active' | 'trialing' | 'past_due' | 'cancelled' | 'expired';
  provider_subscription_id: string | null;
  current_period_end: string | null;
  created_at: string;
}

export interface AutopilotConfig {
  id: string;
  user_id: string;
  enabled: boolean;
  posts_per_day: number;
  preferred_times: string[];
  timezone: string;
  platforms: SocialPlatform[];
  formats: ContentFormat[];
  generate_image: boolean;
  auto_publish_without_manual_approval: boolean;
  last_run_at: string | null;
  total_autopilot_posts: number;
  updated_at: string;
}
