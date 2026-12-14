# SocialPilot AI — API Reference

All API responses return JSON with `{ "success": true, ... }` or `{ "success": false, "error": { "code": "...", "message": "..." } }`.

## Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/businesses` | List user's businesses |
| `POST` | `/api/businesses` | Create business + run Agent 1 profile |
| `GET` | `/api/research` | List research topics & verified sources |
| `POST` | `/api/research` | Run Agent 2 live trend research |
| `GET` | `/api/research/:id` | Get single research topic & sources |
| `POST` | `/api/strategy` | Run Agent 3 weekly content strategy |
| `POST` | `/api/ai/caption` | Run Agent 4 caption, hashtags, CTA, image/video script |
| `POST` | `/api/ai/image` | Generate image via OpenAI & store in Supabase Storage |
| `POST` | `/api/ai/video` | Render 9:16 vertical Reel via FFmpeg & store |
| `GET` | `/api/posts` | List posts (filterable by `status`, `business_id`) |
| `POST` | `/api/posts` | Create post manually (`pending_approval`) |
| `PATCH` | `/api/posts/:id` | Edit post (resets approval to `pending_approval`) |
| `DELETE` | `/api/posts/:id` | Delete post |
| `POST` | `/api/posts/:id/approve` | Approve post & optionally schedule |
| `POST` | `/api/posts/:id/reject` | Reject post & cancel pending schedules |
| `GET/POST/PATCH` | `/api/schedules` | List, create, pause/resume schedules |
| `GET` | `/api/calendar` | Fetch calendar events |
| `GET` | `/api/analytics` | Fetch metrics (`?ai=true` runs Agent 6) |
| `GET/POST` | `/api/social/connect` | List connected Meta accounts / initiate OAuth |
| `GET` | `/api/social/callback` | Meta OAuth callback & encrypted token storage |
| `GET/POST` | `/api/billing/checkout` | Get subscription/usage or create Razorpay order |
| `POST` | `/api/billing/webhook` | Verify Razorpay webhook signature & activate plan |
| `GET/POST/PUT` | `/api/inngest` | Inngest background workflow handler |
