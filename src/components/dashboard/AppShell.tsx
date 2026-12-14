'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  CalendarDays,
  CalendarHeart,
  CheckCircle2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Share2,
  Sparkles,
  Swords,
  Wand2,
  X,
  Zap,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/autopilot', label: 'Daily Autopilot', icon: Zap },
      { href: '/business', label: 'Business Profile', icon: Briefcase },
    ],
  },
  {
    title: 'AI & Content',
    items: [
      { href: '/research', label: 'AI Research', icon: Search },
      { href: '/competitors', label: 'Competitors', icon: Swords },
      { href: '/festivals', label: 'Festivals', icon: CalendarHeart },
      { href: '/content-studio', label: 'Content Studio', icon: Wand2 },
      { href: '/approvals', label: 'Approval Center', icon: CheckCircle2 },
    ],
  },
  {
    title: 'Publishing',
    items: [
      { href: '/calendar', label: 'Content Calendar', icon: CalendarDays },
      { href: '/social-accounts', label: 'Social Accounts', icon: Share2 },
      { href: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Account',
    items: [
      { href: '/billing', label: 'Billing', icon: CreditCard },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [businesses, setBusinesses] = useState<{ id: string; name: string }[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string>('');

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('socialpilot_active_business_id') : '';
    if (saved) setActiveBusinessId(saved);

    fetch('/api/businesses')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.businesses)) {
          setBusinesses(d.businesses);
        }
      })
      .catch(() => {});
  }, []);

  function handleBusinessSwitch(id: string) {
    setActiveBusinessId(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem('socialpilot_active_business_id', id);
      window.dispatchEvent(new CustomEvent('socialpilot:business-changed', { detail: id }));
    }
  }

  useEffect(() => {
    let active = true;
    fetch('/api/posts?status=pending_approval')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.success && Array.isArray(d.posts)) {
          setPendingCount(d.posts.length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  const activeItem = ALL_ITEMS.find(
    (i) => pathname === i.href || pathname.startsWith(`${i.href}/`)
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#080B14] text-slate-100">
      <div className="overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">SocialPilot AI</p>
              <p className="text-[10px] font-medium text-indigo-300/80">AI Marketing Studio</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-3.5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.title}
              </p>
              <nav className="mt-1.5 space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                        active
                          ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span className="flex-1">{item.label}</span>
                      {item.href === '/approvals' && pendingCount > 0 && (
                        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                          {pendingCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0 text-slate-400" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/10 lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64">{sidebarContent}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              {activeItem && <activeItem.icon className="h-4 w-4 text-indigo-600" />}
              <span className="text-sm font-semibold text-slate-900">
                {activeItem?.label || 'SocialPilot AI'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {businesses.length > 0 && (
              <select
                value={activeBusinessId}
                onChange={(e) => handleBusinessSwitch(e.target.value)}
                aria-label="Switch client business"
                className="hidden rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 sm:block"
              >
                <option value="">All Clients / Businesses</option>
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
            {pendingCount > 0 && (
              <Link
                href="/approvals"
                className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                {pendingCount} Pending Approval
              </Link>
            )}
            <Link
              href="/content-studio"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" />
              New Post
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
