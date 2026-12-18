import { describe, expect, test } from "bun:test";
import { pickRecommended, recommendedHasLead, recommendedTileCount } from "./feedRecommendedLogic";

const videos = (prefix: string, count: number) => Array.from({ length: count }, (_, index) => ({ video_id: `${prefix}${index}` }));

describe("recommendations on the main page", () => {
  test("fill two rows beside a lead tile that takes two columns and two rows", () => {
    expect(recommendedTileCount(5)).toBe(7);
    expect(recommendedTileCount(7)).toBe(11);
    expect(recommendedTileCount(4)).toBe(5);
    expect(recommendedHasLead(4, 5)).toBe(true);
  });

  test("show two plain rows where a lead tile has no room", () => {
    expect(recommendedTileCount(2)).toBe(4);
    expect(recommendedTileCount(1)).toBe(2);
    expect(recommendedHasLead(2, 10)).toBe(false);
  });

  test("show one plain row in three columns, where a lead tile would fill the screen", () => {
    expect(recommendedTileCount(3)).toBe(3);
    expect(recommendedHasLead(3, 10)).toBe(false);
    expect(pickRecommended([], videos("r", 10), 3).length).toBe(3);
  });

  test("lead with what was found beyond the subscriptions, then the ranked library, without repeats", () => {
    const picked = pickRecommended([{ video_id: "s0" }, { video_id: "s1" }], [{ video_id: "s1" }, ...videos("r", 10)], 5);
    expect(picked.map((tile) => tile.video.video_id)).toEqual(["s0", "s1", "r0", "r1", "r2", "r3", "r4"]);
    expect(picked.map((tile) => tile.suggested)).toEqual([true, true, false, false, false, false, false]);
  });

  test("fall back to one whole row when there is too little for the lead tile", () => {
    const picked = pickRecommended([], videos("r", 6), 5);
    expect(picked.length).toBe(5);
    expect(recommendedHasLead(5, picked.length)).toBe(false);
    expect(pickRecommended([], videos("r", 3), 5).length).toBe(3);
    expect(pickRecommended([], [], 5)).toEqual([]);
  });
});
