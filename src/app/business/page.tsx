'use client';

import { useEffect, useState } from 'react';
import { Briefcase, Edit3, Globe, Loader2, MapPin, Sparkles, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { Business } from '@/types/database';

export default function BusinessPage() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    industry: '',
    location: '',
    target_audience: '',
    language: 'English',
    goals: '',
    website_url: '',
    brand_tone: 'Warm, trustworthy, modern',
    logo_url: '',
    primary_color: '#4f46e5',
    hashtag_set_name: 'Default Brand Tags',
    hashtag_set_tags: '',
  });

  async function loadBusinesses() {
    const res = await fetch('/api/businesses');
    const data = await res.json();
    if (data.success) setBusinesses(data.businesses || []);
  }

  useEffect(() => {
    loadBusinesses();
  }, []);

  function startEdit(biz: Business) {
    setEditingId(biz.id);
    setForm({
      name: biz.name,
      industry: biz.industry,
      location: biz.location || '',
      target_audience: biz.target_audience || '',
      language: biz.language || 'English',
      goals: biz.goals || '',
      website_url: biz.website_url || '',
      brand_tone: biz.brand_tone || 'Warm, trustworthy, modern',
      logo_url: biz.brand_kit?.logo_url || '',
      primary_color: biz.brand_kit?.primary_color || '#4f46e5',
      hashtag_set_name: biz.brand_kit?.hashtag_sets?.[0]?.name || 'Default Brand Tags',
      hashtag_set_tags: (biz.brand_kit?.hashtag_sets?.[0]?.tags || []).join(' '),
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm({
      name: '',
      industry: '',
      location: '',
      target_audience: '',
      language: 'Gujarati',
      goals: '',
      website_url: '',
      brand_tone: 'Warm, trustworthy, modern',
      logo_url: '',
      primary_color: '#4f46e5',
      hashtag_set_name: 'Default Brand Tags',
      hashtag_set_tags: '',
    });
  }

  async function handleDelete(id: string) {
    setError(null);
    const res = await fetch(`/api/businesses/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || 'Failed to delete business');
      return;
    }
    if (editingId === id) resetForm();
    await loadBusinesses();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editingId ? `/api/businesses/${editingId}` : '/api/businesses';
      const method = editingId ? 'PATCH' : 'POST';
      const parsedTags = form.hashtag_set_tags
        .split(/\s+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const brandKit = {
        primary_color: form.primary_color,
        logo_url: form.logo_url || undefined,
        hashtag_sets:
          parsedTags.length > 0
            ? [{ name: form.hashtag_set_name || 'Brand Tags', tags: parsedTags }]
            : [],
      };
      const payload = editingId
        ? { ...form, brand_kit: brandKit, reanalyze_ai: true }
        : { ...form, brand_kit: brandKit };
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Failed to save business');
      resetForm();
      await loadBusinesses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error saving business');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Business Profile</h1>
          <p className="mt-1 text-sm text-slate-500">
            Agent 1 analyzes your business details to build a tailored audience profile and brand
            voice.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? 'Edit Business Profile' : 'Add New Business'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-md px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Business Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Sunrise Bistro & Cafe"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Industry *</label>
              <input
                required
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="Restaurant / Fashion"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Ahmedabad, Gujarat"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Content Language</label>
              <select
                value={form.language}
                onChange={(e) => setForm({ ...form, language: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="Gujarati">Gujarati</option>
                <option value="Hindi">Hindi</option>
                <option value="English">English</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Target Audience</label>
            <input
              value={form.target_audience}
              onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
              placeholder="Young families, college students, local shoppers"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Marketing Goals</label>
            <input
              value={form.goals}
              onChange={(e) => setForm({ ...form, goals: e.target.value })}
              placeholder="Increase store walk-ins and festive orders"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Brand Tone</label>
              <input
                value={form.brand_tone}
                onChange={(e) => setForm({ ...form, brand_tone: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Website URL</label>
              <input
                type="url"
                value={form.website_url}
                onChange={(e) => setForm({ ...form, website_url: e.target.value })}
                placeholder="https://example.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Brand Kit &amp; Saved Hashtags
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Brand Logo URL (for Reels)
                </label>
                <input
                  type="url"
                  value={form.logo_url}
                  onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                  placeholder="https://.../logo.png"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Brand Primary Color
                </label>
                <input
                  type="color"
                  value={form.primary_color}
                  onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                  className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Saved Hashtag Set
              </label>
              <input
                value={form.hashtag_set_tags}
                onChange={(e) => setForm({ ...form, hashtag_set_tags: e.target.value })}
                placeholder="e.g. #LocalBusiness #WeekendSpecial #BrandName"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {saving
              ? 'Analyzing & Saving...'
              : editingId
                ? 'Update & Re-Analyze Profile'
                : 'Save Business & Generate AI Profile'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Your Businesses ({businesses.length})
            </h2>
          </div>

          {businesses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Briefcase className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-800">No business profiles yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Add your first business on the left to unlock AI Research and Content Studio.
              </p>
            </div>
          ) : (
            businesses.map((biz) => (
              <div
                key={biz.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:border-indigo-200"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Briefcase className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{biz.name}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {biz.industry}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {biz.location || 'India'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                          <Globe className="h-3 w-3" />
                          {biz.language}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(biz)}
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                      title="Edit business"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(biz.id)}
                      className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                      title="Delete business"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {biz.brand_profile && (
                  <div className="mt-4 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-4 text-xs text-slate-700">
                    <p>
                      <span className="font-bold text-slate-900">Brand Voice:</span>{' '}
                      {biz.brand_profile.brand_voice}
                    </p>
                    <p>
                      <span className="font-bold text-slate-900">Audience Profile:</span>{' '}
                      {biz.brand_profile.target_audience_profile}
                    </p>
                    {biz.brand_profile.content_pillars?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {biz.brand_profile.content_pillars.map((pillar) => (
                          <span
                            key={pillar}
                            className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100"
                          >
                            {pillar}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
