import type { I18nKey } from "./i18n";
import type { ShortcutAction, ShortcutCategory } from "./keyboardShortcuts";

export const SHORTCUT_CATEGORIES = ["playback", "subtitles", "general"] as const satisfies readonly ShortcutCategory[];

export const SHORTCUT_CATEGORY_KEYS: Record<ShortcutCategory, I18nKey> = { playback: "shortcutPlayback", subtitles: "shortcutSubtitles", general: "shortcutGeneral" };

export const SHORTCUT_ACTION_KEYS: Record<ShortcutAction, I18nKey> = {
  togglePlay: "shortcutTogglePlay", temporaryBoost: "shortcutTemporaryBoost", seekBack10: "shortcutSeekBack10", seekForward10: "shortcutSeekForward10",
  previousVideo: "shortcutPreviousVideo", nextVideo: "shortcutNextVideo", previousFrame: "shortcutPreviousFrame", nextFrame: "shortcutNextFrame",
  speedDown: "shortcutSpeedDown", speedUp: "shortcutSpeedUp", seekPercent: "shortcutSeekPercent", previousChapter: "shortcutPreviousChapter", nextChapter: "shortcutNextChapter",
  seekBack: "shortcutSeekBack", seekForward: "shortcutSeekForward", volumeUp: "shortcutVolumeUp", volumeDown: "shortcutVolumeDown", toggleCaptions: "shortcutToggleCaptions",
  subtitleLarger: "shortcutSubtitleLarger", subtitleSmaller: "shortcutSubtitleSmaller", toggleFullscreen: "shortcutToggleFullscreen", toggleTheater: "shortcutToggleTheater",
  togglePictureInPicture: "shortcutTogglePictureInPicture", close: "shortcutClose", toggleMute: "shortcutToggleMute", screenshot: "shortcutScreenshot",
  showShortcuts: "shortcutShowShortcuts",
};
