'use client';

import { useState } from 'react';
import { CheckCircle2, Mail, MessageSquare, Send } from 'lucide-react';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { PublicHeader } from '@/components/marketing/PublicHeader';

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <PublicHeader />

      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Support</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Contact SocialPilot AI
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Questions about onboarding, Meta OAuth setup, or agency plans? Send us a message.
          </p>
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-3">
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <Mail className="h-5 w-5 text-indigo-600" />
              <h2 className="mt-3 text-sm font-bold text-slate-900">Email Support</h2>
              <p className="mt-1 text-xs text-slate-600">support@socialpilot.ai</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <MessageSquare className="h-5 w-5 text-indigo-600" />
              <h2 className="mt-3 text-sm font-bold text-slate-900">Response Time</h2>
              <p className="mt-1 text-xs text-slate-600">Within 24 business hours (IST)</p>
            </div>
          </div>

          <div className="md:col-span-2">
            {submitted ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h2 className="mt-3 text-lg font-bold text-emerald-900">Message Received</h2>
                <p className="mt-1 text-sm text-emerald-800">
                  Thank you, {name}. Our support team will reply to {email} shortly.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700">Your Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Akshay Patel"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@business.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Message</label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help you?"
                    className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                >
                  <Send className="h-4 w-4" />
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
