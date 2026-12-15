'use client';

import { useEffect, useState } from 'react';
import { Activity, Check, CreditCard, Loader2, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { Subscription } from '@/types/database';

const PLANS = [
  { id: 'free', name: 'Free', price: '₹0', desc: 'Limited Content Generation', features: ['1 Business', '10 AI Posts/mo', 'Human Approval'] },
  { id: 'starter', name: 'Starter', price: '₹299/mo', desc: 'Basic AI Content', features: ['1 Business', '30 AI Posts/mo', 'AI Captions & Images'] },
  { id: 'pro', name: 'Pro', price: '₹799/mo', desc: 'Research + Scheduling', popular: true, features: ['2 Businesses', '100 AI Posts/mo', 'Live Research & Reels'] },
  { id: 'business', name: 'Business', price: '₹1,499/mo', desc: 'Advanced AI + Analytics', features: ['5 Businesses', '300 AI Posts/mo', 'Analytics Feedback Loop'] },
  { id: 'agency', name: 'Agency', price: '₹2,999/mo', desc: 'Multiple Client Accounts', features: ['25 Client Accounts', '1,500 AI Posts/mo', 'Priority Publishing'] },
] as const;

interface UsageRow {
  id?: string;
  service: string;
  units: number;
  created_at: string;
}

interface QuotaUsage {
  plan: string;
  businesses_used: number;
  businesses_limit: number;
  monthly_posts_used: number;
  monthly_posts_limit: number;
  video_enabled: boolean;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function BillingPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [usage, setUsage] = useState<UsageRow[]>([]);
  const [quota, setQuota] = useState<QuotaUsage | null>(null);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadBilling() {
    const r = await fetch('/api/billing/checkout');
    const d = await r.json();
    if (d.success) {
      setSubscription(d.subscription);
      setUsage(d.usage || []);
      setQuota(d.quota_usage || null);
    }
  }

  useEffect(() => {
    loadBilling();
  }, []);

  async function handleUpgrade(planId: string) {
    if (planId === 'free') return;
    setLoadingPlan(planId);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_name: planId }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error?.message || 'Checkout initialization failed');

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setMessage(
          `Order ${data.order_id} created (${data.amount / 100} INR). Razorpay Checkout script could not load in this environment.`
        );
        return;
      }

      const rzp = new window.Razorpay({
        key: data.key_id,
        amount: data.amount,
        currency: data.currency,
        name: 'SocialPilot AI',
        description: `${planId.toUpperCase()} Monthly Plan`,
        order_id: data.order_id,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch('/api/billing/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...response,
              plan_name: planId,
            }),
          });
          const verifyData = await verifyRes.json();
          if (verifyData.success) {
            setMessage(`Successfully upgraded to ${planId.toUpperCase()} plan!`);
            await loadBilling();
          } else {
            setError(verifyData.error?.message || 'Payment verification failed');
          }
        },
        theme: { color: '#4f46e5' },
      });

      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout error');
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Billing &amp; Subscriptions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your SocialPilot AI plan powered by Razorpay.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-xs font-bold text-indigo-700 capitalize">
          <CreditCard className="h-4 w-4" />
          Current Plan: {subscription?.plan_name || 'free'}
        </div>
      </div>

      {message && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {quota && (
        <div className="card-elevated mt-6 grid gap-4 p-5 sm:grid-cols-3">
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Business Profiles</span>
              <span>
                {quota.businesses_used} / {quota.businesses_limit}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600"
                style={{
                  width: `${Math.min(100, (quota.businesses_used / Math.max(1, quota.businesses_limit)) * 100)}%`,
                }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700">
              <span>AI Posts This Month</span>
              <span>
                {quota.monthly_posts_used} / {quota.monthly_posts_limit}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{
                  width: `${Math.min(100, (quota.monthly_posts_used / Math.max(1, quota.monthly_posts_limit)) * 100)}%`,
                }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs">
            <span className="font-semibold text-slate-700">9:16 Video Reels</span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-bold ${
                quota.video_enabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {quota.video_enabled ? 'Enabled' : 'Pro+ Required'}
            </span>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {PLANS.map((plan) => {
          const isCurrent = (subscription?.plan_name || 'free') === plan.id;
          const isPopular = 'popular' in plan && plan.popular;
          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 shadow-2xs ${
                isCurrent
                  ? 'border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-600'
                  : isPopular
                    ? 'border-indigo-300 bg-white'
                    : 'border-slate-200/80 bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
                  {isPopular && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      <Sparkles className="h-2.5 w-2.5" /> POPULAR
                    </span>
                  )}
                </div>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">{plan.price}</p>
                <p className="mt-1 text-xs text-slate-500">{plan.desc}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || loadingPlan === plan.id || plan.id === 'free'}
                onClick={() => handleUpgrade(plan.id)}
                className={`mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition disabled:opacity-50 ${
                  isPopular && !isCurrent
                    ? 'bg-indigo-600 hover:bg-indigo-500'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {loadingPlan === plan.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isCurrent ? 'Current Plan' : 'Upgrade'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Recent AI Usage History */}
      <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Activity className="h-4 w-4 text-indigo-600" />
          Recent AI Usage Log
        </h2>
        {usage.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No AI usage recorded yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-slate-500">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Service / Agent</th>
                  <th className="py-2 pr-4 font-semibold">Units (Tokens / Renders)</th>
                  <th className="py-2 font-semibold">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usage.map((u, idx) => (
                  <tr key={u.id || idx}>
                    <td className="py-2.5 pr-4 font-medium text-slate-800 capitalize">
                      {u.service.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-slate-600">{u.units}</td>
                    <td className="py-2.5 text-slate-500">
                      {new Date(u.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
