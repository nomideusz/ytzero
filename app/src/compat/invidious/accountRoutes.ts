import type { Context, Hono } from "hono";
import { database } from "../../database";
import { shortsUiVisibilitySql } from "../../feedQuery";
import { log } from "../../logger";
import { ensureOnDemandVideo, OnDemandVideoImportError } from "../../onDemandVideoImport";
import { refreshDiscoveryInBackground } from "../../plugins";
import { refreshChannel } from "../../refresher";
import { resolveChannelId } from "../../youtube";
import { feedVideos, feedWindow, pageNumber } from "./catalogQueries";
import { profileForClientCredentials } from "./identity";
import { listLocalPlaylists, localPlaylist } from "./playlists";
import { authenticated, authenticatedByToken, channelMutation, errorMessage } from "./routeSupport";
import { channelThumbnails } from "./shapes";

const MAX_LOGIN_BODY_BYTES = 4096;
const HISTORY_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;

/**
 * The account half of the dialect: whose subscriptions, whose feed.
 *
 * A client attaches its session cookie only to `/api/v1/auth/*`. Reading routes
 * accept whatever identifies a profile (token, existing application session);
 * routes that change state accept only a client token.
 */
export function registerAccountRoutes(app: Hono): void {
  /*
   * The form post a client signs in with. Invidious answers a browser here, so
   * the shape is a browser's: `email` and `password` fields and a 302 carrying
   * `Set-Cookie`, which the client reads without following. The email is the
   * profile's name and the password is a client token; the cookie it receives
   * is that same token, so revoking the token ends every session at once.
   */
  app.post("/login", async (c: Context) => {
    // Unauthenticated: a form with a profile name and a token is tiny, so anything larger is not read.
    if (Number(c.req.header("content-length") ?? 0) > MAX_LOGIN_BODY_BYTES) return c.text("Request too large", 413);
    const form = await c.req.parseBody().catch(() => ({} as Record<string, unknown>));
    const secret = typeof form.password === "string" ? form.password : "";
    const userId = await profileForClientCredentials(typeof form.email === "string" ? form.email : "", secret);
    if (userId === null) {
      log.info("invidious.login_refused");
      return c.text("Wrong username or password", 401);
    }
    const secure = new URL(c.req.url).protocol === "https:" || c.req.header("x-forwarded-proto") === "https";
    return new Response(null, {
      status: 302,
      headers: { Location: "/", "Set-Cookie": `SID=${encodeURIComponent(secret)}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}` },
    });
  });

  app.get("/api/v1/auth/feed", authenticated(async (c, { userId }) => {
    const { limit, offset } = feedWindow(c.req.query("max_results"), c.req.query("page"));
    // `notifications` is what a client shows as new; ours has no notion of unseen, so it stays empty.
    return c.json({ notifications: [], videos: await feedVideos(userId, limit, offset) });
  }));

  // Clients page through distinct IDs. Keep repeat plays as native events and
  // break timestamp ties by event ID, just like the library's History page.
  app.get("/api/v1/auth/history", authenticated(async (c, { userId }) => {
    const { limit, offset } = feedWindow(c.req.query("max_results"), c.req.query("page"));
    const rows = await database.prepare(
      `SELECT h.video_id FROM history h JOIN videos v ON v.video_id = h.video_id
       WHERE h.user_id = ? AND length(h.video_id) = 11 AND ${shortsUiVisibilitySql(userId)}
       GROUP BY h.video_id ORDER BY MAX(h.watched_at) DESC, MAX(h.id) DESC
       LIMIT ? OFFSET ?`,
    ).all<{ video_id: string }>(userId, limit, offset);
    c.header("Cache-Control", "private, no-store");
    return c.json(rows.map((row) => row.video_id));
  }));

  // Yattee sends this on playback, before completion. Preserve queue state,
  // completion flags and any resume position saved by another player.
  app.post("/api/v1/auth/history/:id", authenticatedByToken(async (c, { userId }) => {
    const videoId = c.req.param("id") ?? "";
    if (!HISTORY_VIDEO_ID.test(videoId)) return c.json({ error: "invalid video id" }, 400);
    try {
      await ensureOnDemandVideo(videoId, userId);
    } catch (error) {
      if (error instanceof OnDemandVideoImportError) return c.json({ error: "video unavailable" }, error.status);
      throw error;
    }
    await database.prepare("INSERT INTO history (video_id, user_id) VALUES (?, ?)").run(videoId, userId);
    refreshDiscoveryInBackground(userId);
    return c.body(null, 204);
  }));

  app.delete("/api/v1/auth/history/:id", authenticatedByToken(async (c, { userId }) => {
    const videoId = c.req.param("id") ?? "";
    if (!HISTORY_VIDEO_ID.test(videoId)) return c.json({ error: "invalid video id" }, 400);
    const result = await database.prepare("DELETE FROM history WHERE user_id = ? AND video_id = ?").run(userId, videoId);
    if (result.changes) refreshDiscoveryInBackground(userId);
    return c.body(null, 204);
  }));

  app.get("/api/v1/auth/subscriptions", authenticated(async (c, { userId }) => {
    const rows = await database.prepare(
      `SELECT ch.channel_id, COALESCE(ch.custom_title, ch.title) AS title, ch.thumbnail
         FROM channels ch
         JOIN user_channels uc ON uc.channel_id = ch.channel_id AND uc.user_id = ? AND uc.followed = 1
        WHERE ch.external = 0
        ORDER BY COALESCE(ch.custom_title, ch.title) COLLATE NOCASE`,
    ).all<{ channel_id: string; title: string; thumbnail: string | null }>(userId);
    return c.json(rows.map((row) => ({
      author: row.title,
      authorId: row.channel_id,
      authorUrl: `/channel/${row.channel_id}`,
      authorThumbnails: channelThumbnails(row.thumbnail),
    })));
  }));

  // Following from the app is following in the library, exactly as the web interface does it.
  app.post("/api/v1/auth/subscriptions/:id", channelMutation(async (c, { userId }) => {
    const channelId = c.req.param("id") ?? "";
    if (!CHANNEL_ID.test(channelId)) return c.json({ error: "unknown channel" }, 404);
    const known = await database.prepare("SELECT 1 FROM channels WHERE channel_id = ?").get(channelId);
    if (!known) {
      try {
        const info = await resolveChannelId(`https://www.youtube.com/channel/${channelId}`, userId);
        if (info.channelId !== channelId) return c.json({ error: "unknown channel" }, 404);
        await database.prepare("INSERT OR IGNORE INTO channels (channel_id, title, url, thumbnail) VALUES (?, ?, ?, ?)")
          .run(channelId, info.title, `https://www.youtube.com/channel/${channelId}`, info.thumbnail);
      } catch (error) {
        log.warn("invidious.subscribe_failed", { channelId, error: errorMessage(error) });
        return c.json({ error: "unknown channel" }, 404);
      }
      refreshChannel(channelId, userId).catch((error) => log.warn("invidious.subscribe_refresh_failed", { channelId, error: errorMessage(error) }));
    }
    await database.prepare(
      `INSERT INTO user_channels (user_id, channel_id, followed) VALUES (?, ?, 1)
       ON CONFLICT(user_id, channel_id) DO UPDATE SET followed = 1`,
    ).run(userId, channelId);
    await database.prepare("UPDATE channels SET external = 0 WHERE channel_id = ?").run(channelId);
    return c.body(null, 204);
  }));

  // Unfollowed, not forgotten: the channel and its videos stay, as unsubscribing in the web interface leaves them.
  app.delete("/api/v1/auth/subscriptions/:id", channelMutation(async (c, { userId }) => {
    await database.prepare("UPDATE user_channels SET followed = 0 WHERE user_id = ? AND channel_id = ?").run(userId, c.req.param("id") ?? "");
    return c.body(null, 204);
  }));

  app.get("/api/v1/auth/playlists", authenticated(async (c, { userId }) => c.json(await listLocalPlaylists(userId))));

  // Opening a playlist refetches that one playlist and replaces what the list said.
  app.get("/api/v1/auth/playlists/:id", authenticated(async (c, { userId }) => {
    const playlist = await localPlaylist(userId, c.req.param("id") ?? "", pageNumber(c.req.query("page")));
    return playlist ? c.json(playlist) : c.json({ error: "not found" }, 404);
  }));
}
