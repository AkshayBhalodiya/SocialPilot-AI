'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Info, Loader2, Share2, Unlink } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { SocialAccount } from '@/types/database';

function SocialAccountsInner() {
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [connecting, setConnecting] = useState(false);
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

  async function handleConnectMeta() {
    setConnecting(true);
    setError(null);
    try {
      const res = await fetch('/api/social/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!data.success || !data.auth_url) {
        throw new Error(data.error?.message || 'Failed to initiate Meta OAuth');
      }
      window.location.href = data.auth_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Meta connection failed');
      setConnecting(false);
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Social Accounts</h1>
          <p className="mt-1 text-sm text-slate-500">
            Connect your Instagram Professional Account and Facebook Page via official Meta OAuth.
          </p>
        </div>

        <button
          type="button"
          onClick={handleConnectMeta}
          disabled={connecting}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
        >
          {connecting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ExternalLink className="h-4 w-4" />
          )}
          Connect Instagram &amp; Facebook
        </button>
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <p>
          <strong>Meta Requirements:</strong> Direct publishing requires an{' '}
          <strong>Instagram Professional (Business or Creator)</strong> account linked to a{' '}
          <strong>Facebook Page</strong>. All tokens are encrypted at rest with AES-256-GCM.
        </p>
      </div>

      {connectedCount && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Successfully connected {connectedCount} Meta account(s).
        </div>
      )}

      {(error || oauthError) && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error || oauthError}
        </div>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {accounts.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Share2 className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              No social accounts connected
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click &ldquo;Connect Instagram &amp; Facebook&rdquo; above to authorize your Meta
              pages.
            </p>
          </div>
        ) : (
          accounts.map((acc) => (
            <div
              key={acc.id}
              className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
            >
              <div>
                <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  {acc.platform}
                </span>
                <h3 className="mt-2 text-base font-bold text-slate-900">
                  {acc.account_name || acc.account_id}
                </h3>
                <p className="text-xs text-slate-500">ID: {acc.account_id}</p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    acc.status === 'connected'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {acc.status}
                </span>
                {acc.status === 'connected' && (
                  <button
                    type="button"
                    onClick={() => handleDisconnect(acc.id)}
                    disabled={disconnectingId === acc.id}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    title="Disconnect account"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                )}
              </div>
            </div>
          ))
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
