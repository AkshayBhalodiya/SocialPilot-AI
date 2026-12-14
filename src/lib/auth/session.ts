import { jwtVerify, SignJWT } from 'jose';
import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'socialpilot_session';

export interface SessionUser {
  id: string;
  email: string;
  full_name?: string;
}

function getJwtSecretKey(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    process.env.TOKEN_ENCRYPTION_KEY ||
    process.env.OAUTH_STATE_SECRET;

  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be configured in production');
    }
    return new TextEncoder().encode('dev-fallback-jwt-secret-change-in-production');
  }

  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return await new SignJWT({
    email: user.email,
    full_name: user.full_name || '',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (!payload.sub || typeof payload.email !== 'string') {
      return null;
    }
    return {
      id: payload.sub,
      email: payload.email,
      full_name: typeof payload.full_name === 'string' ? payload.full_name : undefined,
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedUser(): Promise<{ user: SessionUser | null }> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return { user: null };
  }
  const user = await verifySessionToken(token);
  return { user };
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  };
}
