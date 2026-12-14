import { PublicFooter } from '@/components/marketing/PublicFooter';
import { PublicHeader } from '@/components/marketing/PublicHeader';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <PublicHeader />

      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Privacy Policy</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 14, 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-700">
          <section>
            <h2 className="text-base font-bold text-slate-900">1. Information We Collect</h2>
            <p className="mt-2">
              SocialPilot AI collects account registration details (name, email, timezone), business
              profile details you provide, and OAuth tokens for Instagram Professional and Facebook
              Pages that you explicitly connect.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">
              2. Data Isolation &amp; Encryption
            </h2>
            <p className="mt-2">
              All customer data is isolated per user via PostgreSQL Row Level Security (RLS). Meta
              OAuth access tokens are encrypted at rest using AES-256-GCM and are never exposed to
              browser clients. Generated media assets are stored in private storage buckets accessed
              via short-lived signed URLs.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">
              3. Meta Platform Data &amp; Revocation
            </h2>
            <p className="mt-2">
              We use Meta Graph API permissions solely to publish content you explicitly approve and
              to fetch post performance insights for your analytics dashboard. You may disconnect any
              connected social account at any time from the Social Accounts page, which immediately
              clears the stored token.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">4. Contact</h2>
            <p className="mt-2">
              For privacy or data-deletion requests, please reach out via our Contact page.
            </p>
          </section>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
