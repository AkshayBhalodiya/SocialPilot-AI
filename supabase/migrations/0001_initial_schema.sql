-- SocialPilot AI - Initial Database Schema & Row Level Security
-- Run in Supabase SQL Editor or via `supabase db push`

create extension if not exists pgcrypto;

-- 1. USER PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  timezone text default 'Asia/Kolkata',
  created_at timestamptz default now()
);

-- 2. BUSINESSES
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  industry text not null,
  location text,
  target_audience text,
  language text default 'Gujarati',
  goals text,
  website_url text,
  brand_tone text,
  brand_profile jsonb,
  created_at timestamptz default now()
);

-- 3. SOCIAL ACCOUNTS
create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  platform text not null check (platform in ('instagram', 'facebook')),
  account_id text not null,
  account_name text,
  encrypted_access_token text,
  token_expires_at timestamptz,
  status text default 'connected' check (status in ('connected', 'expired', 'revoked', 'disconnected')),
  created_at timestamptz default now(),
  unique (user_id, platform, account_id)
);

-- 4. RESEARCH TOPICS
create table if not exists public.research_topics (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  topic text not null,
  source_url text,
  source_title text,
  source_date timestamptz,
  relevance_score numeric,
  freshness text,
  business_relevance text,
  recommended_format text,
  status text default 'new' check (status in ('new', 'used', 'archived')),
  created_at timestamptz default now()
);

-- 5. RESEARCH SOURCES (Verified sources per topic)
create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.research_topics(id) on delete cascade,
  title text not null,
  url text not null,
  published_at timestamptz,
  verified boolean default false,
  snippet text,
  created_at timestamptz default now()
);

-- 6. CONTENT PLANS
create table if not exists public.content_plans (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  strategy text,
  recommended_frequency jsonb,
  start_date date,
  end_date date,
  status text default 'draft' check (status in ('draft', 'active', 'completed', 'archived')),
  created_at timestamptz default now()
);

-- 7. CONTENT POSTS
create table if not exists public.content_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  plan_id uuid references public.content_plans(id) on delete set null,
  topic text not null,
  headline text,
  caption text,
  hashtags text[],
  cta text,
  image_prompt text,
  video_script jsonb,
  content_type text not null check (content_type in ('image', 'carousel', 'reel', 'story', 'video')),
  platforms text[] default array['instagram', 'facebook'],
  status text default 'draft' check (status in (
    'draft',
    'pending_approval',
    'approved',
    'rejected',
    'scheduled',
    'publishing',
    'published',
    'failed'
  )),
  rejection_reason text,
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  created_at timestamptz default now()
);

-- 8. MEDIA ASSETS
create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  storage_path text not null,
  media_type text not null check (media_type in ('image', 'video', 'audio')),
  mime_type text,
  width integer,
  height integer,
  duration_seconds numeric,
  created_at timestamptz default now()
);

-- 9. POSTING SCHEDULES
create table if not exists public.posting_schedules (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  social_account_id uuid not null references public.social_accounts(id) on delete cascade,
  scheduled_at timestamptz not null,
  timezone text default 'Asia/Kolkata',
  status text default 'pending' check (status in ('pending', 'paused', 'processing', 'completed', 'failed', 'cancelled')),
  created_at timestamptz default now()
);

-- 10. PUBLISHING JOBS
create table if not exists public.publishing_jobs (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.posting_schedules(id) on delete cascade,
  idempotency_key text unique not null,
  attempt_count integer default 0,
  status text default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  last_error text,
  created_at timestamptz default now()
);

-- 11. PUBLISHING LOGS
create table if not exists public.publishing_logs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.publishing_jobs(id) on delete cascade,
  platform text,
  external_post_id text,
  response jsonb,
  status text,
  published_at timestamptz,
  created_at timestamptz default now()
);

-- 12. POST ANALYTICS
create table if not exists public.post_analytics (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  social_account_id uuid references public.social_accounts(id) on delete set null,
  reach integer default 0,
  impressions integer default 0,
  likes integer default 0,
  comments integer default 0,
  shares integer default 0,
  saves integer default 0,
  recorded_at timestamptz default now()
);

-- 13. SUBSCRIPTIONS
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_name text default 'free' check (plan_name in ('free', 'starter', 'pro', 'business', 'agency')),
  status text default 'active' check (status in ('active', 'trialing', 'past_due', 'cancelled', 'expired')),
  provider_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz default now()
);

-- 14. USAGE LOGS
create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  service text not null,
  units numeric default 0,
  cost numeric default 0,
  created_at timestamptz default now()
);

