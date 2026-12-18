import type { dailymotionEn } from "./en";

export const dailymotionHu: Record<keyof typeof dailymotionEn, string> = {
  dailymotionSearchPlaceholder: "Keresés a Dailymotionön…",
  dailymotionSearching: "Keresés…",
  dailymotionNoResults: "Nincs találat",
  dailymotionNoResultsHint: "Próbálkozz más szavakkal.",
  dailymotionChannelMissing: "A csatorna nem található",
  dailymotionChannelMissingHint: "Ez a csatorna már nincs fent a Dailymotionön.",
  dailymotionNoVideos: "Nincsenek videók",
  dailymotionNoVideosHint: "Ezen a csatornán nincs semmi, ami itt lejátszható.",
  dailymotionVideoMissing: "A videó nem található",
  dailymotionVideoMissingHint: "Ez a videó már nincs fent a Dailymotionön.",
  dailymotionFindingStream: "Adatfolyam keresése…",
  dailymotionStreamRefused: "Nem játszható le: a Dailymotion elutasította az adatfolyamot.",
  dailymotionBackToVideo: "Vissza a videóhoz",
};
