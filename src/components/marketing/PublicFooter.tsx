import Link from 'next/link';
import { ShieldCheck, Sparkles } from 'lucide-react';

export function PublicFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#070913] text-slate-400">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="flex items-center gap-2.5 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-md shadow-indigo-500/20">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="font-bold tracking-tight">SocialPilot AI</span>
            </Link>
            <p className="mt-3.5 text-xs leading-relaxed text-slate-400">
              AI-powered social media research, content creation, and multi-platform scheduling —
              with mandatory human approval before every publish.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              100% Human-Approved
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">Product</h3>
            <ul className="mt-3.5 space-y-2.5 text-xs">
              <li>
                <Link href="/#features" className="transition hover:text-white">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="transition hover:text-white">
                  Workflow
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="transition hover:text-white">
                  Pricing Plans
                </Link>
              </li>
              <li>
                <Link href="/approvals" className="transition hover:text-white">
                  Approval Center
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Workspace
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-xs">
              <li>
                <Link href="/login" className="transition hover:text-white">
                  Sign In / Sign Up
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition hover:text-white">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/content-studio" className="transition hover:text-white">
                  Content Studio
                </Link>
              </li>
              <li>
                <Link href="/calendar" className="transition hover:text-white">
                  Content Calendar
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Legal &amp; Support
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-xs">
              <li>
                <Link href="/privacy" className="transition hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="transition hover:text-white">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition hover:text-white">
                  Contact &amp; Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} SocialPilot AI. All rights reserved.</p>
          <p>Instagram • Facebook • LinkedIn • YouTube Shorts</p>
        </div>
      </div>
    </footer>
  );
}
