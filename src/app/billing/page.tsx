'use client';

import { useEffect, useState } from 'react';
import { Check, CreditCard, Loader2 } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';
import { Subscription } from '@/types/database';

const PLANS = [
  { id: 'free', name: 'Free', price: '₹0', desc: 'Limited Content Generation', features: ['1 Business', '5 AI Posts/mo', 'Manual Export'] },
  { id: 'starter', name: 'Starter', price: '₹299/mo', desc: 'Basic AI Content', features: ['1 Business', '20 AI Posts/mo', 'AI Captions & Images'] },
  { id: 'pro', name: 'Pro', price: '₹799/mo', desc: 'Research + Scheduling', features: ['2 Businesses', 'Live Research', 'Instagram & FB Scheduling'] },
  { id: 'business', name: 'Business', price: '₹1,499/mo', desc: 'Advanced AI + Analytics', features: ['5 Businesses', 'AI Reels (FFmpeg)', 'Analytics Feedback Loop'] },
  { id: 'agency', name: 'Agency', price: '₹2,999/mo', desc: 'Multiple Client Accounts', features: ['15+ Client Accounts', 'Unlimited Strategy Plans', 'Priority Publishing'] },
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
          <h1 className="text-2xl font-bold text-slate-900">Billing & Subscriptions</h1>
          <p className="text-sm text-slate-500">
            Manage your SocialPilot AI plan powered by Razorpay.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-4 py-1.5 text-xs font-semibold text-indigo-700 capitalize">
          <CreditCard className="h-4 w-4" />
          Current Plan: {subscription?.plan_name || 'free'}
        </div>
      </div>

      {message && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {PLANS.map((plan) => {
          const isCurrent = (subscription?.plan_name || 'free') === plan.id;
          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-xl border p-5 ${
                isCurrent
                  ? 'border-indigo-600 bg-indigo-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">{plan.price}</p>
                <p className="mt-1 text-xs text-slate-500">{plan.desc}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || loadingPlan === plan.id || plan.id === 'free'}
                onClick={() => handleUpgrade(plan.id)}
                className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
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
