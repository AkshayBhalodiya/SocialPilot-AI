import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Utensils,
  Video,
  Wand2,
} from 'lucide-react';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { PublicHeader } from '@/components/marketing/PublicHeader';

const TARGET_CUSTOMERS = [
  { icon: Store, title: 'Local Shops & Retail', desc: 'Daily offers and product highlights without hiring an agency.' },
  { icon: Utensils, title: 'Restaurants & Cafes', desc: 'Showcase daily specials, thalis, and festive combos effortlessly.' },
  { icon: Layers, title: 'Fashion & Boutiques', desc: 'Turn new arrivals into crisp carousels and 9:16 vertical Reels.' },
  { icon: Briefcase, title: 'Small Businesses', desc: 'Stay consistent on Instagram & Facebook in under 5 minutes a week.' },
  { icon: Globe, title: 'Digital Agencies', desc: 'Manage multiple client brands, approvals, and schedules cleanly.' },
  { icon: Wand2, title: 'Content Creators', desc: 'Never run out of trending hooks, captions, and Reels scripts.' },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Setup Business & Connect Meta',
    desc: 'Add your industry, location, language (Gujarati, Hindi, English), and connect Instagram & Facebook via OAuth.',
  },
  {
    step: '02',
    title: 'AI Researches & Plans Your Week',
    desc: 'Agent 2 finds trending topics with verified source URLs and Agent 3 builds a 7-day strategy.',
  },
  {
    step: '03',
    title: 'AI Creates Captions, Images & Reels',
    desc: 'Generate brand-aligned captions, hashtags, custom images, and 9:16 FFmpeg Reels in one click.',
  },
  {
    step: '04',
    title: 'You Approve — We Publish Safely',
    desc: 'Edit, approve, or reject every post in the Approval Center. Approved posts publish on schedule.',
  },
];

const FEATURES = [
  {
    icon: Search,
    title: 'Live AI Market Research',
    description:
      'Discovers trending topics for your industry & city with verified source URLs and relevance scores.',
  },
  {
    icon: Sparkles,
    title: 'Multi-Language AI Captions',
    description:
      'Generates natural Gujarati, Hindi, or English captions, hashtags, and CTAs tailored to your brand tone.',
  },
  {
    icon: Video,
    title: 'AI Images & 9:16 Vertical Reels',
    description:
      'Creates custom visuals with OpenAI Images and renders vertical Reels with subtitles via FFmpeg.',
  },
  {
    icon: ShieldCheck,
    title: 'Mandatory Human Approval',
    description:
      'Zero auto-publishing without your explicit click. Server-side checks block unapproved posts.',
  },
  {
    icon: CalendarCheck,
    title: 'Smart Scheduling & Idempotency',
    description:
      'Inngest background workflows publish at optimal times to Instagram & Facebook without duplicates.',
  },
  {
    icon: BarChart3,
    title: 'Analytics Feedback Loop',
    description:
      'Tracks reach, impressions, and engagement to refine next week’s content strategy automatically.',
  },
];

const PLANS = [
  { id: 'free', name: 'Free', price: '₹0', period: '/forever', desc: 'Try the AI workflow', popular: false, features: ['1 Business Profile', '10 AI Posts / month', 'Approval Center'] },
  { id: 'starter', name: 'Starter', price: '₹299', period: '/month', desc: 'For solo creators & shops', popular: false, features: ['1 Business Profile', '30 AI Posts / month', 'AI Captions & Images'] },
  { id: 'pro', name: 'Pro', price: '₹799', period: '/month', desc: 'Research + Reels + Scheduling', popular: true, features: ['2 Business Profiles', '100 AI Posts / month', 'Live Research & 9:16 Reels'] },
  { id: 'business', name: 'Business', price: '₹1,499', period: '/month', desc: 'Growing brands & teams', popular: false, features: ['5 Business Profiles', '300 AI Posts / month', 'AI Analytics Feedback Loop'] },
  { id: 'agency', name: 'Agency', price: '₹2,999', period: '/month', desc: 'Multi-client management', popular: false, features: ['25 Client Profiles', '1,500 AI Posts / month', 'Priority Publishing Queue'] },
];

