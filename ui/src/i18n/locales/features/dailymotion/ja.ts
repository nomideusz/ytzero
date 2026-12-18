import type { dailymotionEn } from "./en";

export const dailymotionJa: Record<keyof typeof dailymotionEn, string> = {
  dailymotionSearchPlaceholder: "Dailymotionを検索…",
  dailymotionSearching: "検索中…",
  dailymotionNoResults: "結果がありません",
  dailymotionNoResultsHint: "別の言葉で試してください。",
  dailymotionChannelMissing: "チャンネルが見つかりません",
  dailymotionChannelMissingHint: "このチャンネルはDailymotionにもうありません。",
  dailymotionNoVideos: "動画がありません",
  dailymotionNoVideosHint: "このチャンネルには、ここで再生できる動画がありません。",
  dailymotionVideoMissing: "動画が見つかりません",
  dailymotionVideoMissingHint: "この動画はDailymotionにもうありません。",
  dailymotionFindingStream: "ストリームを探しています…",
  dailymotionStreamRefused: "再生できません。Dailymotionがストリームを拒否しました。",
  dailymotionBackToVideo: "動画に戻る",
};
