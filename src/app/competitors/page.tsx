'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Loader2, Sparkles, Swords } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { CompetitorAnalysisResult } from '@/services/ai/competitor-agent';
import { Business } from '@/types/database';

interface SavedCompetitorDoc extends CompetitorAnalysisResult {
  id: string;
  created_at: string;
}

export default function CompetitorsPage() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [selectedBizId, setSelectedBizId] = useState('');
  const [competitorInput, setCompetitorInput] = useState('');
  const [analyses, setAnalyses] = useState<SavedCompetitorDoc[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/businesses')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.businesses?.length > 0) {
          setBusinesses(d.businesses);
          setSelectedBizId(d.businesses[0].id);
        }
      });
  }, []);

  useEffect(() => {
    if (!selectedBizId) return;
    fetch(`/api/competitors?business_id=${selectedBizId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setAnalyses(d.analyses || []);
      });
  }, [selectedBizId]);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBizId || !competitorInput.trim()) return;
    const competitors = competitorInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);

    if (competitors.length === 0) return;
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/competitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ business_id: selectedBizId, competitors }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Competitor analysis failed');
      setAnalyses((prev) => [data.analysis, ...prev]);
      setCompetitorInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setRunning(false);
    }
  }

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Competitor Analyzer</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter 1–3 competitors to uncover content gaps and winning post ideas for your brand.
        </p>
      </div>

      <form
        onSubmit={handleAnalyze}
        className="mt-6 flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
      >
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs font-semibold text-slate-700">Your Business</label>
          <select
            value={selectedBizId}
            onChange={(e) => setSelectedBizId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          >
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[260px] flex-[2]">
          <label className="block text-xs font-semibold text-slate-700">
            Competitor Names or Websites (comma-separated, max 3)
          </label>
          <input
            required
            value={competitorInput}
            onChange={(e) => setCompetitorInput(e.target.value)}
            placeholder="e.g. Gwalia Sweets, Bikanervala, Havmor"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={running || !selectedBizId}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Swords className="h-4 w-4" />}
          {running ? 'Analyzing...' : 'Analyze Competitors'}
        </button>
      </form>

      {error && (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="mt-6 space-y-6">
        {analyses.map((a) => (
          <div
            key={a.id}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                vs. {a.competitors_analyzed?.join(', ')}
              </h2>
              <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                {a.recommended_frequency}
              </span>
            </div>

            <p className="mt-3 text-sm text-slate-700">{a.summary}</p>

            {a.content_gaps?.length > 0 && (
              <div className="mt-4 rounded-xl bg-amber-50/60 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Competitor Content Gaps You Can Win
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
                  {a.content_gaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            )}

            {a.winning_angles?.length > 0 && (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {a.winning_angles.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div>
                      <span className="inline-block rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                        {w.format}
                      </span>
                      <p className="mt-2 text-sm font-bold text-slate-900">{w.topic}</p>
                      <p className="mt-1 text-xs text-slate-600">{w.why_it_beats_competitors}</p>
                    </div>
                    <Link
                      href={`/content-studio?businessId=${encodeURIComponent(selectedBizId)}&topic=${encodeURIComponent(w.topic)}&format=${encodeURIComponent(w.format)}`}
                      className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                    >
                      <Sparkles className="h-3 w-3" />
                      Create Post <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </AppShell>
  );
}
