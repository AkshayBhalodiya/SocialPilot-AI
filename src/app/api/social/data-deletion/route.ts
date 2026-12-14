import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { SocialAccount } from '@/types/database';

function parseMetaSignedRequest(signedRequest: string, appSecret: string): { user_id?: string } {
  const [encodedSig, payload] = signedRequest.split('.');
  if (!encodedSig || !payload) {
    throw new Error('Invalid signed_request format');
  }

  const sig = Buffer.from(encodedSig.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const expectedSig = crypto
    .createHmac('sha256', appSecret)
    .update(payload)
    .digest();

  if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(sig, expectedSig)) {
    throw new Error('Invalid Meta signed_request signature');
  }

  const decoded = JSON.parse(
    Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
  );
  return decoded as { user_id?: string };
}

/**
 * Meta App Review Required Endpoint:
 * Handles Facebook/Instagram User Data Deletion Callback.
 */
export async function POST(request: NextRequest) {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    return NextResponse.json(
      { success: false, error: { code: 'CONFIG_ERROR', message: 'META_APP_SECRET not configured' } },
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const signedRequest = formData.get('signed_request');
    if (typeof signedRequest !== 'string') {
      return NextResponse.json(
        { success: false, error: { code: 'INVALID_REQUEST', message: 'signed_request is required' } },
        { status: 400 }
      );
    }

    const parsed = parseMetaSignedRequest(signedRequest, appSecret);
    const confirmationCode = crypto.randomBytes(8).toString('hex');

    if (parsed.user_id) {
      const col = await getCollection<SocialAccount>('social_accounts');
      await col.updateMany(
        { account_id: String(parsed.user_id) },
        { $set: { status: 'revoked', encrypted_access_token: null } }
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return NextResponse.json({
      url: `${appUrl}/privacy?deletion_code=${confirmationCode}`,
      confirmation_code: confirmationCode,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Data deletion failed';
    return NextResponse.json(
      { success: false, error: { code: 'DELETION_ERROR', message } },
      { status: 400 }
    );
  }
}
