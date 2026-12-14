import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { getCollection } from '@/lib/db/mongodb';
import { createSignedMediaUrl, uploadMediaToGridFS } from '@/lib/media/storage';
import { generateImageBuffer } from '@/lib/openai/client';
import { MediaAsset, VideoScript } from '@/types/database';

const execFileAsync = promisify(execFile);

/**
 * Template-based 9:16 Vertical Reel/Video Renderer using FFmpeg + MongoDB GridFS.
 */
export async function renderAndStoreReelVideo(params: {
  userId: string;
  postId: string;
  script: VideoScript;
  brandName: string;
}): Promise<{ asset: MediaAsset; signedUrl: string }> {
  const ffmpegBin = process.env.FFMPEG_PATH || 'ffmpeg';
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'socialpilot-reel-'));

  try {
    const scenes = params.script.scenes.slice(0, 4);
    if (scenes.length === 0) {
      throw new Error('Video script must contain at least 1 scene');
    }

    const segmentPaths: string[] = [];

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const duration = Math.min(10, Math.max(2, scene.duration_seconds || 4));
      const { buffer } = await generateImageBuffer(
        `${scene.visual_prompt}. Clean vertical composition, no embedded text.`,
        '1024x1536'
      );

      const imgPath = path.join(workDir, `scene_${i}.png`);
      const segPath = path.join(workDir, `seg_${i}.mp4`);
      await fs.writeFile(imgPath, buffer);

      const safeSubtitle = (scene.subtitle_text || params.brandName)
        .replace(/[:'\\]/g, '')
        .slice(0, 70);

      const vf = [
        'scale=1080:1920:force_original_aspect_ratio=increase',
        'crop=1080:1920',
        `drawtext=text='${safeSubtitle}':fontcolor=white:fontsize=44:box=1:boxcolor=black@0.55:boxborderw=16:x=(w-text_w)/2:y=h-280`,
      ].join(',');

      await execFileAsync(ffmpegBin, [
        '-y',
        '-loop',
        '1',
        '-i',
        imgPath,
        '-t',
        String(duration),
        '-vf',
        vf,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-r',
        '30',
        segPath,
      ]);

      segmentPaths.push(segPath);
    }

    const concatListPath = path.join(workDir, 'concat.txt');
    await fs.writeFile(
      concatListPath,
      segmentPaths.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n')
    );

    const outputPath = path.join(workDir, 'final_reel.mp4');
    await execFileAsync(ffmpegBin, [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c:v',
      'libx264',
      '-movflags',
      '+faststart',
      '-pix_fmt',
      'yuv420p',
      outputPath,
    ]);

    const videoBuffer = await fs.readFile(outputPath);
    const totalDuration = scenes.reduce(
      (acc, s) => acc + Math.min(10, Math.max(2, s.duration_seconds || 4)),
      0
    );

    const gridFsId = await uploadMediaToGridFS({
      buffer: videoBuffer,
      filename: `${params.userId}_${params.postId}_${Date.now()}.mp4`,
      mimeType: 'video/mp4',
      metadata: { userId: params.userId, postId: params.postId },
    });

    const asset: MediaAsset = {
      id: crypto.randomUUID(),
      post_id: params.postId,
      storage_path: gridFsId,
      media_type: 'video',
      mime_type: 'video/mp4',
      width: 1080,
      height: 1920,
      duration_seconds: totalDuration,
      created_at: new Date().toISOString(),
    };

    const mediaAssets = await getCollection<MediaAsset>('media_assets');
    await mediaAssets.insertOne({ ...asset });

    const signedUrl = createSignedMediaUrl(asset.id, 3600);
    return { asset, signedUrl };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
