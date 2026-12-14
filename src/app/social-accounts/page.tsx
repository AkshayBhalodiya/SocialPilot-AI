'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Share2,
  Sparkles,
  TrendingUp,
  Unlink,
} from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { SocialAccount } from '@/types/database';

function SocialAccountsInner() {
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [auditingId, setAuditingId] = useState<string | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connectedCount = searchParams.get('connected');
  const oauthError = searchParams.get('error');

  async function loadAccounts() {
    const r = await fetch('/api/social/connect');
    const d = await r.json();
    if (d.success) setAccounts(d.accounts || []);
  }

  useEffect(() => {
    loadAccounts();
  }, []);

  async function handleConnectProvider(provider: 'meta' | 'linkedin' | 'youtube') {
    setConnecting(true);
    setError(null);
    try {
      const res = await fetch('/api/social/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (!data.success || !data.auth_url) {
        throw new Error(data.error?.message || `Failed to initiate ${provider} OAuth`);
      }
      window.location.href = data.auth_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
      setConnecting(false);
    }
  }

  async function handleAuditProfile(accountId: string) {
    setAuditingId(accountId);
    setError(null);
    try {
      const res = await fetch(`/api/social/${encodeURIComponent(accountId)}/audit`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error?.message || 'Profile audit failed');
      }
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profile audit failed');
    } finally {
      setAuditingId(null);
    }
  }

  async function handleDisconnect(id: string) {
    setDisconnectingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/social/connect?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Failed to disconnect account');
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disconnect failed');
    } finally {
      setDisconnectingId(null);
    }
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Social Accounts &amp; AI Profile Audit
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Connect Instagram &amp; Facebook to get an AI Profile Score, improvement checklist, and
            tailored post topic ideas.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => handleConnectProvider('meta')}
            disabled={connecting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {connecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
            Connect Instagram &amp; Facebook
          </button>
          <button
            type="button"
            onClick={() => handleConnectProvider('linkedin')}
            disabled={connecting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Connect LinkedIn
          </button>
          <button
            type="button"
            onClick={() => handleConnectProvider('youtube')}
            disabled={connecting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Connect YouTube Shorts
          </button>
        </div>
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <p>
          <strong>Meta Requirements:</strong> Direct publishing &amp; profile audit require an{' '}
          <strong>Instagram Professional (Business or Creator)</strong> account linked to a{' '}
          <strong>Facebook Page</strong>. All tokens are encrypted at rest with AES-256-GCM.
        </p>
      </div>

      {connectedCount && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Successfully connected {connectedCount} Meta account(s) and analyzed your profile.
        </div>
      )}

      {(error || oauthError) && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error || oauthError}
        </div>
      )}

      <div className="mt-6 space-y-6">
        {accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Share2 className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              No social accounts connected
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click &ldquo;Connect Instagram &amp; Facebook&rdquo; above to link your account, score
              your profile, and get automatic post topic suggestions.
            </p>
          </div>
        ) : (
          accounts.map((acc) => {
            const audit = acc.profile_audit;
            const score = audit?.profile_score ?? 0;

            return (
              <div
                key={acc.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-block rounded-md bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                        {acc.platform}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          acc.status === 'connected'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {acc.status}
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-slate-900">
                      {acc.account_name || acc.account_id}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Account ID: {acc.account_id}
                      {audit?.metrics_snapshot?.followers_count !== undefined &&
                        ` • ${audit.metrics_snapshot.followers_count} Followers`}
                      {audit?.metrics_snapshot?.media_count !== undefined &&
                        ` • ${audit.metrics_snapshot.media_count} Posts`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {acc.status === 'connected' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAuditProfile(acc.id)}
                          disabled={auditingId === acc.id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-60"
                        >
                          {auditingId === acc.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {audit ? 'Re-Analyze Profile' : 'Analyze Profile & Suggest Topics'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDisconnect(acc.id)}
                          disabled={disconnectingId === acc.id}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          <Unlink className="h-3.5 w-3.5" />
                          Disconnect
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {audit && (
                  <div className="mt-5 space-y-6">
                    {/* Score + Bio + Strengths */}
                    <div className="grid gap-5 lg:grid-cols-12">
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Profile Score
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              score >= 75
                                ? 'bg-emerald-100 text-emerald-800'
                                : score >= 50
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {audit.score_label}
                          </span>
                        </div>
                        <p className="mt-2 text-4xl font-extrabold text-slate-900">
                          {score}
                          <span className="text-lg font-semibold text-slate-400">/100</span>
                        </p>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${
                              score >= 75
                                ? 'bg-emerald-500'
                                : score >= 50
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                            }`}
                            style={{ width: `${score}%` }}
                          />
                        </div>

                        {audit.strengths.length > 0 && (
                          <div className="mt-4 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase text-slate-500">
                              What&rsquo;s Working
                            </p>
                            {audit.strengths.map((s, i) => (
                              <p key={i} className="flex items-start gap-1.5 text-xs text-slate-700">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span>{s}</span>
                              </p>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Changes Needed & Suggested Bio */}
                      <div className="space-y-4 lg:col-span-8">
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                            <AlertCircle className="h-4 w-4 text-amber-500" />
                            Changes Needed to Improve Your Profile
                          </h4>
                          <div className="mt-3 space-y-2.5">
                            {audit.improvements_needed.map((imp, idx) => (
                              <div
                                key={idx}
                                className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-xs"
                              >
                                <div>
                                  <span className="font-bold text-slate-900">{imp.area}: </span>
                                  <span className="text-slate-700">{imp.recommendation}</span>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    imp.priority === 'high'
                                      ? 'bg-rose-100 text-rose-700'
                                      : imp.priority === 'medium'
                                        ? 'bg-amber-100 text-amber-700'
                                        : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {imp.priority}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {audit.suggested_bio && (
                          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                              AI-Recommended Bio
                            </p>
                            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                              {audit.suggested_bio}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Auto-Suggested Topics */}
                    {audit.suggested_topics.length > 0 && (
                      <div className="border-t border-slate-100 pt-5">
                        <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                          <TrendingUp className="h-4 w-4 text-indigo-600" />
                          Recommended Post Topics for {acc.account_name || acc.platform}
                        </h4>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {audit.suggested_topics.map((item, idx) => (
                            <div
                              key={idx}
                              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                            >
                              <div>
                                <span className="inline-block rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                                  {item.format}
                                </span>
                                <p className="mt-2 text-sm font-bold text-slate-900">{item.topic}</p>
                                <p className="mt-1 text-xs italic text-slate-600">
                                  &ldquo;{item.hook}&rdquo;
                                </p>
                                <p className="mt-1.5 text-[11px] text-slate-500">{item.reason}</p>
                              </div>
                              <Link
                                href={`/content-studio?${acc.business_id ? `businessId=${encodeURIComponent(acc.business_id)}&` : ''}topic=${encodeURIComponent(item.topic)}&format=${encodeURIComponent(item.format)}`}
                                className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                              >
                                Create Post <ArrowRight className="h-3 w-3" />
                              </Link>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </AppShell>
  );
}

export default function SocialAccountsPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <p className="text-sm text-slate-500">Loading Social Accounts...</p>
        </AppShell>
      }
    >
      <SocialAccountsInner />
    </Suspense>
  );
}
