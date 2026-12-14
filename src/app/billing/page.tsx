'use client';

import { useEffect, useState } from 'react';
import { Check, CreditCard, Loader2, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { Subscription } from '@/types/database';

const PLANS = [
  { id: 'free', name: 'Free', price: '₹0', desc: 'Limited Content Generation', features: ['1 Business', '10 AI Posts/mo', 'Human Approval'] },
  { id: 'starter', name: 'Starter', price: '₹299/mo', desc: 'Basic AI Content', features: ['1 Business', '30 AI Posts/mo', 'AI Captions & Images'] },
  { id: 'pro', name: 'Pro', price: '₹799/mo', desc: 'Research + Scheduling', popular: true, features: ['2 Businesses', '100 AI Posts/mo', 'Live Research & Reels'] },
  { id: 'business', name: 'Business', price: '₹1,499/mo', desc: 'Advanced AI + Analytics', features: ['5 Businesses', '300 AI Posts/mo', 'Analytics Feedback Loop'] },
  { id: 'agency', name: 'Agency', price: '₹2,999/mo', desc: 'Multiple Client Accounts', features: ['25 Client Accounts', '1,500 AI Posts/mo', 'Priority Publishing'] },
] as const;

export default function BillingPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/billing/checkout')
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setSubscription(d.subscription);
      });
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
      setMessage(
        `Razorpay order ${data.order_id} created for ${planId.toUpperCase()} (${data.amount / 100} INR). Complete payment via Razorpay Checkout.`
      );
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
    </AppShell>
  );
}
