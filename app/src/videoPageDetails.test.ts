import { afterEach, describe, expect, test } from "bun:test";
import { parseEmbedPreview, parseWatchPageDate, videoInfoFromWatchPageDetails } from "./videoPageDetails";
import { fetchVideoInfo } from "./youtube";
import { youtubeRefusalGate } from "./youtubeRateLimit";

const OWNER = "UCOVfq3NNYjlYCz1iou69FwQ";
const GUEST = "UC5kS0l76kC0xOzMPtOmSFGw";

const embedHtml = (response: unknown) => `<script>ytcfg.set({"PLAYER_VARS":{"embedded_player_response":${JSON.stringify(JSON.stringify(response))},"x":1}});</script>`;
const embedResponse = {
  embedPreview: { thumbnailPreviewRenderer: {
    title: { runs: [{ text: "Played a \"beginner\"" }] }, videoDurationSeconds: "772",
    videoDetails: { embeddedPlayerOverlayVideoDetailsRenderer: { channelThumbnailEndpoint: { channelThumbnailEndpoint: { urlEndpoint: { url: `/channel/${OWNER}` } } } } },
  } },
  previewPlayabilityStatus: { status: "OK", playableInEmbed: true },
};
const page = (owner: unknown, primary: Record<string, unknown> = {}) => ({
  contents: { twoColumnWatchNextResults: { results: { results: { contents: [
    { videoPrimaryInfoRenderer: {
      title: { runs: [{ text: "Grałam z \"początkującym\"" }] },
      viewCount: { videoViewCountRenderer: { originalViewCount: "183502" } },
      dateText: { simpleText: "18 gru 2026" }, ...primary,
    } },
    { videoSecondaryInfoRenderer: { owner: { videoOwnerRenderer: owner }, attributedDescription: { content: "About the game" } } },
  ] } } } },
  playerOverlays: { playerOverlayRenderer: { videoDetails: { playerOverlayVideoDetailsRenderer: { subtitle: { runs: [{ text: "Anna" }, { text: " " }] } } } } },
});
const single = { title: { runs: [{ text: "Anna" }] }, navigationEndpoint: { browseEndpoint: { browseId: OWNER } } };
const shared = { attributedTitle: { content: "Anna i Goście", onTap: { items: [{ browseId: GUEST }, { browseId: OWNER }] } } };

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; youtubeRefusalGate.answered(); });

describe("video details past a refused player", () => {
  test("reads the date in every supported language", () => {
    const dates: Record<string, string> = {
      en: "Dec 18, 2026", pl: "18 gru 2026", de: "18.12.2026", es: "18 dic 2026", fr: "18 déc. 2026",
      hu: "2026. dec. 18.", ja: "2026/12/18", "pt-BR": "18 de dez. de 2026", ru: "18 дек. 2026 г.",
    };
    for (const [language, value] of Object.entries(dates)) expect([language, parseWatchPageDate(value, language)]).toEqual([language, "2026-12-18"]);
    expect(parseWatchPageDate("Streamed live on Jul 12, 2022", "en")).toBe("2022-07-12");
    expect(parseWatchPageDate("3 hours ago", "en")).toBeNull();
    expect(parseWatchPageDate("", "en")).toBeNull();
  });

  test("reads the embed preview, and nothing from a page without one", () => {
    expect(parseEmbedPreview(embedHtml(embedResponse))).toEqual({ title: "Played a \"beginner\"", durationSeconds: 772, channelId: OWNER, playableInEmbed: true });
    expect(parseEmbedPreview(embedHtml({ previewPlayabilityStatus: { status: "ERROR" } }))).toBeNull();
    expect(parseEmbedPreview("<html></html>")).toBeNull();
  });

  test("describes the video from both pages", () => {
    expect(videoInfoFromWatchPageDetails("A0odYlP4rgA", page(single), parseEmbedPreview(embedHtml(embedResponse)), "pl", "2026-12-19")).toMatchObject({
      title: "Grałam z \"początkującym\"", uploaderTitle: "Played a \"beginner\"", channelId: OWNER, channelTitle: "Anna",
      description: "About the game", viewCount: 183502, publishedAt: "2026-12-18", duration: "12:52", liveStatus: "none", embeddable: true,
    });
  });

  test("gives a video with several creators to its uploader, not the first one listed", () => {
    expect(videoInfoFromWatchPageDetails("A0odYlP4rgA", page(shared), parseEmbedPreview(embedHtml(embedResponse)), "pl", "2026-12-19"))
      .toMatchObject({ channelId: OWNER, channelTitle: "Anna" });
  });

  test("does without the embed page, leaving the length and embedding unknown", () => {
    expect(videoInfoFromWatchPageDetails("A0odYlP4rgA", page(single), null, "pl", "2026-12-19"))
      .toMatchObject({ channelId: OWNER, duration: null, embeddable: null });
  });

  test("tells live and scheduled streams apart from uploads", () => {
    const status = (primary: Record<string, unknown>) => videoInfoFromWatchPageDetails("A0odYlP4rgA", page(single, primary), null, "pl", "2026-12-19")?.liveStatus;
    expect(status({ viewCount: { videoViewCountRenderer: { isLive: true } } })).toBe("live");
    expect(status({ dateText: { simpleText: "Zaplanowano na 24 gru 2026" } })).toBe("upcoming");
  });

  test("a page that describes no video is no answer", () => {
    expect(videoInfoFromWatchPageDetails("aaaaaaaaaaa", { contents: {} }, null, "en")).toBeNull();
    expect(videoInfoFromWatchPageDetails("aaaaaaaaaaa", page({}), null, "en")).toBeNull();
  });

  const serve = (player: unknown) => (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("/embed/")) return new Response(embedHtml(embedResponse));
    if (url.includes("/watch?")) return new Response(`var ytInitialPlayerResponse = ${JSON.stringify(player)};var ytInitialData = ${JSON.stringify(page(single))};`);
    return new Response("{}", { status: 400 });
  }) as unknown as typeof fetch;
  const botCheck = { playabilityStatus: { status: "LOGIN_REQUIRED", reason: "Sign in to confirm you’re not a bot" } };

  test("opens a refused video for a reader, also while requests are paused", async () => {
    globalThis.fetch = serve(botCheck);
    expect(await fetchVideoInfo("pageDetail1", { pageDetails: true })).toMatchObject({ videoId: "pageDetail1", channelId: OWNER, duration: "12:52" });
    expect(await fetchVideoInfo("pageDetail2", { pageDetails: true })).toMatchObject({ videoId: "pageDetail2", channelId: OWNER });
  });

  test("background lookups still stop at the refusal", async () => {
    globalThis.fetch = serve(botCheck);
    await expect(fetchVideoInfo("pageDetail3")).rejects.toThrow();
  });

  test("a private video stays private", async () => {
    globalThis.fetch = serve(botCheck);
    await fetchVideoInfo("pageDetail4").catch(() => {});
    globalThis.fetch = serve({ playabilityStatus: { status: "LOGIN_REQUIRED", reason: "Private video" } });
    await expect(fetchVideoInfo("pageDetail5", { pageDetails: true })).rejects.toThrow(/private video/i);
  });
});
