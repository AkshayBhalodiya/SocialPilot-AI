'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ArrowRight, CalendarPlus, Image as ImageIcon, Loader2, Sparkles, Video } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { Business, ContentFormat, ContentPost, SocialPlatform } from '@/types/database';

function ContentStudioInner() {
  const searchParams = useSearchParams();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loadedBiz, setLoadedBiz] = useState(false);
  const [selectedBizId, setSelectedBizId] = useState('');
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<ContentFormat>('image');
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(['instagram', 'facebook']);
  const [language, setLanguage] = useState('Gujarati');
  const [generatedPost, setGeneratedPost] = useState<ContentPost | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<'strategy' | 'caption' | 'image' | 'video' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const paramTopic = searchParams.get('topic');
    const paramFormat = searchParams.get('format') as ContentFormat | null;
    const paramBizId = searchParams.get('businessId');

    if (paramTopic) setTopic(paramTopic);
    if (paramFormat && ['image', 'carousel', 'reel', 'story', 'video'].includes(paramFormat)) {
      setFormat(paramFormat);
    }

    fetch('/api/businesses')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.businesses?.length > 0) {
          setBusinesses(d.businesses);
          const matched = paramBizId
            ? d.businesses.find((b: Business) => b.id === paramBizId)
            : d.businesses[0];
          const chosen = matched || d.businesses[0];
          setSelectedBizId(chosen.id);
          setLanguage(chosen.language || 'Gujarati');
        }
        setLoadedBiz(true);
      });
  }, [searchParams]);

  async function handleGenerateStrategy() {
    if (!selectedBizId) return;
    setLoading('strategy');
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: selectedBizId,
          platforms,
          language,
          planning_period: 7,
          goal: 'increase_sales',
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Strategy generation failed');
      setMessage(
        `Weekly strategy created with ${data.posts?.length || 0} posts sent to the Approval Center.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Strategy failed');
    } finally {
      setLoading(null);
    }
  }

  async function handleGenerateCaption(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBizId || !topic) return;
    setLoading('caption');
    setError(null);
    setMessage(null);
    setMediaUrl(null);
    try {
      const res = await fetch('/api/ai/caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: selectedBizId,
          topic,
          format,
          platforms,
          language,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Caption generation failed');
      setGeneratedPost(data.post);
      setMessage('Post created and queued for Human Approval.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Caption failed');
    } finally {
      setLoading(null);
    }
  }

  async function handleGenerateImage() {
    if (!generatedPost?.id || !generatedPost.image_prompt) return;
    setLoading('image');
    setError(null);
    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          post_id: generatedPost.id,
          prompt: generatedPost.image_prompt,
          aspect: format === 'story' || format === 'reel' ? 'portrait' : 'square',
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Image generation failed');
      setMediaUrl(data.signed_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image failed');
    } finally {
      setLoading(null);
    }
  }

  async function handleRenderVideo() {
    if (!generatedPost?.id || !generatedPost.video_script) return;
    setLoading('video');
    setError(null);
    try {
      const biz = businesses.find((b) => b.id === selectedBizId);
      const res = await fetch('/api/ai/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          post_id: generatedPost.id,
          brand_name: biz?.name || 'SocialPilot',
          script: generatedPost.video_script,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Video rendering failed');
      setMediaUrl(data.signed_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video failed');
    } finally {
      setLoading(null);
    }
  }

  function togglePlatform(p: SocialPlatform) {
    setPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Content Studio</h1>
          <p className="text-sm text-slate-500">
            Generate weekly content plans, captions, hashtags, AI images, and vertical Reels.
          </p>
        </div>
        <button
          type="button"
          onClick={handleGenerateStrategy}
          disabled={loading !== null || !selectedBizId}
          className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
        >
          {loading === 'strategy' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CalendarPlus className="h-4 w-4" />
          )}
          Generate 7-Day AI Strategy
        </button>
      </div>

      {message && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{message}</span>
          <Link
            href="/approvals"
            className="inline-flex items-center gap-1 font-semibold text-emerald-900 underline"
          >
            Review in Approval Center <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loadedBiz && businesses.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">Create a Business Profile First</p>
          <p className="mt-1 text-xs text-slate-500">
            Content Studio uses your business industry, language, and brand voice to generate posts.
          </p>
          <Link
            href="/business"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Go to Business Profile <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <form
          onSubmit={handleGenerateCaption}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 className="text-base font-semibold text-slate-900">Create Post with AI</h2>

          <div>
            <label className="block text-xs font-medium text-slate-700">Business</label>
            <select
              value={selectedBizId}
              onChange={(e) => setSelectedBizId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Topic / Offer *</label>
            <input
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Weekend Special Gujarati Thali Offer"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ContentFormat)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="image">Image Post</option>
                <option value="carousel">Carousel</option>
                <option value="reel">Vertical Reel (9:16)</option>
                <option value="story">Story</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Gujarati">Gujarati</option>
                <option value="Hindi">Hindi</option>
                <option value="English">English</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Platforms</label>
            <div className="mt-1.5 flex gap-3">
              {(['instagram', 'facebook'] as SocialPlatform[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium capitalize ${
                    platforms.includes(p)
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-300 text-slate-600'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading !== null || !selectedBizId}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {loading === 'caption' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Generate Caption & Creative
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">Generated Preview</h2>
          {!generatedPost ? (
            <p className="mt-4 text-sm text-slate-500">
              Generate a post to preview its caption, hashtags, image prompt, and render media.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {generatedPost.headline && (
                <p className="text-sm font-bold text-slate-900">{generatedPost.headline}</p>
              )}
              <p className="whitespace-pre-wrap text-sm text-slate-700">{generatedPost.caption}</p>
              {generatedPost.hashtags && generatedPost.hashtags.length > 0 && (
                <p className="text-xs font-medium text-indigo-600">
                  {generatedPost.hashtags.join(' ')}
                </p>
              )}

              <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={handleGenerateImage}
                  disabled={loading !== null || !generatedPost.image_prompt}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {loading === 'image' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageIcon className="h-3.5 w-3.5" />
                  )}
                  Generate AI Image
                </button>

                {generatedPost.video_script && (
                  <button
                    type="button"
                    onClick={handleRenderVideo}
                    disabled={loading !== null}
                    className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
                  >
                    {loading === 'video' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Video className="h-3.5 w-3.5" />
                    )}
                    Render 9:16 Reel (FFmpeg)
                  </button>
                )}
              </div>

              {mediaUrl && (
                <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                  {mediaUrl.includes('.mp4') ? (
                    <video src={mediaUrl} controls className="max-h-96 w-full bg-black" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl} alt="Generated post media" className="w-full object-cover" />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}
    </AppShell>
  );
}

export default function ContentStudioPage() {
  return (
    <Suspense fallback={<AppShell><p className="text-sm text-slate-500">Loading Content Studio...</p></AppShell>}>
      <ContentStudioInner />
    </Suspense>
  );
}
