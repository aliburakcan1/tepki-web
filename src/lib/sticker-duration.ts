export function isStickerDuration(duration: unknown): duration is number {
  return typeof duration === 'number' && Number.isFinite(duration) && duration > 0 && duration <= 5;
}
