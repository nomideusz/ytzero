import type { dailymotionEn } from "./en";

export const dailymotionFr: Record<keyof typeof dailymotionEn, string> = {
  dailymotionSearchPlaceholder: "Rechercher sur Dailymotion…",
  dailymotionSearching: "Recherche…",
  dailymotionNoResults: "Aucun résultat",
  dailymotionNoResultsHint: "Essayez d’autres mots.",
  dailymotionChannelMissing: "Chaîne introuvable",
  dailymotionChannelMissingHint: "Cette chaîne n’existe plus sur Dailymotion.",
  dailymotionNoVideos: "Aucune vidéo",
  dailymotionNoVideosHint: "Cette chaîne n’a rien de lisible ici.",
  dailymotionVideoMissing: "Vidéo introuvable",
  dailymotionVideoMissingHint: "Cette vidéo n’existe plus sur Dailymotion.",
  dailymotionFindingStream: "Recherche du flux…",
  dailymotionStreamRefused: "Lecture impossible : Dailymotion a refusé le flux.",
  dailymotionBackToVideo: "Revenir à la vidéo",
};
