import { describe, expect, test } from "bun:test";
import { createWheelStepper, enforceLocalPlayerVolume } from "./localPlayerVolume";

describe("local player volume ownership", () => {
  test("restores the slider volume after an out-of-band media change", () => {
    const media = { volume: 1 };

    expect(enforceLocalPlayerVolume(media, 0.25)).toBe(true);
    expect(media.volume).toBe(0.25);
  });

  test("does not rewrite an already synchronized media element", () => {
    const media = { volume: 0.3 };

    expect(enforceLocalPlayerVolume(media, 0.3)).toBe(false);
    expect(media.volume).toBe(0.3);
  });

  test("clamps persisted values to the media element range", () => {
    const media = { volume: 0.5 };

    enforceLocalPlayerVolume(media, 2);
    expect(media.volume).toBe(1);
    enforceLocalPlayerVolume(media, -1);
    expect(media.volume).toBe(0);
  });
});

describe("wheel volume steps", () => {
  const wheel = (deltaY: number, timeStamp: number, extra = {}) => ({ deltaX: 0, deltaY, deltaMode: 0, timeStamp, ...extra });

  test("one mouse-wheel notch is one step, up is louder", () => {
    const step = createWheelStepper();
    expect(step(wheel(-100, 1000))).toBe(1);
    expect(step(wheel(100, 1050))).toBe(-1);
    expect(step(wheel(-3, 1100, { deltaMode: 1 }))).toBe(1);
  });

  test("small trackpad deltas add up, and a pause or a sideways swipe does not count", () => {
    const step = createWheelStepper();
    expect([1000, 1016, 1032].map((at) => step(wheel(-20, at)))).toEqual([0, 0, 1]);
    expect(step(wheel(-40, 1048))).toBe(0);
    expect(step(wheel(-40, 2000))).toBe(0);
    expect(step(wheel(-30, 2016, { deltaX: 90 }))).toBe(0);
  });
});
