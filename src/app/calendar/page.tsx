'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Pause,
  Play,
} from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';

interface CalendarEvent {
  id: string;
  kind?: 'scheduled' | 'unscheduled';
  scheduled_at: string;
  timezone: string;
  status: string;
  post: {
    id: string;
    topic: string;
    headline: string | null;
    content_type: string;
    status: string;
    platforms: string[];
  } | null;
  social_account: {
    id: string;
    platform: string;
    account_name: string | null;
  } | null;
}

function getMondayOfWeek(offsetWeeks: number): Date {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = (day === 0 ? -6 : 1 - day) + offsetWeeks * 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'week' | 'list'>('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [activeBusinessId, setActiveBusinessId] = useState('');

  useEffect(() => {
    const saved =
      typeof window !== 'undefined'
        ? localStorage.getItem('socialpilot_active_business_id') || ''
        : '';
    setActiveBusinessId(saved);
    const handler = (e: Event) => {
      setActiveBusinessId((e as CustomEvent<string>).detail ?? '');
    };
    window.addEventListener('socialpilot:business-changed', handler);
    return () => window.removeEventListener('socialpilot:business-changed', handler);
  }, []);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const q = activeBusinessId ? `?business_id=${encodeURIComponent(activeBusinessId)}` : '';
      const res = await fetch(`/api/calendar${q}`);
      const data = await res.json();
      if (data.success) setEvents(data.events || []);
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  async function togglePause(scheduleId: string, currentStatus: string) {
    const nextStatus = currentStatus === 'paused' ? 'pending' : 'paused';
    await fetch('/api/schedules', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schedule_id: scheduleId, status: nextStatus }),
    });
    await loadCalendar();
  }

  const monday = getMondayOfWeek(weekOffset);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Content Calendar</h1>
          <p className="text-sm text-slate-500">
            Weekly schedule and publishing status across Instagram and Facebook.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {viewMode === 'week' && (
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="px-2 text-xs font-medium text-slate-700 hover:text-indigo-600"
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'week' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Week
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading schedule...
        </div>
      ) : viewMode === 'week' ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {weekDays.map((day) => {
            const dayKey = day.toDateString();
            const dayEvents = events.filter(
              (ev) => new Date(ev.scheduled_at).toDateString() === dayKey
            );
            const isToday = new Date().toDateString() === dayKey;

            return (
              <div
                key={dayKey}
                className={`min-h-[190px] rounded-xl border p-3 ${
                  isToday ? 'border-indigo-400 bg-indigo-50/30' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="border-b border-slate-100 pb-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {day.toLocaleDateString(undefined, { weekday: 'short' })}
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {day.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </p>
                </div>

                <div className="mt-2.5 space-y-2">
                  {dayEvents.length === 0 ? (
                    <p className="text-[11px] text-slate-400">No posts</p>
                  ) : (
                    dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs"
                      >
                        <p className="font-semibold text-slate-900 line-clamp-2">
                          {ev.post?.topic || 'Scheduled Post'}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 capitalize">
                          {new Date(ev.scheduled_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          • {ev.social_account?.platform || ev.post?.platforms?.join(', ') || 'Multi-platform'}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                              ev.status === 'pending_approval'
                                ? 'bg-amber-100 text-amber-800'
                                : ev.status === 'completed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-white text-slate-700'
                            }`}
                          >
                            {ev.status.replace('_', ' ')}
                          </span>
                          {ev.kind === 'unscheduled' ? (
                            <Link
                              href="/approvals"
                              className="text-[10px] font-bold text-indigo-600 hover:underline"
                            >
                              Review →
                            </Link>
                          ) : (
                            (ev.status === 'pending' || ev.status === 'paused') && (
                              <button
                                type="button"
                                onClick={() => togglePause(ev.id, ev.status)}
                                className="text-[10px] font-semibold text-indigo-600 hover:underline"
                              >
                                {ev.status === 'paused' ? 'Resume' : 'Pause'}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white">
          {events.length === 0 ? (
            <div className="p-10 text-center">
              <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">No scheduled posts yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Approve and schedule posts from the Approval Center to see them here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-5"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {ev.post?.topic || 'Scheduled Post'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {new Date(ev.scheduled_at).toLocaleString()} ({ev.timezone}) •{' '}
                      <span className="capitalize">
                        {ev.social_account?.platform} ({ev.social_account?.account_name})
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                        ev.status === 'pending_approval'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {ev.status.replace('_', ' ')}
                    </span>
                    {ev.kind === 'unscheduled' ? (
                      <Link
                        href="/approvals"
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        Review &amp; Approve
                      </Link>
                    ) : (
                      (ev.status === 'pending' || ev.status === 'paused') && (
                        <button
                          type="button"
                          onClick={() => togglePause(ev.id, ev.status)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {ev.status === 'paused' ? (
                            <>
                              <Play className="h-3.5 w-3.5" /> Resume
                            </>
                          ) : (
                            <>
                              <Pause className="h-3.5 w-3.5" /> Pause
                            </>
                          )}
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
