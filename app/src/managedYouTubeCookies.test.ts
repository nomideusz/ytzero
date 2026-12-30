import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { runIsolatedTestFile } from "../tests/isolatedTestFile";

const flag = "YTZERO_MANAGED_COOKIE_TEST_ISOLATED";
if (process.env[flag] !== "1") {
  test("managed YouTube session suite", async () => {
    await runIsolatedTestFile("src/managedYouTubeCookies.test.ts", flag);
  });
} else {
  const root = mkdtempSync(join(tmpdir(), "managed-youtube-"));
  process.env.DB_PATH = join(root, "db.sqlite");
  process.env.DOWNLOAD_COOKIES_DIR = join(root, "ordinary");
  process.env.YTZERO_MANAGED_COOKIE_PROFILE = "1";
  process.env.YTZERO_MANAGED_COOKIE_DIR = root;
  const { db } = await import("./db");
  const { downloadCookiesConfigured, downloadCookiesFile, removeDownloadCookies, saveDownloadCookies } = await import("./downloadConfig");
  const { youtubeRequestHeaders, resolveYouTubeLanguage } = await import("./youtubeRequestLanguage");
  const { readYouTubeBodyWithCookies, knownYouTubeCookieRecognition } = await import("./youtubeCookieJar");
  const { chooseMetadataCookieProfile } = await import("./videoMetadataFallback");
  const jar = "# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t0\tSID\tfixture\n";
  const uuid = crypto.randomUUID();
  db.prepare("UPDATE users SET portable_uuid=? WHERE id=1").run(uuid);
  const path = join(root, "1-" + uuid + ".txt");
  afterAll(() => rmSync(root, { force: true, recursive: true }));

  test("only the configured owner may read the mounted session", async () => {
    writeFileSync(path, jar, { mode: 0o600 });
    expect(downloadCookiesFile(1)).toBe(path);
    expect(youtubeRequestHeaders(1).Cookie).toContain("SID=fixture");
    expect(youtubeRequestHeaders(2).Cookie).not.toContain("SID=fixture");
    expect(youtubeRequestHeaders().Cookie).not.toContain("SID=fixture");
    expect(resolveYouTubeLanguage().cacheKey).not.toBe(resolveYouTubeLanguage(1).cacheKey);
    for (const id of [undefined, 2]) expect(chooseMetadataCookieProfile([1, 2], id, downloadCookiesConfigured)).toBeNull();
    expect(chooseMetadataCookieProfile([1, 2], 1, downloadCookiesConfigured)).toBe(1);
    expect(() => saveDownloadCookies(1, jar)).toThrow();
    expect(() => removeDownloadCookies(1)).toThrow();
    saveDownloadCookies(2, jar.replace("fixture", "second"));
    expect(youtubeRequestHeaders(2).Cookie).toContain("SID=second");
    removeDownloadCookies(2);

    await readYouTubeBodyWithCookies(new Response('{"LOGGED_IN":true}', {
      headers: { "Set-Cookie": "SID=changed; Domain=.youtube.com; Path=/; Secure" },
    }), 1, "https://www.youtube.com/");
    expect(readFileSync(path, "utf8")).toBe(jar);
    expect(knownYouTubeCookieRecognition(1)).toBe(true);
    writeFileSync(path + ".new", jar.replace("fixture", "renewed"));
    renameSync(path + ".new", path);
    expect(knownYouTubeCookieRecognition(1)).toBeNull();
    expect(youtubeRequestHeaders(1).Cookie).toContain("SID=renewed");
    utimesSync(path, 1, 1);
    expect(downloadCookiesConfigured(1)).toBe(false);
    expect(youtubeRequestHeaders(1).Cookie).not.toContain("SID=renewed");
    writeFileSync(path, jar);
    db.prepare("UPDATE users SET is_child=1 WHERE id=1").run();
    expect(downloadCookiesConfigured(1)).toBe(false);
    db.prepare("UPDATE users SET is_child=0, portable_uuid=? WHERE id=1").run(crypto.randomUUID());
    expect(downloadCookiesConfigured(1)).toBe(false);
  });
}
