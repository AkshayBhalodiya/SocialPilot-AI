'use client';

import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Save, Send } from 'lucide-react';
import { AppShell } from '@/components/dashboard/AppShell';

export default function SettingsPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [emailEnabled, setEmailEnabled] = useState(true);
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [notifyPending, setNotifyPending] = useState(true);
  const [notifyFailure, setNotifyFailure] = useState(true);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);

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

    fetch('/api/notifications')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.settings) {
          setEmailEnabled(Boolean(d.settings.email_enabled));
          setWhatsappEnabled(Boolean(d.settings.whatsapp_enabled));
          setWhatsappNumber(d.settings.whatsapp_number || '');
          setNotifyPending(Boolean(d.settings.notify_on_pending_approval));
          setNotifyFailure(Boolean(d.settings.notify_on_publish_failure));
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

  async function handleSaveNotifications(e: React.FormEvent) {
    e.preventDefault();
    setNotifMsg(null);
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email_enabled: emailEnabled,
        email_address: email,
        whatsapp_enabled: whatsappEnabled,
        whatsapp_number: whatsappNumber,
        notify_on_pending_approval: notifyPending,
        notify_on_publish_failure: notifyFailure,
      }),
    });
    const data = await res.json();
    if (data.success) {
      setNotifMsg('Notification preferences saved.');
    }
  }

  async function handleTestNotification() {
    setNotifMsg(null);
    const res = await fetch('/api/notifications', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      setNotifMsg(
        `Test triggered (Email sent: ${data.result?.emailSent ? 'Yes' : 'Skipped/No Key'}, WhatsApp sent: ${data.result?.whatsappSent ? 'Yes' : 'Skipped/No Key'}).`
      );
    }
  }

  const initials = (fullName || email || 'SP').slice(0, 2).toUpperCase();

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your profile, timezone, and approval/failure alert channels.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs"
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

        <form
          onSubmit={handleSaveNotifications}
          className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
            <Bell className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              Approval &amp; Failure Notifications
            </h2>
          </div>

          <label className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-800">
            <span>Email Alerts ({email || 'Account Email'})</span>
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
          </label>

          <div className="space-y-2 rounded-xl bg-slate-50 p-4">
            <label className="flex items-center justify-between text-xs font-semibold text-slate-800">
              <span>WhatsApp Alerts (Cloud API)</span>
              <input
                type="checkbox"
                checked={whatsappEnabled}
                onChange={(e) => setWhatsappEnabled(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
            <input
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+91 9876543210"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-2 text-xs text-slate-700">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={notifyPending}
                onChange={(e) => setNotifyPending(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              Notify when new AI posts enter Approval Center
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={notifyFailure}
                onChange={(e) => setNotifyFailure(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              Notify immediately if a scheduled publish fails
            </label>
          </div>

          {notifMsg && <p className="text-xs font-medium text-indigo-700">{notifMsg}</p>}

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-600"
            >
              <Save className="h-3.5 w-3.5" />
              Save Alerts
            </button>
            <button
              type="button"
              onClick={handleTestNotification}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send Test Alert
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
