'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Menu, Sparkles, X } from 'lucide-react';

export function PublicHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070913]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/30">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold tracking-tight text-white">SocialPilot AI</span>
            <span className="hidden rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-indigo-300 sm:inline-block">
              2.0
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
          <Link href="/#features" className="transition hover:text-white">
            Features
          </Link>
          <Link href="/#how-it-works" className="transition hover:text-white">
            Workflow
          </Link>
          <Link href="/pricing" className="transition hover:text-white">
            Pricing
          </Link>
          <Link href="/#faq" className="transition hover:text-white">
            FAQ
          </Link>
          <Link href="/contact" className="transition hover:text-white">
            Contact
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
          >
            Sign In
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110"
          >
            Open Studio
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-slate-300 hover:bg-white/10 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-[#070913] px-4 py-4 md:hidden">
          <div className="flex flex-col space-y-3 text-sm font-medium text-slate-300">
            <Link href="/#features" onClick={() => setOpen(false)} className="hover:text-white">
              Features
            </Link>
            <Link href="/#how-it-works" onClick={() => setOpen(false)} className="hover:text-white">
              Workflow
            </Link>
            <Link href="/pricing" onClick={() => setOpen(false)} className="hover:text-white">
              Pricing
            </Link>
            <Link href="/#faq" onClick={() => setOpen(false)} className="hover:text-white">
              FAQ
            </Link>
            <Link href="/contact" onClick={() => setOpen(false)} className="hover:text-white">
              Contact
            </Link>
            <div className="flex gap-3 border-t border-white/10 pt-3">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-xl border border-white/15 py-2 text-center text-slate-200"
              >
                Sign In
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-xl bg-indigo-600 py-2 text-center font-semibold text-white"
              >
                Studio
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
