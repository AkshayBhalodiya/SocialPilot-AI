import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-slate-100">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white">
        <Sparkles className="h-6 w-6" />
      </div>
      <p className="mt-6 text-xs font-bold uppercase tracking-widest text-indigo-400">404</p>
      <h1 className="mt-2 text-3xl font-extrabold text-white">Page Not Found</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-400">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>
    </div>
  );
}
