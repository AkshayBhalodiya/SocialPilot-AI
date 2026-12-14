import { jsonSuccess } from '@/lib/security/api-response';

export async function GET() {
  return jsonSuccess({
    status: 'ok',
    service: 'socialpilot-ai',
    timestamp: new Date().toISOString(),
  });
}
