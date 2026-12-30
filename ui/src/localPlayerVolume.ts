export interface VolumeControlledMedia {
  volume: number;
}

/**
 * Keep the media element aligned with the volume owned by the custom player.
 * Some browsers or media pipelines can change HTMLMediaElement.volume while
 * seeking or switching buffered media without moving a custom range input.
 */
export function enforceLocalPlayerVolume(media: VolumeControlledMedia, desiredVolume: number): boolean {
  const volume = Math.min(1, Math.max(0, desiredVolume));
  if (Math.abs(media.volume - volume) < 0.001) return false;
  media.volume = volume;
  return true;
}

const WHEEL_STEP_PX = 60;
const WHEEL_GESTURE_GAP_MS = 250;

/**
 * Turns wheel events into volume steps: one per mouse-wheel notch, and one per
 * short stretch of a trackpad swipe, which arrives as many small deltas.
 * Returns 1 (louder, wheel up), -1 (quieter) or 0 (not enough movement yet).
 */
export function createWheelStepper(): (event: Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode" | "timeStamp">) => -1 | 0 | 1 {
  let travelled = 0;
  let lastAt = 0;
  return ({ deltaX, deltaY, deltaMode, timeStamp }) => {
    if (Math.abs(deltaY) <= Math.abs(deltaX)) return 0;
    // Firefox reports notches in lines, not pixels.
    const delta = deltaMode === 0 ? deltaY : deltaY * 40;
    if (timeStamp - lastAt > WHEEL_GESTURE_GAP_MS || Math.sign(delta) !== Math.sign(travelled)) travelled = 0;
    lastAt = timeStamp;
    travelled += delta;
    if (Math.abs(travelled) < WHEEL_STEP_PX) return 0;
    const direction = travelled < 0 ? 1 : -1;
    travelled = 0;
    return direction;
  };
}
