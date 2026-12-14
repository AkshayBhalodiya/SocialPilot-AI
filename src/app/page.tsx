import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarHeart,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Swords,
  Utensils,
  Video,
  Wand2,
} from 'lucide-react';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { PublicHeader } from '@/components/marketing/PublicHeader';

const STATS = [
  { value: '7 AI Agents', label: 'Research to Analytics' },
  { value: '4 Platforms', label: 'IG • FB • LinkedIn • YT' },
  { value: '100% Safe', label: 'Owner Approval Gate' },
  { value: '< 2 Mins', label: 'Weekly Plan Setup' },
];

const TARGET_CUSTOMERS = [
  { icon: Store, title: 'Local Shops & Retail', desc: 'Daily offers and product highlights without hiring an agency.', accent: 'from-indigo-500 to-blue-500' },
  { icon: Utensils, title: 'Restaurants & Cafes', desc: 'Showcase daily specials, chef menus, and festive combos effortlessly.', accent: 'from-amber-500 to-orange-500' },
  { icon: Layers, title: 'Fashion & Boutiques', desc: 'Turn new arrivals into crisp carousels and 9:16 vertical Reels.', accent: 'from-fuchsia-500 to-pink-500' },
  { icon: Briefcase, title: 'Small Businesses', desc: 'Stay consistent across social channels in under 5 minutes a week.', accent: 'from-emerald-500 to-teal-500' },
  { icon: Globe, title: 'Digital Agencies', desc: 'Switch between client workspaces, approvals, and calendars cleanly.', accent: 'from-violet-500 to-purple-500' },
  { icon: Wand2, title: 'Content Creators', desc: 'Never run out of trending hooks, captions, and Reels scripts.', accent: 'from-cyan-500 to-sky-500' },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Connect & Audit Profile',
    desc: 'Link Instagram, Facebook, LinkedIn, or YouTube. AI scores your profile (0–100) and suggests fixes.',
  },
  {
    step: '02',
    title: 'AI Research & Strategy',
    desc: 'Live trend research with verified URLs, competitor gap analysis, and a 7-day content calendar.',
  },
  {
    step: '03',
    title: 'Create Images, Carousels & Reels',
    desc: 'Generate captions, multi-slide carousels, AI visuals, and 9:16 Reels with TTS voiceover & logo.',
  },
  {
    step: '04',
    title: 'Approve & Publish Safely',
    desc: 'Every post waits in your Approval Center. Only owner-approved content publishes on schedule.',
  },
];

const PLANS = [
  { id: 'free', name: 'Free', price: '₹0', period: '/forever', desc: 'Try the AI workflow', popular: false, features: ['1 Business Profile', '10 AI Posts / month', 'Approval Center'] },
  { id: 'starter', name: 'Starter', price: '₹299', period: '/month', desc: 'For solo creators & shops', popular: false, features: ['1 Business Profile', '30 AI Posts / month', 'AI Captions & Images'] },
  { id: 'pro', name: 'Pro', price: '₹799', period: '/month', desc: 'Research + Reels + Scheduling', popular: true, features: ['2 Business Profiles', '100 AI Posts / month', 'Live Research & 9:16 Reels'] },
  { id: 'business', name: 'Business', price: '₹1,499', period: '/month', desc: 'Growing brands & teams', popular: false, features: ['5 Business Profiles', '300 AI Posts / month', 'AI Analytics Feedback Loop'] },
  { id: 'agency', name: 'Agency', price: '₹2,999', period: '/month', desc: 'Multi-client management', popular: false, features: ['25 Client Profiles', '1,500 AI Posts / month', 'Client Switcher & Priority'] },
];

