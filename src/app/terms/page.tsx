import { PublicFooter } from '@/components/marketing/PublicFooter';
import { PublicHeader } from '@/components/marketing/PublicHeader';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <PublicHeader />

      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Terms of Service</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 14, 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-700">
          <section>
            <h2 className="text-base font-bold text-slate-900">1. Human Approval Responsibility</h2>
            <p className="mt-2">
              SocialPilot AI assists in researching topics and drafting social media content. Every
              post requires your explicit human approval before scheduling or publishing. You are
              solely responsible for reviewing and approving content published to your connected
              accounts.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">2. Platform Compliance</h2>
            <p className="mt-2">
              Users must comply with Meta Platform Terms, Instagram Community Guidelines, and
              applicable advertising and copyright laws. Direct Instagram publishing requires an
              eligible Instagram Professional account linked to a Facebook Page.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">3. Subscriptions &amp; Billing</h2>
            <p className="mt-2">
              Paid subscriptions are billed in INR via Razorpay. Plan quotas apply per monthly
              billing cycle and may be upgraded or cancelled at any time.
            </p>
          </section>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
