# SocialPilot AI — Setup & Deployment Guide

## 1. MongoDB Setup
1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/atlas) (or run MongoDB locally).
2. Copy your connection string into `.env.local` as `MONGODB_URI`.
3. Indexes and collections (`users`, `profiles`, `businesses`, `social_accounts`, `research_topics`, `content_plans`, `content_posts`, `media_assets`, `posting_schedules`, `publishing_jobs`, `publishing_logs`, `post_analytics`, `subscriptions`, `usage_logs`, and GridFS `socialpilot_media`) are created automatically on first connection.

## 2. Meta Developer App Setup
1. Create a Meta App at [developers.facebook.com](https://developers.facebook.com/).
2. Add **Facebook Login for Business** and **Instagram Graph API** products.
3. Configure Valid OAuth Redirect URI: `https://your-domain.com/api/social/callback`.
4. Request permissions: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`.
5. Note: Instagram direct publishing requires an Instagram Professional (Business/Creator) account linked to a Facebook Page.

## 3. Inngest & FFmpeg
- Register your `/api/inngest` endpoint in Inngest Cloud (or run `npx inngest-cli@latest dev` locally).
- Ensure `ffmpeg` is installed on the host/container for 9:16 Reel rendering (`FFMPEG_PATH`).

## 4. Razorpay Billing
- Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
- Point your Razorpay webhook to `https://your-domain.com/api/billing/webhook` for `payment.captured` and `order.paid`.

## 5. Vercel Deployment
- Push to GitHub and import into Vercel.
- Add all environment variables from `.env.example` in Vercel Project Settings (never commit secrets).
