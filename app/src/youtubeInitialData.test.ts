import { describe, expect, test } from "bun:test";
import { initialDataFromElement } from "./youtubeInitialData";

const READER = `<script nonce="n">var ytDataEl = document.getElementById('yt-initial-data'); if (ytDataEl) {try {window['ytInitialData'] = JSON.parse(ytDataEl.textContent);} catch (e) {}}</script>`;

describe("page data of a signed-in YouTube page", () => {
  test("reads the element, whatever order its attributes are in", () => {
    const data = { contents: { title: "a } and a \" and \\u003c/script>" } };
    const json = JSON.stringify(data);
    expect(initialDataFromElement(`<script id="yt-initial-data" type="application/json" nonce="n">${json}</script>${READER}`)).toEqual(data);
    expect(initialDataFromElement(`${READER}<script nonce="n" type="application/json" id="yt-initial-data">${json}</script>`)).toEqual(data);
  });

  test("answers null when there is no element, or nothing readable in it", () => {
    expect(initialDataFromElement(`<html>${READER}</html>`)).toBeNull();
    expect(initialDataFromElement('<script>var a = \'id="yt-initial-data"\';</script>')).toBeNull();
    expect(initialDataFromElement('<script id="yt-initial-data">{"cut":</script>')).toBeNull();
    expect(initialDataFromElement('<script id="yt-initial-data">{"cut":1')).toBeNull();
  });
});
