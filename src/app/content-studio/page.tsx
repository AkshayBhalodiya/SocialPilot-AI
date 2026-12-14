'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Smartphone,
  Sparkles,
  Video,
} from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { Business, ContentFormat, ContentPost, SocialPlatform } from '@/types/database';

const FORMAT_OPTIONS: { value: ContentFormat; label: string; icon: typeof ImageIcon }[] = [
  { value: 'image', label: 'Image Post', icon: ImageIcon },
  { value: 'carousel', label: 'Carousel', icon: Layers },
  { value: 'reel', label: '9:16 Reel', icon: Film },
  { value: 'story', label: 'Story', icon: Smartphone },
];

function ContentStudioInner() {
  const searchParams = useSearchParams();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loadedBiz, setLoadedBiz] = useState(false);
  const [selectedBizId, setSelectedBizId] = useState('');
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<ContentFormat>('image');
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(['instagram', 'facebook']);
  const [language, setLanguage] = useState('English');
  const [includeVoiceover, setIncludeVoiceover] = useState(true);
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
          setLanguage(chosen.language || 'English');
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
      const endpoint = format === 'carousel' ? '/api/ai/carousel' : '/api/ai/caption';
      const payload =
        format === 'carousel'
          ? {
              business_id: selectedBizId,
              topic,
              slide_count: 4,
              platforms,
              language,
              generate_images: false,
            }
          : {
              business_id: selectedBizId,
              topic,
              format,
              platforms,
              language,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Generation failed');
      setGeneratedPost(data.post);
      setMessage(
        format === 'carousel'
          ? 'Multi-slide carousel created and queued for Human Approval.'
          : 'Post created and queued for Human Approval.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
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
          include_voiceover: includeVoiceover,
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

  async function handleApplyHashtagSet(tags: string[]) {
    if (!generatedPost?.id || tags.length === 0) return;
    const merged = Array.from(new Set([...(generatedPost.hashtags || []), ...tags]));
    const res = await fetch(`/api/posts/${generatedPost.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hashtags: merged }),
    });
    const data = await res.json();
    if (data.success && data.post) {
      setGeneratedPost(data.post);
      setMessage('Saved Brand Kit hashtags added to post.');
    }
  }

  function togglePlatform(p: SocialPlatform) {
    setPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  }

  const activeBiz = businesses.find((b) => b.id === selectedBizId);

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Content Studio</h1>
          <p className="mt-1 text-sm text-slate-500">
            Generate weekly content plans, captions, hashtags, AI images, and vertical Reels.
          </p>
        </div>
        <button
          type="button"
          onClick={handleGenerateStrategy}
          disabled={loading !== null || !selectedBizId}
          className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60"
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
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{message}</span>
          <Link
            href="/approvals"
            className="inline-flex items-center gap-1 font-bold text-emerald-900 underline"
          >
            Review in Approval Center <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loadedBiz && businesses.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">Create a Business Profile First</p>
          <p className="mt-1 text-xs text-slate-500">
            Content Studio uses your business industry, language, and brand voice to generate posts.
          </p>
          <Link
            href="/business"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Go to Business Profile <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleGenerateCaption}
            className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-6"
          >
            <h2 className="border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
              AI Post Generator
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Business</label>
                <select
                  value={selectedBizId}
                  onChange={(e) => setSelectedBizId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Gujarati">Gujarati</option>
                  <option value="Hindi">Hindi</option>
                  <option value="English">English</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Topic / Offer *</label>
              <input
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Weekend Special Gujarati Thali Offer"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Content Format</label>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {FORMAT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = format === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFormat(opt.value)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Target Platforms</label>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {(['instagram', 'facebook', 'linkedin', 'youtube'] as SocialPlatform[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePlatform(p)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold capitalize transition ${
                      platforms.includes(p)
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {p === 'youtube' ? 'YouTube Shorts' : p}
                  </button>
                ))}
              </div>
            </div>

            {format === 'reel' && (
              <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={includeVoiceover}
                  onChange={(e) => setIncludeVoiceover(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
                Include AI Voiceover (TTS) &amp; Brand Logo Overlay on Reel
              </label>
            )}

            <button
              type="submit"
              disabled={loading !== null || !selectedBizId}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {loading === 'caption' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Generate Caption &amp; Creative
            </button>
          </form>

          {/* Live Social Post Mockup Preview */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Social Post Preview</h2>
              {generatedPost && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                  Pending Approval
                </span>
              )}
            </div>

            {!generatedPost ? (
              <div className="mt-8 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center">
                <ImageIcon className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  Your generated post will appear here
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Generate a caption first, then create an AI image or render a 9:16 vertical Reel.
                </p>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex items-center gap-2.5 pb-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    {(activeBiz?.name || 'SP').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {activeBiz?.name || 'Your Business'}
                    </p>
                    <p className="text-[11px] text-slate-500 capitalize">
                      {generatedPost.platforms?.join(' • ')} • {generatedPost.content_type}
                    </p>
                  </div>
                </div>

                {mediaUrl && (
                  <div className="mb-3 overflow-hidden rounded-xl border border-slate-200 bg-black">
                    {mediaUrl.includes('.mp4') ? (
                      <video src={mediaUrl} controls className="max-h-80 w-full" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={mediaUrl} alt="Generated post media" className="w-full object-cover" />
                    )}
                  </div>
                )}

                {generatedPost.headline && (
                  <p className="text-sm font-bold text-slate-900">{generatedPost.headline}</p>
                )}
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {generatedPost.caption}
                </p>
                {generatedPost.hashtags && generatedPost.hashtags.length > 0 && (
                  <p className="mt-2 text-xs font-medium text-indigo-600">
                    {generatedPost.hashtags.join(' ')}
                  </p>
                )}
                {generatedPost.cta && (
                  <p className="mt-2 text-xs font-semibold text-slate-600">
                    CTA: {generatedPost.cta}
                  </p>
                )}

                {activeBiz?.brand_kit?.hashtag_sets &&
                  activeBiz.brand_kit.hashtag_sets.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">Brand Tags:</span>
                      {activeBiz.brand_kit.hashtag_sets.map((set) => (
                        <button
                          key={set.name}
                          type="button"
                          onClick={() => handleApplyHashtagSet(set.tags)}
                          className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          + {set.name}
                        </button>
                      ))}
                    </div>
                  )}

                {generatedPost.carousel_slides && generatedPost.carousel_slides.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-slate-200 pt-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Carousel Slides ({generatedPost.carousel_slides.length})
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {generatedPost.carousel_slides.map((slide) => (
                        <div
                          key={slide.slide_number}
                          className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                        >
                          <p className="font-bold text-indigo-700">
                            Slide {slide.slide_number}: {slide.headline}
                          </p>
                          <p className="mt-1 text-slate-600">{slide.body_text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2.5 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={handleGenerateImage}
                    disabled={loading !== null || !generatedPost.image_prompt}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60"
                    >
                      {loading === 'video' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Video className="h-3.5 w-3.5" />
                      )}
                      Render 9:16 Reel
                    </button>
                  )}

                  <Link
                    href="/approvals"
                    className="ml-auto inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Approve &amp; Schedule <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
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
    <Suspense
      fallback={
        <AppShell>
          <p className="text-sm text-slate-500">Loading Content Studio...</p>
        </AppShell>
      }
    >
      <ContentStudioInner />
    </Suspense>
  );
}
