# SocialPilot AI

Multi-tenant AI-powered Social Media Marketing SaaS built with **Next.js (App Router) + TypeScript**, **Tailwind CSS**, **MongoDB + GridFS**, **JWT Auth**, **OpenAI**, **Inngest**, **Meta Graph API (Instagram & Facebook)**, **FFmpeg**, and **Razorpay**.

## Key Architecture & Business Rules

1. **Mandatory Human-in-the-Loop Approval**: Every AI-generated post enters `pending_approval`. Publishing is strictly blocked server-side unless `status` is `approved`/`scheduled` and `approved_by === user_id`.
2. **Multi-Tenant Security**: All database queries enforce `user_id` ownership from verified HTTP-only JWT session cookies.
3. **Encrypted OAuth Tokens**: Meta access tokens are encrypted at rest with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`) and never exposed to the frontend.
4. **Idempotent Scheduling**: Inngest background jobs claim publishing tasks atomically in MongoDB (`claimPublishingJob`) with a unique `idempotency_key` and log every attempt in `publishing_logs`.

## Quick Start

1. Copy `.env.example` to `.env.local` and add your `MONGODB_URI` and API credentials.
2. Install dependencies and start development:

```bash
npm install
npm run dev
```

3. Run automated tests and production build verification:

```bash
npm test
npm run build
```

## Documentation

- [Setup & Deployment Guide](docs/SETUP.md)
- [API Contract Reference](docs/API.md)