const FAQS = [
  {
    q: 'Can AI publish a post to my Instagram or Facebook without my permission?',
    a: 'Never. Every AI-generated post enters the Approval Center with status "pending_approval". Our publishing service enforces server-side owner approval verification before any Meta API call runs.',
  },
  {
    q: 'Does SocialPilot AI support Gujarati and Hindi content?',
    a: 'Yes! You can set your Business Profile language to Gujarati, Hindi, or English, and our Creative Agent generates culturally relevant captions, hooks, and CTAs in your chosen language.',
  },
  {
    q: 'What kind of Instagram account is required for direct publishing?',
    a: 'Meta Graph API supports direct publishing only for Instagram Professional (Business or Creator) accounts linked to a Facebook Page.',
  },
  {
    q: 'How are my Meta OAuth tokens stored?',
    a: 'All social access tokens are encrypted at rest using AES-256-GCM on the server and are never exposed to the browser.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <PublicHeader />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-slate-950 text-slate-100">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.18),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(139,92,246,0.14),transparent_50%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI Marketing Assistant for Small Businesses & Creators
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.12]">
              Social Media on Autopilot —{' '}
              <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
                Always Human-Approved
              </span>
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
              SocialPilot AI researches trending topics, plans your weekly calendar, writes
              Gujarati/Hindi/English captions, and generates images &amp; 9:16 Reels. Nothing ever
              goes live on Instagram or Facebook until you click Approve.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500"
              >
                Start Free Trial
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                View Pricing
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Mandatory Human Approval
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-indigo-400" />
                Instagram &amp; Facebook Official API
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-amber-400" />
                Setup in 2 Minutes
              </span>
            </div>
          </div>

          {/* Interactive-style Product Preview Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-2xl shadow-indigo-950/50">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span className="ml-2 text-xs font-medium text-slate-400">
                  Approval Center • Pending Review
                </span>
              </div>
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                Pending Approval
              </span>
            </div>

            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-white">Sunrise Bistro &amp; Cafe</span>
                <span>Reel / Image • 10:30 AM IST</span>
              </div>
              <div className="mt-3 flex h-36 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600/30 via-violet-600/20 to-amber-500/20 border border-indigo-500/20">
                <div className="text-center px-4">
                  <Sparkles className="mx-auto h-7 w-7 text-indigo-300" />
                  <p className="mt-2 text-xs font-semibold text-white">
                    AI-Generated Festive Visual (1080×1080)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Synced with Live Trend Research (Score: 92/100)
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-300">
                &ldquo;Freshly brewed coffee and weekend chef specials are waiting for you! Reserve
                your table today and enjoy 15% off on family combos.&rdquo;
              </p>
              <p className="mt-1.5 text-[11px] text-indigo-400">
                #WeekendSpecial #CafeVibes #LocalBusiness
              </p>

              <div className="mt-4 flex gap-2 border-t border-slate-800 pt-3">
                <span className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300">
                  Edit
                </span>
                <span className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-center text-xs font-semibold text-white">
                  ✓ Approve &amp; Schedule
                </span>
                <span className="rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300">
                  Reject
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TARGET CUSTOMERS */}
      <section className="border-b border-slate-100 bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Built For Growth
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              Designed for Small Businesses, Agencies &amp; Creators
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {TARGET_CUSTOMERS.map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.title}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-indigo-200 hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-bold text-slate-900">{c.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{c.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              From Idea to Published Post in 4 Simple Steps
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl border border-slate-200 bg-white p-6"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="border-y border-slate-100 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Platform Capabilities
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              6 Specialized AI Agents Working Together
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Pricing</p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              Simple, Transparent Plans in INR
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Start free, upgrade as your brand grows. Powered by Razorpay.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 ${
                  plan.popular
                    ? 'border-indigo-600 bg-indigo-50/40 shadow-md ring-1 ring-indigo-600'
                    : 'border-slate-200 bg-white'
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
                  className={`mt-6 block w-full rounded-lg py-2 text-center text-xs font-semibold transition ${
                    plan.popular
                      ? 'bg-indigo-600 text-white hover:bg-indigo-500'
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
      <section id="faq" className="border-t border-slate-100 bg-slate-50 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="bg-indigo-600 py-14 text-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-4 text-center sm:px-6 md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">
              Ready to Automate Your Social Media Safely?
            </h2>
            <p className="mt-1.5 text-sm text-indigo-100">
              Create your free account and generate your first week of approved content today.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-indigo-600 shadow-lg hover:bg-indigo-50"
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
