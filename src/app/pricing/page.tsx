import Link from 'next/link';
import { Check, Minus } from 'lucide-react';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { PublicHeader } from '@/components/marketing/PublicHeader';

const COMPARISON_ROWS = [
  { feature: 'Business Profiles', values: ['1', '1', '2', '5', '25'] },
  { feature: 'Monthly AI Posts', values: ['10', '30', '100', '300', '1,500'] },
  { feature: 'Live Market Research (Agent 2)', values: [true, true, true, true, true] },
  { feature: 'AI Profile Audit & Competitor Analyzer', values: [true, true, true, true, true] },
  { feature: 'AI Images & Multi-Slide Carousels', values: [true, true, true, true, true] },
  { feature: '9:16 FFmpeg Reels + TTS Voiceover', values: [false, false, true, true, true] },
  { feature: 'Human Approval Center', values: [true, true, true, true, true] },
  { feature: 'IG • FB • LinkedIn • YouTube Shorts', values: [true, true, true, true, true] },
  { feature: 'Analytics Feedback Loop (Agent 6)', values: [false, false, true, true, true] },
];

const PLANS = [
  { name: 'Free', price: '₹0', desc: 'Try the platform' },
  { name: 'Starter', price: '₹299/mo', desc: 'Solo creators' },
  { name: 'Pro', price: '₹799/mo', desc: 'Most popular', highlight: true },
  { name: 'Business', price: '₹1,499/mo', desc: 'Growing teams' },
  { name: 'Agency', price: '₹2,999/mo', desc: 'Multi-client' },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-slate-50/60 text-slate-900">
      <PublicHeader />

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
            Pricing
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Choose the Right Plan for Your Brand
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            Every plan includes the Mandatory Human Approval Center and AES-256 encrypted OAuth.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PLANS.map((p) => (
            <div
              key={p.name}
              className={`rounded-2xl border p-5 transition ${
                p.highlight
                  ? 'border-indigo-600 bg-gradient-to-b from-indigo-50/70 to-white shadow-lg ring-1 ring-indigo-600'
                  : 'border-slate-200 bg-white hover:border-indigo-200'
              }`}
            >
              <h2 className="text-base font-bold text-slate-900">{p.name}</h2>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{p.price}</p>
              <p className="mt-1 text-xs text-slate-500">{p.desc}</p>
              <Link
                href="/login"
                className={`mt-5 block w-full rounded-xl py-2.5 text-center text-xs font-semibold transition ${
                  p.highlight
                    ? 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-500'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                Start {p.name}
              </Link>
            </div>
          ))}
        </div>

        <div className="card-elevated mt-14 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="px-5 py-4 font-bold">Feature</th>
                {PLANS.map((p) => (
                  <th key={p.name} className="px-4 py-4 text-center font-bold">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3.5 font-medium text-slate-800">{row.feature}</td>
                  {row.values.map((val, idx) => (
                    <td key={idx} className="px-4 py-3.5 text-center text-slate-700">
                      {typeof val === 'boolean' ? (
                        val ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-600" />
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-slate-300" />
                        )
                      ) : (
                        <span className="font-semibold">{val}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
