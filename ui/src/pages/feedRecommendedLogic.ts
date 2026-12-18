const LEAD_MIN_COLUMNS = 4;

/**
 * How many tiles the recommendations of the main page show.
 *
 * From four columns up the first tile is two columns wide and two rows tall,
 * and the others fill the two rows beside it exactly. In three columns it would
 * take two thirds of the page and push the feed off the screen, so they show
 * one plain row; one or two columns show two.
 */
export function recommendedTileCount(columns: number): number {
  const safeColumns = Math.max(1, Math.floor(columns));
  if (safeColumns >= LEAD_MIN_COLUMNS) return 1 + 2 * (safeColumns - 2);
  return safeColumns === 3 ? 3 : safeColumns * 2;
}

/** A lead tile needs its two rows filled; with fewer tiles the block is one plain row. */
export function recommendedHasLead(columns: number, available: number): boolean {
  return columns >= LEAD_MIN_COLUMNS && available >= recommendedTileCount(columns);
}

export interface RecommendedTile<T> {
  video: T;
  /** Not in the library yet: opening it imports it, as from the related panel. */
  suggested: boolean;
}

/**
 * What was found beyond the subscriptions leads, since the feed below already
 * holds what the subscriptions brought; the ranked library fills what is left.
 */
export function pickRecommended<T extends { video_id: string }>(suggested: readonly T[], ranked: readonly T[], columns: number): RecommendedTile<T>[] {
  const seen = new Set<string>();
  const tiles: RecommendedTile<T>[] = [];
  for (const [list, isSuggested] of [[suggested, true], [ranked, false]] as const) {
    for (const video of list) {
      if (seen.has(video.video_id)) continue;
      seen.add(video.video_id);
      tiles.push({ video, suggested: isSuggested });
    }
  }
  const full = recommendedTileCount(columns);
  if (tiles.length >= full) return tiles.slice(0, full);
  // Not enough for two rows: keep whole rows only, so the block never ends in a ragged one.
  const safeColumns = Math.max(1, Math.floor(columns));
  return tiles.slice(0, Math.min(tiles.length, safeColumns));
}
