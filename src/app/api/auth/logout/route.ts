import { SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { jsonSuccess } from '@/lib/security/api-response';

export async function POST() {
  const response = jsonSuccess({ logged_out: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
  });
  return response;
}
