import { database } from "./database";
import { childLocalOnly } from "./childTime";
import { getPluginSettings, pluginEnabled } from "./plugins";
import type { RelatedVideo } from "./relatedVideos";
import { attachLibraryState, attachWatchedState } from "./videoRoutesSupport";

/** Which of these the profile has put aside. */
export async function dismissedFromPanel(uid: number, videoIds: readonly string[]): Promise<Set<string>> {
  if (videoIds.length === 0) return new Set();
  const placeholders = videoIds.map(() => "?").join(",");
  const rows = await database.prepare(
    `SELECT video_id FROM user_videos WHERE user_id = ? AND status = 'archived' AND video_id IN (${placeholders})`
  ).all(uid, ...videoIds) as { video_id: string }[];
  return new Set(rows.map((row) => row.video_id));
}

// Recommendations from beyond the library: the YouTube panels already stored
// for what this profile watched most recently. Nothing is fetched here. A
// video several of those panels agree on ranks above one only a single panel
// offered; anything watched, dismissed or already in the grid is left out.
export async function suggestedFromWatched(uid: number, shown: ReadonlySet<string>, limit = 24) {
  if (!pluginEnabled("related") || childLocalOnly(uid)) return [];
  const { settings } = await getPluginSettings(uid, "related");
  if (Number(settings.related_count ?? 15) <= 0) return [];
  const rows = await database.prepare(
    `SELECT vr.video_id, vr.payload FROM video_related vr
     JOIN (SELECT video_id, MAX(watched_at) AS watched_at FROM history WHERE user_id = ? GROUP BY video_id) h
       ON h.video_id = vr.video_id
     WHERE vr.user_id = ?
     ORDER BY h.watched_at DESC LIMIT 30`
  ).all(uid, uid) as { video_id: string; payload: string }[];
  const sources = new Set(rows.map((row) => row.video_id));
  const tally = new Map<string, { video: RelatedVideo; votes: number; order: number }>();
  for (const row of rows) {
    let videos: RelatedVideo[] = [];
    try {
      const parsed = JSON.parse(row.payload);
      videos = Array.isArray(parsed?.videos) ? parsed.videos : [];
    } catch { continue; }
    for (const video of videos) {
      if (!video?.videoId || sources.has(video.videoId) || shown.has(video.videoId)) continue;
      const hit = tally.get(video.videoId);
      if (hit) hit.votes++;
      else tally.set(video.videoId, { video, votes: 1, order: tally.size });
    }
  }
  const ranked = [...tally.values()].sort((a, b) => b.votes - a.votes || a.order - b.order).map((entry) => entry.video);
  if (ranked.length === 0) return [];
  const ids = ranked.map((video) => video.videoId);
  const watched = new Set((await attachWatchedState(uid, ranked, (video) => video.videoId)).filter((video) => video.watched === 1).map((video) => video.videoId));
  const dismissed = await dismissedFromPanel(uid, ids);
  const chosen = ranked.filter((video) => !watched.has(video.videoId) && !dismissed.has(video.videoId)).slice(0, limit);
  return attachLibraryState(uid, await attachWatchedState(uid, chosen, (video) => video.videoId));
}
