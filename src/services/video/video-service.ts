import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { generateImageBuffer } from '@/lib/openai/client';
import { createAdminClient } from '@/lib/supabase/admin';
import { MediaAsset, VideoScript } from '@/types/database';

const execFileAsync = promisify(execFile);

/**
 * Template-based 9:16 Vertical Reel/Video Renderer using FFmpeg.
 * Generates scene visuals (or uses provided image buffers), applies subtitle drawtext
 * / Ken Burns zoompan, encodes H.264/AAC MP4, and uploads to private Supabase Storage.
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

      // 9:16 vertical 1080x1920 H.264 segment with subtle zoom & subtitle bar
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
    const totalDuration = scenes.reduce((acc, s) => acc + Math.min(10, Math.max(2, s.duration_seconds || 4)), 0);
    const storagePath = `${params.userId}/${params.postId}/${Date.now()}.mp4`;

    const admin = createAdminClient();
    const { error: uploadError } = await admin.storage
      .from('socialpilot-media')
      .upload(storagePath, videoBuffer, {
        contentType: 'video/mp4',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Failed to upload rendered video: ${uploadError.message}`);
    }

    const { data: asset, error: dbError } = await admin
      .from('media_assets')
      .insert({
        post_id: params.postId,
        storage_path: storagePath,
        media_type: 'video',
        mime_type: 'video/mp4',
        width: 1080,
        height: 1920,
        duration_seconds: totalDuration,
      })
      .select('*')
      .single();

    if (dbError || !asset) {
      throw new Error(`Failed to save video asset record: ${dbError?.message}`);
    }

    const { data: signed } = await admin.storage
      .from('socialpilot-media')
      .createSignedUrl(storagePath, 3600);

    return {
      asset: asset as MediaAsset,
      signedUrl: signed?.signedUrl || '',
    };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
