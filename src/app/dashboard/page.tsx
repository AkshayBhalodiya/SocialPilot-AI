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
  Sparkles,
  TrendingUp,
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

  useEffect(() => {
    async function load() {
      try {
        const [postsRes, analyticsRes, bizRes, socialRes, researchRes] = await Promise.all([
          fetch('/api/posts'),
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
  }, []);

  const totalPosts = posts.length;
  const pendingApprovals = posts.filter((p) => p.status === 'pending_approval').length;
  const scheduledPosts = posts.filter((p) => p.status === 'scheduled').length;
  const publishedPosts = posts.filter((p) => p.status === 'published').length;
  const failedPosts = posts.filter((p) => p.status === 'failed').length;
  const hasApproved = posts.some((p) =>
    ['approved', 'scheduled', 'published'].includes(p.status)
  );

  const checklist = [
    {
      label: '1. Configure Business Profile & Brand Voice',
      done: hasBusiness,
      href: '/business',
      cta: 'Setup →',
    },
    {
      label: '2. Connect Instagram Professional & Facebook Page',
      done: hasSocial,
      href: '/social-accounts',
      cta: 'Connect →',
    },
    {
      label: '3. Run Live AI Topic Research',
      done: hasResearch,
      href: '/research',
      cta: 'Research →',
    },
    {
      label: '4. Generate First AI Post or Weekly Strategy',
      done: totalPosts > 0,
      href: '/content-studio',
      cta: 'Create →',
    },
    {
      label: '5. Approve & Schedule Your First Post',
      done: hasApproved,
      href: '/approvals',
      cta: 'Approve →',
    },
  ];
  const completedCount = checklist.filter((c) => c.done).length;

  const kpis = [
    { label: 'Total Posts', value: totalPosts, icon: FileText, color: 'text-slate-700 bg-slate-100' },
    { label: 'Pending Approvals', value: pendingApprovals, icon: Clock, color: 'text-amber-700 bg-amber-100' },
    { label: 'Scheduled Posts', value: scheduledPosts, icon: CalendarClock, color: 'text-indigo-700 bg-indigo-100' },
    { label: 'Published Posts', value: publishedPosts, icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-100' },
    { label: 'Failed Posts', value: failedPosts, icon: AlertTriangle, color: 'text-rose-700 bg-rose-100' },
    { label: 'Weekly Engagement', value: engagement, icon: TrendingUp, color: 'text-violet-700 bg-violet-100' },
  ];

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Overview of your AI content pipeline, approvals, and scheduled posts.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/approvals"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Approval Center ({pendingApprovals})
          </Link>
          <Link
            href="/content-studio"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Sparkles className="h-4 w-4" />
            Create Content
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </p>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {loading ? '—' : kpi.value}
                </p>
              </div>
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${kpi.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent & Upcoming Posts</h2>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500"
            >
              View Calendar <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {posts.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No posts yet. Start by setting up your Business Profile and generating content in the
              Content Studio.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {posts.slice(0, 5).map((post) => (
                <li key={post.id} className="flex items-center justify-between py-3">
                  <div className="min-w-0 pr-4">
                    <p className="truncate text-sm font-medium text-slate-900">{post.topic}</p>
                    <p className="text-xs text-slate-500 capitalize">
                      {post.content_type} • {post.platforms?.join(', ')}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 capitalize">
                    {post.status.replace('_', ' ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Onboarding Progress</h2>
            <span className="text-xs font-semibold text-indigo-600">
              {completedCount}/{checklist.length} Completed
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${(completedCount / checklist.length) * 100}%` }}
            />
          </div>
          <ol className="mt-4 space-y-2.5 text-sm">
            {checklist.map((item) => (
              <li
                key={item.label}
                className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 ${
                  item.done ? 'bg-emerald-50/60 text-emerald-900' : 'bg-slate-50 text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span className={item.done ? 'line-through opacity-80' : ''}>{item.label}</span>
                </span>
                <Link
                  href={item.href}
                  className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline"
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
