'use client';

import { useEffect, useState } from 'react';
import { BarChart3, Eye, Heart, Loader2, Send, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { AnalyticsRecommendationResult } from '@/services/ai/analytics-agent';

interface AnalyticsSummary {
  published_count: number;
  total_reach: number;
  total_impressions: number;
  total_engagement: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [recommendations, setRecommendations] = useState<AnalyticsRecommendationResult | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setSummary(d.summary);
      });
  }, []);

  async function handleAnalyze() {
    setLoadingAi(true);
    try {
      const res = await fetch('/api/analytics?ai=true');
      const data = await res.json();
      if (data.success) {
        setSummary(data.summary);
        setRecommendations(data.recommendations);
      }
    } finally {
      setLoadingAi(false);
    }
  }

  const cards = [
    { label: 'Published Posts', value: summary?.published_count ?? 0, icon: Send, color: 'bg-indigo-50 text-indigo-600' },
    { label: 'Total Reach', value: summary?.total_reach ?? 0, icon: Eye, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'Total Impressions', value: summary?.total_impressions ?? 0, icon: BarChart3, color: 'bg-amber-50 text-amber-600' },
    { label: 'Total Engagement', value: summary?.total_engagement ?? 0, icon: Heart, color: 'bg-rose-50 text-rose-600' },
  ];

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Analytics &amp; AI Feedback Loop
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track Reach, Impressions, and Engagement to optimize future content strategy.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={loadingAi}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
        >
          {loadingAi ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Run AI Performance Review
        </button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {card.label}
                </p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
                  {card.value}
                </p>
              </div>
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <BarChart3 className="h-5 w-5 text-indigo-600" />
            AI Strategy Recommendations (Agent 6)
          </h2>
          {recommendations && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                recommendations.confidence === 'low_confidence'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {recommendations.confidence.replace('_', ' ')}
            </span>
          )}
        </div>

        {!recommendations ? (
          <p className="mt-5 text-sm text-slate-500">
            Click &ldquo;Run AI Performance Review&rdquo; to evaluate your published post metrics
            and get next week&rsquo;s recommendations.
          </p>
        ) : (
          <div className="mt-5 space-y-5 text-sm text-slate-700">
            <p className="leading-relaxed">{recommendations.summary}</p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Best Formats
                </p>
                <p className="mt-1.5 font-semibold capitalize text-slate-900">
                  {recommendations.best_formats.join(', ')}
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Best Posting Windows
                </p>
                <p className="mt-1.5 font-semibold text-slate-900">
                  {recommendations.best_posting_windows.join(', ')}
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Next Week Actions
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate-700">
                {recommendations.next_week_actions.map((act, i) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
