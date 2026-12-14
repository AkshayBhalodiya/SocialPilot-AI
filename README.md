# SocialPilot AI

Multi-tenant AI-powered Social Media Marketing SaaS built with **Next.js (App Router) + TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL, Auth, Storage)**, **OpenAI**, **Inngest**, **Meta Graph API (Instagram & Facebook)**, **FFmpeg**, and **Razorpay**.

## Key Architecture & Business Rules

1. **Mandatory Human-in-the-Loop Approval**: Every AI-generated post enters `pending_approval`. Publishing is strictly blocked server-side unless `status` is `approved`/`scheduled` and `approved_by === user_id`.
2. **Multi-Tenant Security (RLS)**: All user-owned tables enforce PostgreSQL Row Level Security (`auth.uid() = user_id` or parent business ownership).
3. **Encrypted OAuth Tokens**: Meta access tokens are encrypted at rest with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`) and never exposed to the frontend.
4. **Idempotent Scheduling**: Inngest background jobs claim publishing tasks atomically via `claim_publishing_job` with a unique `idempotency_key` and log every attempt in `publishing_logs`.

## Quick Start

1. Copy `.env.example` to `.env.local` and fill in your credentials.
2. Run `supabase/migrations/0001_initial_schema.sql` in your Supabase SQL Editor.
3. Install dependencies and start development:

```bash
npm install
npm run dev
```

4. Run automated tests and production build verification:

```bash
npm test
npm run build
```

## Documentation

- [Setup & Deployment Guide](docs/SETUP.md)
- [API Contract Reference](docs/API.md)
