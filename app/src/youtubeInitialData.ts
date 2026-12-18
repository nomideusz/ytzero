const ELEMENT_ID = 'id="yt-initial-data"';

/**
 * The page data of a YouTube page served to somebody signed in.
 *
 * Signed out, a page assigns it in a script: `var ytInitialData = {...}`.
 * Signed in, the same object is the text of
 * `<script id="yt-initial-data" type="application/json">`, and the assignment
 * only parses that element. A reader that knows the first form alone finds
 * nothing as soon as a profile has working cookies, so every reader falls back
 * to this one.
 */
export function initialDataFromElement(html: string): any | null {
  for (let at = html.indexOf(ELEMENT_ID); at >= 0; at = html.indexOf(ELEMENT_ID, at + ELEMENT_ID.length)) {
    // The id is also a plain string in scripts; only a script tag counts.
    const tag = html.lastIndexOf("<", at);
    if (tag < 0 || !/^<script\s/i.test(html.slice(tag, tag + 8)) || html.slice(tag, at).includes(">")) continue;
    const start = html.indexOf(">", at) + 1;
    const end = start > 0 ? html.indexOf("</script", start) : -1;
    if (end < 0) return null;
    try {
      const data = JSON.parse(html.slice(start, end));
      return data && typeof data === "object" ? data : null;
    } catch {
      return null;
    }
  }
  return null;
}
