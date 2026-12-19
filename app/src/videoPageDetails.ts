import type { VideoInfo } from "./youtube";
import { decodeHtmlEntities } from "./htmlEntities";

/**
 * What YouTube still says about a video while it refuses the player.
 *
 * The bot check withholds `ytInitialPlayerResponse`, where title, channel and
 * length are normally read. The watch page around it is served whole, and the
 * embed page previews the video to any site that embeds it. Between them they
 * describe the video well enough to open it: playback runs in the reader's own
 * browser, so it was only ever the description that was missing.
 */

/** What the embed page previews: the uploader's own title, length and owner. */
export interface EmbedPreview {
  title: string | null;
  durationSeconds: number | null;
  channelId: string | null;
  playableInEmbed: boolean | null;
}

const CHANNEL_ID = /UC[\w-]{22}/;

function text(node: any): string {
  const value = node?.simpleText ?? node?.content
    ?? (Array.isArray(node?.runs) ? node.runs.map((run: any) => run?.text ?? "").join("") : "");
  return typeof value === "string" ? decodeHtmlEntities(value).trim() : "";
}

export function parseEmbedPreview(html: string): EmbedPreview | null {
  const encoded = html.match(/"embedded_player_response":("(?:[^"\\]|\\.)*")/)?.[1];
  if (!encoded) return null;
  let response: any;
  try { response = JSON.parse(JSON.parse(encoded)); } catch { return null; }
  const preview = response?.embedPreview?.thumbnailPreviewRenderer;
  if (!preview) return null;
  const seconds = Number(preview.videoDurationSeconds);
  const playable = response?.previewPlayabilityStatus?.playableInEmbed;
  return {
    title: text(preview.title) || null,
    durationSeconds: Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : null,
    channelId: JSON.stringify(preview.videoDetails ?? null).match(CHANNEL_ID)?.[0] ?? null,
    playableInEmbed: typeof playable === "boolean" ? playable : null,
  };
}

const monthNames = new Map<string, Map<string, number>>();

/** Month names as a date in this language writes them, short and long. */
function monthsIn(language: string): Map<string, number> {
  const known = monthNames.get(language);
  if (known) return known;
  const months = new Map<string, number>();
  for (const style of ["short", "long"] as const) {
    const format = new Intl.DateTimeFormat(language, { day: "numeric", month: style, year: "numeric", timeZone: "UTC" });
    for (let month = 0; month < 12; month++) {
      const name = format.formatToParts(new Date(Date.UTC(2026, month, 15))).find((part) => part.type === "month")?.value;
      if (name) months.set(name.toLocaleLowerCase(language).replace(/\./g, ""), month + 1);
    }
  }
  monthNames.set(language, months);
  return months;
}

/** The day under a watch page's title, as YYYY-MM-DD; null when it is not one. */
export function parseWatchPageDate(value: string, language: string): string | null {
  const numbers = (value.match(/\d+/g) ?? []).map(Number);
  const yearAt = numbers.findIndex((number) => number >= 2005 && number < 2100);
  if (yearAt < 0) return null;
  const others = numbers.filter((_, index) => index !== yearAt);
  let month: number | undefined;
  let day: number | undefined;
  if (others.length === 1) {
    day = others[0];
    const months = monthsIn(language);
    month = (value.toLocaleLowerCase(language).match(/\p{L}+/gu) ?? []).map((word) => months.get(word)).find(Boolean);
  } else if (others.length === 2) {
    // All digits: the year leads (2026/12/18) or closes (18.12.2026).
    [month, day] = yearAt === 0 ? others : [others[1], others[0]];
  }
  if (!month || !day) return null;
  const date = new Date(Date.UTC(numbers[yearAt], month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : null;
}

/** Null when the page describes no video, or nobody can say whose it is. */
export function videoInfoFromWatchPageDetails(
  videoId: string,
  initialData: any,
  embed: EmbedPreview | null,
  language: string,
  today = new Date().toISOString().slice(0, 10),
): VideoInfo | null {
  const contents = initialData?.contents?.twoColumnWatchNextResults?.results?.results?.contents;
  if (!Array.isArray(contents)) return null;
  const primary = contents.find((item: any) => item?.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
  const secondary = contents.find((item: any) => item?.videoSecondaryInfoRenderer)?.videoSecondaryInfoRenderer;
  const title = text(primary?.title);
  const owner = secondary?.owner?.videoOwnerRenderer;
  // A video with several creators names no single owner here, only a list, so
  // the embed page's answer comes before the first of that list.
  const channelId = owner?.navigationEndpoint?.browseEndpoint?.browseId
    ?? embed?.channelId
    ?? JSON.stringify(owner ?? null).match(/"browseId":"(UC[\w-]{22})"/)?.[1];
  if (!title || !channelId) return null;

  const byline = initialData?.playerOverlays?.playerOverlayRenderer?.videoDetails
    ?.playerOverlayVideoDetailsRenderer?.subtitle?.runs?.[0]?.text;
  const count = primary?.viewCount?.videoViewCountRenderer;
  const views = Number(count?.originalViewCount);
  const publishedAt = parseWatchPageDate(text(primary?.dateText), language);
  const upcoming = publishedAt !== null && publishedAt > today;
  const seconds = embed?.durationSeconds ?? null;
  const original = embed?.title ?? title;
  return {
    videoId,
    title,
    titleOriginal: original,
    uploaderTitle: original,
    channelId,
    channelTitle: text(owner?.title) || (typeof byline === "string" ? decodeHtmlEntities(byline).trim() : "") || text(owner?.attributedTitle),
    description: text(secondary?.attributedDescription) || text(secondary?.description),
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    viewCount: Number.isFinite(views) && views > 0 ? views : null,
    publishedAt,
    duration: seconds === null ? null : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
    liveStatus: count?.isLive === true ? "live" : upcoming ? "upcoming" : "none",
    playableInEmbed: embed?.playableInEmbed ?? null,
    embeddable: embed?.playableInEmbed ?? null,
  };
}