const FAQS = [
  {
    q: 'Can AI publish a post without my permission?',
    a: 'Never. Every AI-generated post enters the Approval Center with status "pending_approval". Our backend enforces owner approval verification before any platform API call runs.',
  },
  {
    q: 'Does SocialPilot AI audit my existing Instagram or Facebook profile?',
    a: 'Yes! Once connected, our Profile Audit Agent scores your profile (0–100), highlights bio/content improvements, and recommends tailored post topics.',
  },
  {
    q: 'Which social platforms are supported?',
    a: 'Instagram Professional, Facebook Pages, LinkedIn, and YouTube Shorts — all managed from one unified Approval Center and Content Calendar.',
  },
  {
    q: 'How are my OAuth tokens secured?',
    a: 'All social access tokens are encrypted at rest with AES-256-GCM on the server and are never exposed to the browser.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <PublicHeader />

      {/* AURORA HERO */}
      <section className="relative overflow-hidden bg-[#070913] text-slate-100">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.28),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(217,70,239,0.16),transparent_50%)]" />
        <div className="pointer-events-none absolute inset-0 bg-grid-slate opacity-30" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-200 backdrop-blur">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              AI Social Media Co-Pilot • Built for 2026 Growth
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
              Create, Audit &amp; Schedule{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                Human-Approved
              </span>{' '}
              Social Content
            </h1>

            <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
              7 specialized AI agents handle market research, profile scoring, competitor analysis,
              multi-slide carousels, and 9:16 Reels with voiceover. Nothing goes live until you
              click Approve.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-500/25 transition hover:brightness-110"
              >
                Start Free Trial
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-slate-200 backdrop-blur transition hover:bg-white/10"
              >
                Explore Plans
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Mandatory Human Approval
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-indigo-400" />
                IG • FB • LinkedIn • YouTube
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-amber-400" />
                Setup in 2 Minutes
              </span>
            </div>
          </div>

          {/* Floating Bento Preview */}
          <div className="lg:col-span-6">
            <div className="relative rounded-3xl border border-white/15 bg-white/[0.04] p-4 shadow-2xl shadow-indigo-950/60 backdrop-blur-xl sm:p-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 text-xs font-medium text-slate-300">
                    Approval Center • Live Preview
                  </span>
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  Profile Score: 92/100
                </span>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-[#0B0F1E] p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-[10px] font-bold text-white">
                      SB
                    </span>
                    <span className="font-semibold text-white">Sunrise Bistro &amp; Cafe</span>
                  </div>
                  <span className="rounded-md bg-white/5 px-2 py-0.5 text-[11px]">
                    9:16 Reel • 10:30 AM
                  </span>
                </div>

                <div className="mt-3.5 flex h-36 items-center justify-center rounded-xl border border-indigo-400/20 bg-gradient-to-br from-indigo-600/30 via-violet-600/20 to-fuchsia-600/20">
                  <div className="px-4 text-center">
                    <Sparkles className="mx-auto h-7 w-7 text-indigo-300" />
                    <p className="mt-2 text-xs font-semibold text-white">
                      AI Visual + TTS Voiceover + Brand Logo
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Synced with Live Trend Research &amp; Best-Time Scheduler
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  &ldquo;Freshly brewed coffee and weekend chef specials are waiting for you!
                  Reserve your table today and enjoy 15% off on family combos.&rdquo;
                </p>
                <p className="mt-1.5 text-[11px] font-medium text-indigo-400">
                  #WeekendSpecial #CafeVibes #LocalBusiness
                </p>

                <div className="mt-4 flex gap-2 border-t border-white/10 pt-3">
                  <span className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-300">
                    Edit
                  </span>
                  <span className="flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 py-1.5 text-center text-xs font-bold text-slate-950">
                    ✓ Approve &amp; Schedule
                  </span>
                  <span className="rounded-xl bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300">
                    Reject
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="relative border-t border-white/10 bg-white/[0.02]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-white/10 px-4 py-6 sm:grid-cols-4 sm:px-6">
            {STATS.map((s) => (
              <div key={s.label} className="px-4 text-center">
                <p className="text-xl font-extrabold text-white sm:text-2xl">{s.value}</p>
                <p className="mt-0.5 text-xs text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BENTO FEATURES GRID */}
      <section id="features" className="bg-slate-50/70 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
              Platform Capabilities
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Everything You Need in One AI Studio
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Built as a modern Bento suite of specialized AI agents — from profile auditing to
              multi-platform publishing.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-6">
            {/* Large Bento Card 1 */}
            <div className="card-elevated flex flex-col justify-between p-6 md:col-span-3">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  Mandatory Human Approval Gate
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Every AI post enters your Approval Center first. Edit captions, hashtags, or
                  schedules, or reject with one click — server-side verification blocks any
                  unapproved publish.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                  Owner Verified
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  Idempotent Retries
                </span>
              </div>
            </div>

            {/* Large Bento Card 2 */}
            <div className="card-elevated flex flex-col justify-between p-6 md:col-span-3">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-sm">
                  <Video className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  9:16 AI Reels + Voiceover &amp; Brand Logo
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Render vertical 1080×1920 Reels with FFmpeg subtitles, OpenAI TTS voiceover
                  narration, and your Brand Kit logo watermark automatically.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-700">
                  FFmpeg 9:16
                </span>
                <span className="rounded-full bg-fuchsia-50 px-2.5 py-1 text-fuchsia-700">
                  TTS Narration
                </span>
              </div>
            </div>

            {/* Medium Bento Cards */}
            <div className="card-elevated p-6 md:col-span-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Live Market Research</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Finds trending topics with verified source URLs and relevance scores.
              </p>
            </div>

            <div className="card-elevated p-6 md:col-span-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Swords className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Profile Audit &amp; Competitors
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Scores your social profile (0–100) and uncovers competitor content gaps.
              </p>
            </div>

            <div className="card-elevated p-6 md:col-span-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <CalendarHeart className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Festivals &amp; Multi-Slide Carousels
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Auto-plan seasonal campaigns and generate 4–6 slide carousels in seconds.
              </p>
            </div>

            {/* Bottom wide Bento */}
            <div className="card-elevated flex flex-wrap items-center justify-between gap-4 p-6 md:col-span-6">
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Smart Scheduling + Analytics Feedback Loop
                  </h3>
                  <p className="text-xs text-slate-600">
                    AI picks optimal posting hours and continuously refines strategy from Reach,
                    Saves &amp; Engagement.
                  </p>
                </div>
              </div>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
              >
                Try It Free <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* TARGET CUSTOMERS */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Built For Every Team
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Designed for Small Businesses, Agencies &amp; Creators
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {TARGET_CUSTOMERS.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.title} className="card-elevated p-6">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.accent} text-white shadow-sm`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-slate-900">{c.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{c.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="border-y border-slate-100 bg-slate-50/70 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Workflow</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              From Idea to Published Post in 4 Steps
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="card-elevated p-6">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white shadow-sm">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Pricing</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Simple, Transparent Plans in INR
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Start free, upgrade as your brand grows. Instant activation via Razorpay.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  plan.popular
                    ? 'border-indigo-600 bg-gradient-to-b from-indigo-50/70 to-white shadow-lg ring-1 ring-indigo-600'
                    : 'border-slate-200 bg-white hover:border-indigo-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">{plan.name}</h3>
                    {plan.popular && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        POPULAR
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-2xl font-extrabold text-slate-900">{plan.price}</span>
                    <span className="text-xs text-slate-500">{plan.period}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{plan.desc}</p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-700">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/login"
                  className={`mt-6 block w-full rounded-xl py-2.5 text-center text-xs font-semibold transition ${
                    plan.popular
                      ? 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-500'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  Get Started
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-slate-100 bg-slate-50/70 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {FAQS.map((item) => (
              <div key={item.q} className="card-elevated p-5">
                <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 py-16 text-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-4 text-center sm:px-6 md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              Ready to Automate Your Social Media Safely?
            </h2>
            <p className="mt-1.5 text-sm text-indigo-100">
              Create your free account and generate your first week of approved content today.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-indigo-700 shadow-xl transition hover:bg-indigo-50"
          >
            Start Free Now
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
