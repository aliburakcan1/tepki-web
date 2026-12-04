import { BlobSource, BufferTarget, Conversion, Input, MP4, Mp4OutputFormat, Output, Quality } from 'mediabunny';
import { isStickerDuration } from './sticker-duration';

export type StickerErrorCode = 'error' | 'durationError' | 'noAudio' | 'unsupported' | 'tooLarge';

export class StickerError extends Error {
  constructor(public readonly code: StickerErrorCode) {
    super(code);
  }
}

const MAX_SOURCE_BYTES = 40 * 1024 * 1024;
const MAX_EDGE = 4096;

export async function fetchStickerSource(tweetId: string, signal: AbortSignal): Promise<Blob> {
  const response = await fetch(`/api/download?id=${encodeURIComponent(tweetId)}`, { signal });
  if (!response.ok || !response.body) throw new StickerError('error');
  const size = Number(response.headers.get('content-length'));
  if (Number.isFinite(size) && size > MAX_SOURCE_BYTES) {
    await response.body.cancel();
    throw new StickerError('tooLarge');
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_SOURCE_BYTES) {
        await reader.cancel();
        throw new StickerError('tooLarge');
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  if (!total) throw new StickerError('error');
  return new Blob(chunks, { type: 'video/mp4' });
}

export interface StickerSourceInfo {
  width: number;
  height: number;
}

export async function inspectStickerSource(blob: Blob): Promise<StickerSourceInfo> {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4] });
  try {
    const [duration, video, audio] = await Promise.all([
      input.computeDuration(), input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack(),
    ]);
    if (!isStickerDuration(duration)) throw new StickerError('durationError');
    if (!video) throw new StickerError('error');
    if (!audio) throw new StickerError('noAudio');
    const [width, height] = await Promise.all([video.getDisplayWidth(), video.getDisplayHeight()]);
    if (!width || !height || width > MAX_EDGE || height > MAX_EDGE) throw new StickerError('tooLarge');
    return { width, height };
  } finally {
    input.dispose();
  }
}

export async function createSoundSticker(
  blob: Blob,
  info: StickerSourceInfo,
  position: number,
  signal: AbortSignal,
  onProgress: (progress: number) => void,
): Promise<Blob> {
  signal.throwIfAborted();
  const input = new Input({ source: new BlobSource(blob), formats: [MP4] });
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const side = Math.min(info.width, info.height);
  const size = Math.floor(Math.min(side, 512) / 2) * 2;
  if (size < 2) throw new StickerError('error');
  const fraction = Math.max(0, Math.min(1, position / 100));
  const crop = {
    left: Math.round((info.width - side) * (info.width > info.height ? fraction : 0)),
    top: Math.round((info.height - side) * (info.height > info.width ? fraction : 0)),
    width: side,
    height: side,
  };
  let conversion: Conversion | undefined;
  const cancel = () => {
    if (conversion) void conversion.cancel().catch(error => console.error('Sticker cancellation failed', error));
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    conversion = await Conversion.init({
      input,
      output,
      tracks: 'primary',
      video: { codec: 'avc', crop, width: size, height: size, fit: 'fill', quality: new Quality('medium') },
      audio: { codec: 'aac' },
      tags: {},
      showWarnings: false,
    });
    signal.throwIfAborted();
    if (!conversion.isValid || !conversion.utilizedTracks.some(track => track.isVideoTrack())
      || !conversion.utilizedTracks.some(track => track.isAudioTrack())) {
      throw new StickerError('unsupported');
    }
    conversion.onProgress = onProgress;
    await conversion.execute();
    signal.throwIfAborted();
    if (!target.buffer?.byteLength) throw new StickerError('error');
    const result = new Blob([target.buffer], { type: 'video/mp4' });
    await inspectStickerSource(result);
    return result;
  } finally {
    signal.removeEventListener('abort', cancel);
    if (signal.aborted && conversion && conversion.state !== 'done' && conversion.state !== 'canceled') {
      await conversion.cancel();
    }
    input.dispose();
  }
}
