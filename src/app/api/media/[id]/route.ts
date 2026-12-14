import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getCollection } from '@/lib/db/mongodb';
import { readMediaFromGridFS, verifySignedMediaToken } from '@/lib/media/storage';
import { ContentPost, MediaAsset } from '@/types/database';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const exp = request.nextUrl.searchParams.get('exp');
  const sig = request.nextUrl.searchParams.get('sig');

  const hasValidSig = verifySignedMediaToken(id, exp, sig);

  const assetsCol = await getCollection<MediaAsset>('media_assets');
  const asset = await assetsCol.findOne({ id });
  if (!asset) {
    return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'Media not found' } }, { status: 404 });
  }

  if (!hasValidSig) {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } }, { status: 401 });
    }
    const postsCol = await getCollection<ContentPost>('content_posts');
    const post = await postsCol.findOne({ id: asset.post_id, user_id: user.id });
    if (!post) {
      return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }, { status: 403 });
    }
  }

  const { buffer, contentType } = await readMediaFromGridFS(asset.storage_path);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=1800',
    },
  });
}
