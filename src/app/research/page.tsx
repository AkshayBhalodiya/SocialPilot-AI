'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Loader2, Search } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { Business, ResearchTopic } from '@/types/database';

export default function ResearchPage() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loadedBiz, setLoadedBiz] = useState(false);
  const [selectedBizId, setSelectedBizId] = useState('');
  const [focus, setFocus] = useState('');
  const [topics, setTopics] = useState<ResearchTopic[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      const res = await fetch('/api/businesses');
      const data = await res.json();
      if (data.success && data.businesses?.length > 0) {
        setBusinesses(data.businesses);
        setSelectedBizId(data.businesses[0].id);
      }
      setLoadedBiz(true);
    }
    init();
  }, []);

  useEffect(() => {
    if (!selectedBizId) return;
    fetch(`/api/research?business_id=${selectedBizId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setTopics(d.topics || []);
      });
  }, [selectedBizId]);

  async function handleRunResearch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBizId) return;
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ business_id: selectedBizId, focus }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Research failed');
      setTopics((prev) => [...(data.topics || []), ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research failed');
    } finally {
      setRunning(false);
    }
  }

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Market Research</h1>
        <p className="text-sm text-slate-500">
          Agent 2 searches live trends and attaches verified source URLs and publication dates.
        </p>
      </div>

      {loadedBiz && businesses.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">No Business Profile Found</p>
          <p className="mt-1 text-xs text-slate-500">
            Create your Business Profile first so Agent 2 knows your industry, location, and audience.
          </p>
          <Link
            href="/business"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Create Business Profile <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleRunResearch}
          className="mt-6 flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-5"
        >
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs font-medium text-slate-700">Business</label>
          <select
            value={selectedBizId}
            onChange={(e) => setSelectedBizId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.industry})
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[240px] flex-[2]">
          <label className="block text-xs font-medium text-slate-700">
            Optional Focus / Festival / Campaign
          </label>
          <input
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            placeholder="e.g. Summer collection, Diwali offers, healthy snacks"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={running || !selectedBizId}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {running ? 'Researching...' : 'Run Live Research'}
        </button>
      </form>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {topics.map((topic) => (
          <div key={topic.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-semibold text-slate-900">{topic.topic}</h3>
              <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                Score: {topic.relevance_score ?? 0}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
              <span className="rounded bg-slate-100 px-2 py-0.5 capitalize">
                Format: {topic.recommended_format || 'image'}
              </span>
              {topic.freshness && (
                <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 capitalize">
                  {topic.freshness}
                </span>
              )}
              <Link
                href={`/content-studio?businessId=${encodeURIComponent(selectedBizId)}&topic=${encodeURIComponent(topic.topic)}&format=${encodeURIComponent(topic.recommended_format || 'image')}`}
                className="ml-auto inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-0.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Create Post <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {(topic.sources && topic.sources.length > 0) || topic.source_url ? (
              <div className="mt-3 space-y-1 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Verified Sources
                </p>
                {(topic.sources && topic.sources.length > 0
                  ? topic.sources
                  : [{ title: topic.source_title || 'Source', url: topic.source_url || '' }]
                ).map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-xs text-indigo-600 hover:underline"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{src.title || src.url}</span>
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </AppShell>
  );
}
