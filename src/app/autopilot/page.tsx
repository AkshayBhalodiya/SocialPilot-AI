'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Save,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { AutopilotConfig, ContentFormat, SocialAccount, SocialPlatform } from '@/types/database';

export default function AutopilotPage() {
  const [config, setConfig] = useState<AutopilotConfig | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAutopilot() {
    const res = await fetch('/api/autopilot');
    const data = await res.json();
    if (data.success) {
      setConfig(data.config);
      setAccounts(data.connected_accounts || []);
    }
  }

  useEffect(() => {
    loadAutopilot();
  }, []);

  async function saveConfig(next: Partial<AutopilotConfig>) {
    if (!config) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/autopilot', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Failed to save Autopilot settings');
      setConfig(data.config);
      setMessage('Autopilot settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleRunNow() {
    setRunning(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/autopilot', { method: 'POST' });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Autopilot run failed');
      setMessage(
        `Autopilot created ${data.result.posts_created} post(s) and scheduled ${data.result.schedules_created} publish job(s)!`
      );
      await loadAutopilot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Run failed');
    } finally {
      setRunning(false);
    }
  }

  function togglePlatform(p: SocialPlatform) {
    if (!config) return;
    const next = config.platforms.includes(p)
      ? config.platforms.length > 1
        ? config.platforms.filter((x) => x !== p)
        : config.platforms
      : [...config.platforms, p];
    setConfig({ ...config, platforms: next });
  }

  function toggleFormat(f: ContentFormat) {
    if (!config) return;
    const next = config.formats.includes(f)
      ? config.formats.length > 1
        ? config.formats.filter((x) => x !== f)
        : config.formats
      : [...config.formats, f];
    setConfig({ ...config, formats: next });
  }

  return (
    <AppShell>
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-[#080B14] p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.35),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.2),transparent_50%)]" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
              <Zap className="h-3.5 w-3.5" />
              Daily Autopilot Engine
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Automatic Daily Posting Across All Connected Accounts
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Link your accounts once — AI analyzes your profile, creates tailored daily posts +
              images, and publishes automatically at your chosen time every day.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {config && (
              <button
                type="button"
                onClick={() => saveConfig({ enabled: !config.enabled })}
                disabled={saving}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold transition ${
                  config.enabled
                    ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25 hover:bg-emerald-400'
                    : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    config.enabled ? 'animate-pulse bg-slate-950' : 'bg-slate-400'
                  }`}
                />
                {config.enabled ? 'Autopilot: ON' : 'Autopilot: OFF (Click to Enable)'}
              </button>
            )}

            <button
              type="button"
              onClick={handleRunNow}
              disabled={running || accounts.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110 disabled:opacity-50"
            >
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {running ? 'Running AI...' : 'Run Today’s Autopilot Now'}
            </button>
          </div>
        </div>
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

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Configuration Card */}
        <div className="card-elevated space-y-5 p-6 lg:col-span-7">
          <h2 className="border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
            Daily Schedule &amp; Content Rules
          </h2>

          {!config ? (
            <p className="text-sm text-slate-500">Loading Autopilot configuration...</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Posts Per Day
                  </label>
                  <select
                    value={config.posts_per_day}
                    onChange={(e) =>
                      setConfig({ ...config, posts_per_day: Number(e.target.value) })
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  >
                    <option value={1}>1 Post / Day</option>
                    <option value={2}>2 Posts / Day</option>
                    <option value={3}>3 Posts / Day</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Preferred Daily Time ({config.timezone})
                  </label>
                  <input
                    type="time"
                    value={config.preferred_times[0] || '10:30'}
                    onChange={(e) =>
                      setConfig({ ...config, preferred_times: [e.target.value] })
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Target Platforms
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(['instagram', 'facebook', 'linkedin', 'youtube'] as SocialPlatform[]).map(
                    (p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => togglePlatform(p)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-semibold capitalize transition ${
                          config.platforms.includes(p)
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {p === 'youtube' ? 'YouTube Shorts' : p}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Format Rotation
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(['image', 'carousel', 'reel', 'story'] as ContentFormat[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => toggleFormat(f)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold capitalize transition ${
                        config.formats.includes(f)
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <label className="flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    Auto-Generate AI Image for Every Daily Post
                  </span>
                  <input
                    type="checkbox"
                    checked={config.generate_image}
                    onChange={(e) =>
                      setConfig({ ...config, generate_image: e.target.checked })
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                </label>

                <label className="flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Auto-Publish Daily Without Manual Approval (Pre-Authorized)
                  </span>
                  <input
                    type="checkbox"
                    checked={config.auto_publish_without_manual_approval}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        auto_publish_without_manual_approval: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveConfig({
                    enabled: config.enabled,
                    posts_per_day: config.posts_per_day,
                    preferred_times: config.preferred_times,
                    platforms: config.platforms,
                    formats: config.formats,
                    generate_image: config.generate_image,
                    auto_publish_without_manual_approval:
                      config.auto_publish_without_manual_approval,
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Autopilot Rules'}
              </button>
            </>
          )}
        </div>

        {/* Connected Accounts & Status */}
        <div className="space-y-5 lg:col-span-5">
          <div className="card-elevated p-6">
            <h2 className="text-base font-bold text-slate-900">Connected Accounts</h2>
            <p className="mt-1 text-xs text-slate-500">
              Autopilot publishes to all connected accounts matching your selected platforms.
            </p>

            {accounts.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                <p className="text-xs font-semibold text-slate-700">No connected accounts yet</p>
                <Link
                  href="/social-accounts"
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Link Accounts <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {accounts.map((acc) => (
                  <li
                    key={acc.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-bold uppercase text-indigo-700">{acc.platform}</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {acc.account_name || acc.account_id}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Ready
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card-elevated p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Clock className="h-4 w-4 text-indigo-600" />
              Autopilot Activity
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3.5">
                <p className="text-slate-500">Total Autopilot Posts</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {config?.total_autopilot_posts ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5">
                <p className="text-slate-500">Last Run</p>
                <p className="mt-1 text-xs font-bold text-slate-900">
                  {config?.last_run_at
                    ? new Date(config.last_run_at).toLocaleString()
                    : 'Not run yet'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
