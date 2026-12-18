import type { dailymotionEn } from "./en";

export const dailymotionRu: Record<keyof typeof dailymotionEn, string> = {
  dailymotionSearchPlaceholder: "Поиск в Dailymotion…",
  dailymotionSearching: "Идёт поиск…",
  dailymotionNoResults: "Ничего не найдено",
  dailymotionNoResultsHint: "Попробуйте другие слова.",
  dailymotionChannelMissing: "Канал не найден",
  dailymotionChannelMissingHint: "Этого канала больше нет на Dailymotion.",
  dailymotionNoVideos: "Нет видео",
  dailymotionNoVideosHint: "На этом канале нет ничего, что можно воспроизвести здесь.",
  dailymotionVideoMissing: "Видео не найдено",
  dailymotionVideoMissingHint: "Этого видео больше нет на Dailymotion.",
  dailymotionFindingStream: "Поиск потока…",
  dailymotionStreamRefused: "Не удаётся воспроизвести: Dailymotion отклонил запрос потока.",
  dailymotionBackToVideo: "Вернуться к видео",
};
