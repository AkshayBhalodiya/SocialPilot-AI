import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/mongodb';

export async function GET() {
  let dbStatus: 'connected' | 'unconfigured' | 'error' = 'unconfigured';
  let dbLatencyMs: number | null = null;

  if (process.env.MONGODB_URI) {
    const start = Date.now();
    try {
      const db = await getDb();
      await db.command({ ping: 1 });
      dbStatus = 'connected';
      dbLatencyMs = Date.now() - start;
    } catch {
      dbStatus = 'error';
    }
  }

  const healthy = dbStatus !== 'error';

  return NextResponse.json(
    {
      success: healthy,
      status: healthy ? 'ok' : 'degraded',
      service: 'socialpilot-ai',
      database: dbStatus,
      db_latency_ms: dbLatencyMs,
      integrations: {
        mongodb: Boolean(process.env.MONGODB_URI),
        gemini: Boolean(process.env.GEMINI_API_KEY),
        openai: Boolean(process.env.OPENAI_API_KEY),
        search: Boolean(process.env.SEARCH_API_KEY),
        meta: Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET),
        razorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        inngest: Boolean(process.env.INNGEST_EVENT_KEY),
      },
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
