import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import DailymotionCard from "../components/DailymotionCard";
import { EmptyState, PageHeader } from "../components/ui";
import { MosaicPage, MosaicWord } from "../components/MosaicPage";
import type { DailymotionChannel, DailymotionVideo } from "../dailymotionTypes";
import { compactNumber, formatVideoCount, useI18n } from "../i18n";
import { useDocumentTitle } from "../useDocumentTitle";
import "./DailymotionPage.css";

interface Playlist { playlistId: string; name: string; thumbnail: string; videos: number | null }
interface ChannelPage {
  channel: DailymotionChannel & { description: string };
  videos: DailymotionVideo[];
  playlists: Playlist[];
}

/**
 * A channel, reached from a search result.
 *
 * The link existed before the page did — a result led here and here was
 * nothing. This is also where playlists come back: searching for one needs an
 * account, but a named channel's own are public, so the way to a playlist is
 * through whoever made it.
 */
export default function DailymotionChannelPage() {
  const { id = "" } = useParams();
  const { t, language } = useI18n();
  const [page, setPage] = useState<ChannelPage | null>(null);
  const [missing, setMissing] = useState(false);
  useDocumentTitle(page?.channel.name ?? "Dailymotion");

  useEffect(() => {
    let cancelled = false;
    setPage(null);
    setMissing(false);
    void fetch(`/api/dailymotion/channels/${id}`)
      .then(async (response) => {
        if (!response.ok) { if (!cancelled) setMissing(true); return; }
        const payload = await response.json() as ChannelPage;
        if (!cancelled) setPage(payload);
      })
      .catch(() => { if (!cancelled) setMissing(true); });
    return () => { cancelled = true; };
  }, [id]);

  if (missing) return <EmptyState title={t("dailymotionChannelMissing")} description={t("dailymotionChannelMissingHint")} />;
  if (!page) return <MosaicPage className="dm-page"><PageHeader title="Dailymotion" /></MosaicPage>;

  const { channel, videos, playlists } = page;
  return (
    <MosaicPage className="dm-page">
      <PageHeader
        icon={channel.avatar && <img className="dm-channel-avatar" src={channel.avatar} alt="" />}
        title={channel.name}
        description={[channel.videos != null && formatVideoCount(channel.videos, language), channel.followers != null && `${compactNumber(channel.followers, language)} ${t("subscribers")}`].filter(Boolean).join(" · ")}
      />
      {channel.description && <p className="dm-watch-desc dm-channel-desc">{channel.description}</p>}

      {playlists.length > 0 && (
        <section>
          <MosaicWord>{t("playlists")}</MosaicWord>
          <div className="video-grid video-mosaic">
            {playlists.map((playlist) => (
              <div key={playlist.playlistId} className="dm-card">
                <span className="dm-thumb">
                  {playlist.thumbnail && <img src={playlist.thumbnail} alt="" loading="lazy" />}
                </span>
                <span className="dm-card-text">
                  <span className="dm-title">{playlist.name}</span>
                  <span className="dm-channel">{playlist.videos != null && formatVideoCount(playlist.videos, language)}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <MosaicWord>{t("videos")}</MosaicWord>
        {videos.length === 0
          ? <EmptyState title={t("dailymotionNoVideos")} description={t("dailymotionNoVideosHint")} />
          : <div className="video-grid video-mosaic">{videos.map((video) => <DailymotionCard key={video.videoId} video={video} />)}</div>}
      </section>
    </MosaicPage>
  );
}
