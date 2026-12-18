import { describe, expect, test } from "bun:test";
import { feedVisibilityWhere } from "./feedQuery";

describe("the main feed seen through one channel", () => {
  test("narrows to that channel and keeps every other rule of the feed", () => {
    const whole = feedVisibilityWhere({}, 1);
    const narrowed = feedVisibilityWhere({ feed_channel: "UCabc" }, 1);
    expect(narrowed.where).toContain("v.channel_id = ?");
    expect(narrowed.params).toContain("UCabc");
    expect(narrowed.where.filter((clause) => clause !== "v.channel_id = ?")).toEqual(whole.where);
  });

  test("is left alone when no channel is asked for", () => {
    expect(feedVisibilityWhere({}, 1).where).not.toContain("v.channel_id = ?");
  });
});

describe("a video nobody can open is not offered", () => {
  test("deleted and private are the same fact to a reader", () => {
    // The action paths already required both — downloads, streaming, the direct
    // player all check `is_private = 0 AND is_unavailable = 0`. Only the lists
    // that show videos asked for one of them, so a video whose uploader made it
    // private sat in the feed for good: unplayable, and re-offered every visit.
    const { where } = feedVisibilityWhere({}, 1);
    const sql = where.join(" AND ");
    expect(sql.includes("COALESCE(v.is_unavailable, 0) = 0")).toBe(true);
    expect(sql.includes("COALESCE(v.is_private, 0) = 0")).toBe(true);
  });

  test("and it holds when hidden videos are asked for too", () => {
    // Cleanup's "also match videos hidden from the feed" widens the status
    // conditions; it must not widen this one back.
    const { where } = feedVisibilityWhere({}, 1, { includeHidden: true });
    const sql = where.join(" AND ");
    expect(sql.includes("COALESCE(v.is_private, 0) = 0")).toBe(true);
  });
});
