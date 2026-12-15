'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Edit3, History, Loader2, RotateCcw, Send, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { ContentPost, PostStatus, SocialAccount } from '@/types/database';

type TabKey = PostStatus | 'logs';

interface PublishingLogRow {
  id: string;
  platform: string | null;
  external_post_id: string | null;
  status: string | null;
  published_at: string | null;
  created_at: string;
  post_topic: string | null;
  last_error: string | null;
}

const STATUS_TABS: { key: TabKey; label: string }[] = [
  { key: 'pending_approval', label: 'Pending Approval' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'published', label: 'Published' },
  { key: 'failed', label: 'Failed' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'logs', label: 'Publish Logs' },
];

export default function ApprovalsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('pending_approval');
  const [posts, setPosts] = useState<ContentPost[]>([]);
  const [logs, setLogs] = useState<PublishingLogRow[]>([]);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editHashtags, setEditHashtags] = useState('');
  const [editCta, setEditCta] = useState('');
  const [scheduleMap, setScheduleMap] = useState<Record<string, string>>({});
  const [selectedAccounts, setSelectedAccounts] = useState<Record<string, string[]>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [suggestingId, setSuggestingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeBusinessId, setActiveBusinessId] = useState<string>('');

  useEffect(() => {
    const saved =
      typeof window !== 'undefined'
        ? localStorage.getItem('socialpilot_active_business_id') || ''
        : '';
    setActiveBusinessId(saved);
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail ?? '';
      setActiveBusinessId(detail);
    };
    window.addEventListener('socialpilot:business-changed', handler);
    return () => window.removeEventListener('socialpilot:business-changed', handler);
  }, []);

  const loadData = useCallback(async () => {
    const bizParam = activeBusinessId ? `&business_id=${encodeURIComponent(activeBusinessId)}` : '';
    const [postsRes, accRes] = await Promise.all([
      activeTab === 'logs'
        ? fetch('/api/publishing-logs')
        : fetch(`/api/posts?status=${activeTab}${bizParam}`),
      fetch('/api/social/connect'),
    ]);
    const pData = await postsRes.json();
    const aData = await accRes.json();
    if (pData.success) {
      if (activeTab === 'logs') setLogs(pData.logs || []);
      else setPosts(pData.posts || []);
    }
    if (aData.success) {
      setAccounts(
        (aData.accounts || []).filter((a: SocialAccount) => a.status === 'connected')
      );
    }
  }, [activeTab, activeBusinessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function startEdit(post: ContentPost) {
    setEditingId(post.id);
    setEditCaption(post.caption || '');
    setEditHashtags((post.hashtags || []).join(' '));
    setEditCta(post.cta || '');
  }

  async function handleGenerateMissingCaption(post: ContentPost) {
    if (!post.business_id) return;
    setBusyId(post.id);
    setError(null);
    try {
      const res = await fetch('/api/ai/caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: post.business_id,
          topic: post.topic,
          format: post.content_type,
          platforms: post.platforms,
          post_id: post.id,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Caption generation failed');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Caption generation failed');
    } finally {
      setBusyId(null);
    }
  }

  async function saveEdit(postId: string) {
    setBusyId(postId);
    setError(null);
    try {
      const hashtags = editHashtags
        .split(/\s+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch(`/api/posts/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption: editCaption, hashtags, cta: editCta }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Failed to update post');
      setEditingId(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSuggestTime(post: ContentPost) {
    if (!post.business_id) return;
    setSuggestingId(post.id);
    setError(null);
    try {
      const res = await fetch('/api/schedules/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: post.business_id,
          format: post.content_type,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Could not suggest time');
      const iso = data.recommendation?.next_best_iso;
      if (iso) {
        const dt = new Date(iso);
        const localVal = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16);
        setScheduleMap((prev) => ({ ...prev, [post.id]: localVal }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Time suggestion failed');
    } finally {
      setSuggestingId(null);
    }
  }

  async function handleApprove(postId: string) {
    setBusyId(postId);
    setError(null);
    try {
      const scheduledLocal = scheduleMap[postId];
      const accountIds = selectedAccounts[postId] || [];
      const payload =
        scheduledLocal && accountIds.length > 0
          ? {
              scheduled_at: new Date(scheduledLocal).toISOString(),
              social_account_ids: accountIds,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
            }
          : undefined;

      const res = await fetch(`/api/posts/${postId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload ? JSON.stringify(payload) : undefined,
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Approval failed');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(postId: string) {
    setBusyId(postId);
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Rejected in Approval Center' }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Rejection failed');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rejection failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRetry(postId: string) {
    setBusyId(postId);
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/retry`, { method: 'POST' });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Retry failed');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublishNow(postId: string) {
    const accountIds = selectedAccounts[postId] || [];
    if (accountIds.length === 0) {
      setError('Select at least one target social account to publish now.');
      return;
    }
    setBusyId(postId);
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/publish-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ social_account_ids: accountIds }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Publish failed');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(postId: string) {
    setBusyId(postId);
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Delete failed');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusyId(null);
    }
  }

  function toggleAccount(postId: string, accountId: string) {
    setSelectedAccounts((prev) => {
      const current = prev[postId] || [];
      return {
        ...prev,
        [postId]: current.includes(accountId)
          ? current.filter((x) => x !== accountId)
          : [...current, accountId],
      };
    });
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Approval Center</h1>
          <p className="mt-1 text-sm text-slate-500">
            Mandatory Human-in-the-Loop Gate: No post can be published without your explicit
            approval.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <ShieldCheck className="h-4 w-4" />
          Owner Approval Enforced Server-Side
        </span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === tab.key
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {activeTab === 'logs' ? (
        <div className="card-elevated mt-6 overflow-x-auto p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <History className="h-4 w-4 text-indigo-600" />
            Publishing Audit Trail
          </h2>
          {logs.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No publishing attempts recorded yet.</p>
          ) : (
            <table className="mt-4 w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-slate-500">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Post Topic</th>
                  <th className="py-2 pr-4 font-semibold">Platform</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 pr-4 font-semibold">External ID / Error</th>
                  <th className="py-2 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {log.post_topic || 'Post'}
                    </td>
                    <td className="py-2.5 pr-4 capitalize text-slate-700">{log.platform || '—'}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          log.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">
                      {log.external_post_id || log.last_error || '—'}
                    </td>
                    <td className="py-2.5 text-slate-500">
                      {new Date(log.published_at || log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {posts.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            No posts in &ldquo;{activeTab.replace('_', ' ')}&rdquo;.
          </div>
        ) : (
          posts.map((post) => {
            const primaryAsset = post.media_assets?.[0];
            const isEditing = editingId === post.id;

            return (
              <div
                key={post.id}
                className="card-elevated flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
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
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 capitalize">
                      {post.content_type} • {post.platforms?.join(', ')}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">{post.topic}</h3>

                  {primaryAsset?.signed_url && (
                    <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-black">
                      {primaryAsset.media_type === 'video' ? (
                        <video src={primaryAsset.signed_url} controls className="max-h-64 w-full" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={primaryAsset.signed_url}
                          alt={post.topic}
                          className="max-h-64 w-full object-cover"
                        />
                      )}
                    </div>
                  )}

                  {isEditing ? (
                    <div className="mt-3 space-y-3">
                      <textarea
                        rows={4}
                        value={editCaption}
                        onChange={(e) => setEditCaption(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        value={editHashtags}
                        onChange={(e) => setEditHashtags(e.target.value)}
                        placeholder="#hashtags"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        value={editCta}
                        onChange={(e) => setEditCta(e.target.value)}
                        placeholder="Call to action (CTA)"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(post.id)}
                          disabled={busyId === post.id}
                          className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          Save Changes
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                        {post.caption || 'No caption generated yet.'}
                      </p>
                      {!post.caption && post.business_id && activeTab === 'pending_approval' && (
                        <button
                          type="button"
                          onClick={() => handleGenerateMissingCaption(post)}
                          disabled={busyId === post.id}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
                        >
                          {busyId === post.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          Auto-Generate AI Caption
                        </button>
                      )}
                      {post.hashtags && post.hashtags.length > 0 && (
                        <p className="mt-2 text-xs font-medium text-indigo-600">
                          {post.hashtags.join(' ')}
                        </p>
                      )}
                      {post.cta && (
                        <p className="mt-1 text-xs font-medium text-slate-500">CTA: {post.cta}</p>
                      )}
                    </>
                  )}
                </div>

                {activeTab === 'pending_approval' && (
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="block text-[11px] font-semibold text-slate-500">
                            Schedule Time (Optional)
                          </label>
                          {post.business_id && (
                            <button
                              type="button"
                              onClick={() => handleSuggestTime(post)}
                              disabled={suggestingId === post.id}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-500"
                            >
                              <Sparkles className="h-3 w-3" />
                              {suggestingId === post.id ? 'Thinking...' : 'Best Time'}
                            </button>
                          )}
                        </div>
                        <input
                          type="datetime-local"
                          value={scheduleMap[post.id] || ''}
                          onChange={(e) =>
                            setScheduleMap((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Target Accounts
                        </label>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {accounts.length === 0 ? (
                            <span className="text-[11px] text-slate-400">No connected accounts</span>
                          ) : (
                            accounts.map((acc) => {
                              const selected = (selectedAccounts[post.id] || []).includes(acc.id);
                              return (
                                <button
                                  key={acc.id}
                                  type="button"
                                  onClick={() => toggleAccount(post.id, acc.id)}
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                                    selected
                                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  {acc.platform}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(post)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprove(post.id)}
                        disabled={busyId === post.id}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-500 disabled:opacity-60"
                      >
                        {busyId === post.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Approve{scheduleMap[post.id] ? ' & Schedule' : ''}
                      </button>
                      {(selectedAccounts[post.id] || []).length > 0 && (
                        <button
                          type="button"
                          onClick={() => handlePublishNow(post.id)}
                          disabled={busyId === post.id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" /> Publish Now
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleReject(post.id)}
                        disabled={busyId === post.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(post.id)}
                        disabled={busyId === post.id}
                        className="inline-flex items-center rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-rose-600 disabled:opacity-60"
                        title="Delete post"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'failed' && (
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                    {(post as ContentPost & { last_error?: string | null }).last_error && (
                      <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                        Error: {(post as ContentPost & { last_error?: string | null }).last_error}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleRetry(post.id)}
                        disabled={busyId === post.id}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                      >
                        {busyId === post.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        Retry Publish
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(post.id)}
                        disabled={busyId === post.id}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      )}
    </AppShell>
  );
}