-- INDEXES
create index if not exists business_user_idx on public.businesses(user_id);
create index if not exists posts_user_status_idx on public.content_posts(user_id, status);
create index if not exists schedule_due_idx on public.posting_schedules(scheduled_at) where status = 'pending';
create index if not exists research_business_idx on public.research_topics(business_id, created_at desc);
create index if not exists media_post_idx on public.media_assets(post_id);
create index if not exists analytics_post_idx on public.post_analytics(post_id, recorded_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.social_accounts enable row level security;
alter table public.research_topics enable row level security;
alter table public.research_sources enable row level security;
alter table public.content_plans enable row level security;
alter table public.content_posts enable row level security;
alter table public.media_assets enable row level security;
alter table public.posting_schedules enable row level security;
alter table public.publishing_jobs enable row level security;
alter table public.publishing_logs enable row level security;
alter table public.post_analytics enable row level security;
alter table public.subscriptions enable row level security;
alter table public.usage_logs enable row level security;

-- Profiles
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- Businesses
create policy "Users can manage own businesses" on public.businesses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Social Accounts
create policy "Users can manage own social accounts" on public.social_accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Research Topics (via Business ownership)
create policy "Users can manage research topics for own businesses" on public.research_topics
  for all using (
    exists (
      select 1 from public.businesses b
      where b.id = research_topics.business_id and b.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = research_topics.business_id and b.user_id = auth.uid()
    )
  );

-- Research Sources (via Topic -> Business ownership)
create policy "Users can manage research sources for own topics" on public.research_sources
  for all using (
    exists (
      select 1 from public.research_topics rt
      join public.businesses b on b.id = rt.business_id
      where rt.id = research_sources.topic_id and b.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.research_topics rt
      join public.businesses b on b.id = rt.business_id
      where rt.id = research_sources.topic_id and b.user_id = auth.uid()
    )
  );

-- Content Plans
create policy "Users can manage own content plans" on public.content_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Content Posts
create policy "Users can manage own content posts" on public.content_posts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Media Assets (via Post ownership)
create policy "Users can manage media assets for own posts" on public.media_assets
  for all using (
    exists (
      select 1 from public.content_posts p
      where p.id = media_assets.post_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.content_posts p
      where p.id = media_assets.post_id and p.user_id = auth.uid()
    )
  );

-- Posting Schedules (via Post ownership)
create policy "Users can manage schedules for own posts" on public.posting_schedules
  for all using (
    exists (
      select 1 from public.content_posts p
      where p.id = posting_schedules.post_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.content_posts p
      where p.id = posting_schedules.post_id and p.user_id = auth.uid()
    )
  );

-- Publishing Jobs (via Schedule -> Post ownership; read-only for users, writes via service_role)
create policy "Users can view publishing jobs for own schedules" on public.publishing_jobs
  for select using (
    exists (
      select 1 from public.posting_schedules s
      join public.content_posts p on p.id = s.post_id
      where s.id = publishing_jobs.schedule_id and p.user_id = auth.uid()
    )
  );

-- Publishing Logs (via Job -> Schedule -> Post ownership; read-only for users)
create policy "Users can view publishing logs for own jobs" on public.publishing_logs
  for select using (
    exists (
      select 1 from public.publishing_jobs j
      join public.posting_schedules s on s.id = j.schedule_id
      join public.content_posts p on p.id = s.post_id
      where j.id = publishing_logs.job_id and p.user_id = auth.uid()
    )
  );

-- Post Analytics (via Post ownership)
create policy "Users can view analytics for own posts" on public.post_analytics
  for select using (
    exists (
      select 1 from public.content_posts p
      where p.id = post_analytics.post_id and p.user_id = auth.uid()
    )
  );

-- Subscriptions
create policy "Users can view own subscriptions" on public.subscriptions
  for select using (auth.uid() = user_id);

-- Usage Logs
create policy "Users can view own usage logs" on public.usage_logs
  for select using (auth.uid() = user_id);

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Automatically create profile & free subscription on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  )
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan_name, status)
  values (new.id, 'free', 'active')
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomic job claim for idempotent publishing (prevents duplicate execution)
create or replace function public.claim_publishing_job(
  p_schedule_id uuid,
  p_idempotency_key text
)
returns table (
  job_id uuid,
  claimed boolean,
  current_status text,
  attempt_count integer
)
language plpgsql
security definer set search_path = public
as $$
declare
  v_job public.publishing_jobs%rowtype;
begin
  insert into public.publishing_jobs (schedule_id, idempotency_key, attempt_count, status)
  values (p_schedule_id, p_idempotency_key, 1, 'processing')
  on conflict (idempotency_key) do nothing
  returning * into v_job;

  if v_job.id is not null then
    return query select v_job.id, true, v_job.status, v_job.attempt_count;
    return;
  end if;

  select * into v_job
  from public.publishing_jobs
  where idempotency_key = p_idempotency_key
  for update;

  if v_job.status = 'completed' or v_job.status = 'processing' then
    return query select v_job.id, false, v_job.status, v_job.attempt_count;
    return;
  end if;

  update public.publishing_jobs
  set status = 'processing',
      attempt_count = v_job.attempt_count + 1
  where id = v_job.id
  returning * into v_job;

  return query select v_job.id, true, v_job.status, v_job.attempt_count;
end;
$$;

-- Private storage bucket for media assets
insert into storage.buckets (id, name, public)
values ('socialpilot-media', 'socialpilot-media', false)
on conflict (id) do nothing;

create policy "Users can upload own media" on storage.objects
  for insert with check (
    bucket_id = 'socialpilot-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can read own media" on storage.objects
  for select using (
    bucket_id = 'socialpilot-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete own media" on storage.objects
  for delete using (
    bucket_id = 'socialpilot-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
