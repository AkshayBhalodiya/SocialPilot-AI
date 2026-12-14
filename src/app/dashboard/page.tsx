'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Search,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { ContentPost } from '@/types/database';

export default function DashboardPage() {
  const [posts, setPosts] = useState<ContentPost[]>([]);
  const [engagement, setEngagement] = useState(0);
  const [hasBusiness, setHasBusiness] = useState(false);
  const [hasSocial, setHasSocial] = useState(false);
  const [hasResearch, setHasResearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeBusinessId, setActiveBusinessId] = useState('');

  useEffect(() => {
    const saved =
      typeof window !== 'undefined'
        ? localStorage.getItem('socialpilot_active_business_id') || ''
        : '';
    setActiveBusinessId(saved);
    const handler = (e: Event) => {
      setActiveBusinessId((e as CustomEvent<string>).detail ?? '');
    };
    window.addEventListener('socialpilot:business-changed', handler);
    return () => window.removeEventListener('socialpilot:business-changed', handler);
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const postsUrl = activeBusinessId
          ? `/api/posts?business_id=${encodeURIComponent(activeBusinessId)}`
          : '/api/posts';
        const [postsRes, analyticsRes, bizRes, socialRes, researchRes] = await Promise.all([
          fetch(postsUrl),
          fetch('/api/analytics'),
          fetch('/api/businesses'),
          fetch('/api/social/connect'),
          fetch('/api/research'),
        ]);
        const [postsData, analyticsData, bizData, socialData, researchData] = await Promise.all([
          postsRes.json(),
          analyticsRes.json(),
          bizRes.json(),
          socialRes.json(),
          researchRes.json(),
        ]);
        if (postsData.success) setPosts(postsData.posts || []);
        if (analyticsData.success) {
          setEngagement(analyticsData.summary?.total_engagement || 0);
        }
        if (bizData.success) setHasBusiness((bizData.businesses || []).length > 0);
        if (socialData.success) {
          setHasSocial(
            (socialData.accounts || []).some((a: { status: string }) => a.status === 'connected')
          );
        }
        if (researchData.success) setHasResearch((researchData.topics || []).length > 0);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [activeBusinessId]);

  const totalPosts = posts.length;
  const pendingApprovals = posts.filter((p) => p.status === 'pending_approval').length;
  const scheduledPosts = posts.filter((p) => p.status === 'scheduled').length;
  const publishedPosts = posts.filter((p) => p.status === 'published').length;
  const failedPosts = posts.filter((p) => p.status === 'failed').length;
  const hasApproved = posts.some((p) =>
    ['approved', 'scheduled', 'published'].includes(p.status)
  );

  const checklist = [
    { label: 'Configure Business Profile & Brand Voice', done: hasBusiness, href: '/business', cta: 'Setup' },
    { label: 'Connect Instagram Professional & Facebook Page', done: hasSocial, href: '/social-accounts', cta: 'Connect' },
    { label: 'Run Live AI Topic Research', done: hasResearch, href: '/research', cta: 'Research' },
    { label: 'Generate First AI Post or Weekly Strategy', done: totalPosts > 0, href: '/content-studio', cta: 'Create' },
    { label: 'Approve & Schedule Your First Post', done: hasApproved, href: '/approvals', cta: 'Approve' },
  ];
  const completedCount = checklist.filter((c) => c.done).length;

  const kpis = [
    { label: 'Total Posts', value: totalPosts, icon: FileText, color: 'text-slate-700 bg-slate-100', href: '/approvals' },
    { label: 'Pending Approvals', value: pendingApprovals, icon: Clock, color: 'text-amber-700 bg-amber-100', href: '/approvals' },
    { label: 'Scheduled Posts', value: scheduledPosts, icon: CalendarClock, color: 'text-indigo-700 bg-indigo-100', href: '/calendar' },
    { label: 'Published Posts', value: publishedPosts, icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-100', href: '/approvals' },
    { label: 'Failed Posts', value: failedPosts, icon: AlertTriangle, color: 'text-rose-700 bg-rose-100', href: '/approvals' },
    { label: 'Weekly Engagement', value: engagement, icon: TrendingUp, color: 'text-violet-700 bg-violet-100', href: '/analytics' },
  ];

  return (
    <AppShell>
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#080B14] p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.35),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(217,70,239,0.2),transparent_50%)]" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              AI Marketing Command Center
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Welcome to SocialPilot AI
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Research trending topics, generate branded content, and approve every post before it
              goes live.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/research"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              <Search className="h-4 w-4" />
              Research Topics
            </Link>
            <Link
              href="/content-studio"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110"
            >
              <Wand2 className="h-4 w-4" />
              Open Content Studio
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className="card-elevated group flex items-center justify-between p-5"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {kpi.label}
                </p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
                  {loading ? '—' : kpi.value}
                </p>
              </div>
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl transition group-hover:scale-105 ${kpi.color}`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Content & Checklist Grid */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent &amp; Upcoming Posts</h2>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
            >
              View Calendar <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {posts.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
              <p className="text-sm font-medium text-slate-700">No posts created yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Set up your Business Profile and generate your first post in Content Studio.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {posts.slice(0, 5).map((post) => (
                <li key={post.id} className="flex items-center justify-between py-3.5">
                  <div className="min-w-0 pr-4">
                    <p className="truncate text-sm font-semibold text-slate-900">{post.topic}</p>
                    <p className="mt-0.5 text-xs text-slate-500 capitalize">
                      {post.content_type} • {post.platforms?.join(', ')}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
                      post.status === 'published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : post.status === 'pending_approval'
                          ? 'bg-amber-50 text-amber-700'
                          : post.status === 'failed'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {post.status.replace('_', ' ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Onboarding Progress</h2>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
              {completedCount}/{checklist.length} Done
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-500"
              style={{ width: `${(completedCount / checklist.length) * 100}%` }}
            />
          </div>
          <ol className="mt-4 space-y-2.5 text-sm">
            {checklist.map((item, idx) => (
              <li
                key={item.label}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition ${
                  item.done
                    ? 'border-emerald-200/70 bg-emerald-50/50 text-emerald-900'
                    : 'border-slate-200/60 bg-slate-50/70 text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2.5 text-xs font-medium sm:text-sm">
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span className={item.done ? 'line-through opacity-75' : ''}>
                    {idx + 1}. {item.label}
                  </span>
                </span>
                <Link
                  href={item.href}
                  className="shrink-0 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-indigo-600 shadow-2xs ring-1 ring-slate-200 hover:bg-indigo-50"
                >
                  {item.done ? 'View' : item.cta}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </AppShell>
  );
}
