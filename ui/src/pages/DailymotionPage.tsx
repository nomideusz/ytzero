import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import DailymotionCard from "../components/DailymotionCard";
import { Button, EmptyState, Input, PageHeader } from "../components/ui";
import { MosaicPage, MosaicWord } from "../components/MosaicPage";
import type { DailymotionSearch } from "../dailymotionTypes";
import { compactNumber, formatVideoCount, useI18n } from "../i18n";
import { useDocumentTitle } from "../useDocumentTitle";
import "./DailymotionPage.css";

/**
 * Searching Dailymotion, on the shelves their own results page uses.
 *
 * Nothing plays here any more: a result is a link to the player page, which is
 * where a video belongs. Videos, channels and what is on air are asked for
 * independently, so a search that finds no channels still shows its videos.
 *
 * Playlists are absent because their API refuses to search them without an
 * account — `/playlists?search=` answers 403 — not because they were forgotten.
 */
export default function DailymotionPage() {
  useDocumentTitle("Dailymotion");
  const { t, language } = useI18n();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DailymotionSearch | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  const search = useCallback(async (term: string) => {
    if (!term.trim()) return;
    setSearching(true);
    setError("");
    try {
      const response = await fetch(`/api/dailymotion/search/all?q=${encodeURIComponent(term.trim())}`);
      const payload = await response.json() as DailymotionSearch & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? `HTTP ${response.status}`);
      setResults(payload);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setResults({ videos: [], channels: [], live: [] });
    } finally {
      setSearching(false);
    }
  }, []);

  const empty = results && results.videos.length === 0 && results.channels.length === 0 && results.live.length === 0;

  return (
    <MosaicPage className="dm-page">
      <PageHeader title="Dailymotion" />
      <form className="dm-search" onSubmit={(event) => { event.preventDefault(); void search(query); }}>
        <Input value={query} placeholder={t("dailymotionSearchPlaceholder")} onChange={(event) => setQuery(event.target.value)} />
        <Button type="submit" variant="primary" leadingIcon={<Search size={16} />} disabled={searching || !query.trim()}>
          {searching ? t("dailymotionSearching") : t("search")}
        </Button>
      </form>

      {error && <p className="dm-error">{error}</p>}
      {empty && !searching && !error && <EmptyState title={t("dailymotionNoResults")} description={t("dailymotionNoResultsHint")} />}

      {results && results.live.length > 0 && (
        <section>
          <MosaicWord>{t("liveNow")}</MosaicWord>
          <div className="video-grid video-mosaic">
            {results.live.map((video) => <DailymotionCard key={video.videoId} video={video} />)}
          </div>
        </section>
      )}

      {results && results.channels.length > 0 && (
        <section>
          <MosaicWord>{t("channels")}</MosaicWord>
          <div className="dm-channels">
            {results.channels.map((channel) => (
              <Link key={channel.channelId} className="dm-channel-card" to={`/dailymotion/channel/${channel.channelId}`}>
                {channel.avatar && <img src={channel.avatar} alt="" loading="lazy" />}
                <span>
                  <strong>{channel.name}</strong>
                  <small>{[channel.videos != null && formatVideoCount(channel.videos, language), channel.followers != null && `${compactNumber(channel.followers, language)} ${t("subscribers")}`].filter(Boolean).join(" · ")}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {results && results.videos.length > 0 && (
        <section>
          <MosaicWord>{t("videos")}</MosaicWord>
          <div className="video-grid video-mosaic">
            {results.videos.map((video) => <DailymotionCard key={video.videoId} video={video} />)}
          </div>
        </section>
      )}
    </MosaicPage>
  );
}
