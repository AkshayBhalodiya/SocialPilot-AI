'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';

export default function SettingsPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch('/api/profile')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.profile) {
          setFullName(d.profile.full_name || '');
          setEmail(d.profile.email || '');
          setTimezone(d.profile.timezone || 'Asia/Kolkata');
        }
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, timezone }),
      });
      const data = await res.json();
      if (data.success) setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  const initials = (fullName || email || 'SP').slice(0, 2).toUpperCase();

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your profile and default scheduling timezone.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="mt-6 max-w-xl space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-sm font-bold text-white">
            {initials}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{fullName || 'Workspace Owner'}</p>
            <p className="text-xs text-slate-500">{email || 'Loading...'}</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Email</label>
          <input
            disabled
            value={email}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Full Name</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Default Timezone</label>
          <select
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="UTC">UTC</option>
            <option value="America/New_York">America/New_York (EST)</option>
            <option value="Europe/London">Europe/London (GMT)</option>
            <option value="Asia/Dubai">Asia/Dubai (GST)</option>
          </select>
        </div>

        {saved && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
            <CheckCircle2 className="h-4 w-4" />
            Settings saved successfully.
          </p>
        )}

        <div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
