import { beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import {
  decryptToken,
  encryptToken,
  signOAuthState,
  verifyHmacSha256Signature,
  verifyOAuthState,
} from '@/lib/security/encryption';
import { checkRateLimit } from '@/lib/security/rate-limit';

describe('Security Utilities', () => {
  beforeAll(() => {
    process.env.TOKEN_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.OAUTH_STATE_SECRET = 'test-oauth-state-secret';
  });

  it('encrypts and decrypts social access tokens with AES-256-GCM', () => {
    const rawToken = 'EAABsbCS1iHgBA...sample-meta-token';
    const encrypted = encryptToken(rawToken);
    expect(encrypted).not.toBe(rawToken);
    expect(encrypted.split(':')).toHaveLength(3);
    expect(decryptToken(encrypted)).toBe(rawToken);
  });

  it('signs and verifies OAuth state and rejects tampered payloads', () => {
    const state = signOAuthState({ userId: 'user-123', businessId: 'biz-456' });
    const verified = verifyOAuthState(state);
    expect(verified.userId).toBe('user-123');
    expect(verified.businessId).toBe('biz-456');

    const [encoded, sig] = state.split('.');
    const tampered = `${encoded}.invalid-${sig}`;
    expect(() => verifyOAuthState(tampered)).toThrow();
  });

  it('verifies Razorpay webhook HMAC-SHA256 signatures', () => {
    const secret = 'rzp_webhook_secret';
    const payload = JSON.stringify({ event: 'payment.captured' });
    const validSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    expect(verifyHmacSha256Signature(payload, validSig, secret)).toBe(true);
    expect(verifyHmacSha256Signature(payload, 'bad_signature', secret)).toBe(false);
  });

  it('enforces per-user sliding-window rate limits', () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit(key, 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
  });
});
