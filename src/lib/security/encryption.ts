import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

function getEncryptionKey(): Buffer {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error('TOKEN_ENCRYPTION_KEY environment variable is not configured');
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  // Derive a deterministic 32-byte key if a passphrase was supplied
  return crypto.createHash('sha256').update(raw).digest();
}

/**
 * Encrypts a sensitive string (e.g., OAuth access token) using AES-256-GCM.
 * Format: ivHex:authTagHex:cipherHex
 */
export function encryptToken(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts an AES-256-GCM encrypted token string.
 */
export function decryptToken(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted token payload format');
  }
  const [ivHex, authTagHex, cipherHex] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(cipherHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

function getStateSecret(): string {
  const secret = process.env.OAUTH_STATE_SECRET || process.env.TOKEN_ENCRYPTION_KEY;
  if (!secret) {
    throw new Error('OAUTH_STATE_SECRET is not configured');
  }
  return secret;
}

export interface OAuthStatePayload {
  userId: string;
  businessId?: string;
  nonce: string;
  issuedAt: number;
}

/**
 * Signs an OAuth state payload with HMAC-SHA256 to prevent CSRF.
 */
export function signOAuthState(payload: Omit<OAuthStatePayload, 'nonce' | 'issuedAt'>): string {
  const fullPayload: OAuthStatePayload = {
    ...payload,
    nonce: crypto.randomBytes(16).toString('hex'),
    issuedAt: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

/**
 * Verifies an HMAC-signed OAuth state token and enforces a 15-minute expiry.
 */
export function verifyOAuthState(state: string, maxAgeMs = 15 * 60 * 1000): OAuthStatePayload {
  const [encoded, signature] = state.split('.');
  if (!encoded || !signature) {
    throw new Error('Malformed OAuth state');
  }
  const expected = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new Error('Invalid OAuth state signature');
  }

  const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthStatePayload;
  if (Date.now() - parsed.issuedAt > maxAgeMs) {
    throw new Error('OAuth state expired');
  }
  return parsed;
}

/**
 * Verifies a Razorpay webhook or payment signature using HMAC-SHA256.
 */
export function verifyHmacSha256Signature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}
