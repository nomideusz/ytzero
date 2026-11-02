
/**
 * Which audio track a profile should get, when a video carries several.
 *
 * YouTube dubs a growing number of videos: the same upload carries an original
 * track and a dozen translations, each a separate format tagged with its
 * language. Asked for the best audio and nothing else, yt-dlp answers with the
 * original — English, on a French instance, for a video that has a French
 * track sitting beside it.
 *
 * The embed cannot be helped: its public API has ten methods and none of them
 * touches audio tracks, so a video played through YouTube's own iframe is
 * played in whatever YouTube decides. Everything played through here can be
 * asked properly, and this is what asking properly looks like.
 */
export function audioLanguageFor(_userId: number): string {
  // bartube: never a dub. YouTube's auto-dubs are machine voices; an empty
  // language leaves every selector on yt-dlp's default, the original track.
  // Upstream picks the player/profile language here.
  return "";
}

/**
 * A format selector that prefers the reader's language and settles for the
 * original.
 *
 * The fallbacks matter more than the preference: most videos carry one track,
 * tagged with the language it was made in, and asking for French on a video
 * that is only in English must not come back empty-handed.
 */
export function audioSelectorFor(language: string, base = "bestaudio[acodec^=mp4a]"): string {
  return [
    ...(language ? [`${base}[language^=${language}]`, `bestaudio[language^=${language}]`] : []),
    base,
    "bestaudio[ext=m4a]",
    "140",
    "bestaudio",
    "best",
  ].join("/");
}

/**
 * The same preference for a picture and its sound fetched separately.
 *
 * A download, and the local player's HLS streams, ask for the best video and
 * the best audio as two formats. Asked that way, yt-dlp answers with the
 * original track, whatever the reader reads. This is the alternative to put in
 * front of the caller's own selector: the same pair with the audio held to the
 * reader's language, so a video with that dub gets it and every other video
 * falls through to exactly what the caller asked for before.
 */
export function preferDubbedAudio(video: string, audio: string, language: string): string {
  if (!language) return "";
  return `${video}+${audio}[language^=${language}]/`;
}
