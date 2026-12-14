'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, CalendarHeart, Loader2, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { UpcomingFestival } from '@/services/ai/festival-agent';
import { Business } from '@/types/database';

export default function FestivalsPage() {
  const [festivals, setFestivals] = useState<UpcomingFestival[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [selectedBizId, setSelectedBizId] = useState('');
  const [busyName, setBusyName] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/festivals').then((r) => r.json()),
      fetch('/api/businesses').then((r) => r.json()),
    ]).then(([fData, bData]) => {
      if (fData.success) setFestivals(fData.festivals || []);
      if (bData.success && bData.businesses?.length > 0) {
        setBusinesses(bData.businesses);
        setSelectedBizId(bData.businesses[0].id);
      }
    });
  }, []);

  async function handleGenerateFestivePost(f: UpcomingFestival) {
    if (!selectedBizId) return;
    setBusyName(f.name);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch('/api/festivals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: selectedBizId,
          festival_name: f.name,
          festival_date: f.date,
          format: f.recommended_format,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Failed to generate festive post');
      setMessage(`Created "${f.name}" post and sent it to the Approval Center.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error generating post');
    } finally {
      setBusyName(null);
    }
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Festival &amp; Seasonal Marketing
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Plan ahead for Indian &amp; seasonal festivals and generate culturally tailored posts in
            1 click.
          </p>
        </div>

        {businesses.length > 0 && (
          <select
            value={selectedBizId}
            onChange={(e) => setSelectedBizId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium"
          >
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.language})
              </option>
            ))}
          </select>
        )}
      </div>

      {message && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{message}</span>
          <Link href="/approvals" className="inline-flex items-center gap-1 font-bold underline">
            Review in Approval Center <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {festivals.map((f) => (
          <div
            key={f.name}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                  {f.category}
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                  {f.days_away === 0 ? 'Today!' : `In ${f.days_away} days`}
                </span>
              </div>
              <h3 className="mt-3 flex items-center gap-2 text-base font-bold text-slate-900">
                <CalendarHeart className="h-4 w-4 text-rose-500" />
                {f.name}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Date: {f.date} • Format: <span className="capitalize">{f.recommended_format}</span>
              </p>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{f.campaign_angle}</p>
            </div>

            <button
              type="button"
              disabled={!selectedBizId || busyName === f.name}
              onClick={() => handleGenerateFestivePost(f)}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
            >
              {busyName === f.name ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Generate Festive Post
            </button>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
