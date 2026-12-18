import { useCallback, useEffect, useState } from "react";
import { api, type Video } from "../api";
import { useI18n } from "../i18n";
import { useDocumentTitle } from "../useDocumentTitle";
import { MosaicPage } from "../components/MosaicPage";
import VideoCard from "../components/VideoCard";
import { STATE_ONLY_FEEDBACK } from "../videoCardKeep";
import { VideoGridSkeleton } from "../components/LoadingState";
import { Button, Chip, EmptyState, PageHeader } from "../components/ui";
import EmptyArt from "../components/illustrations/EmptyArt";
import type { PlayVideo, PlaybackQueueContext } from "../playbackQueue";

export default function LikedPage({ onPlay, shortsEnabled }: { onPlay: PlayVideo; shortsEnabled: boolean }) {
  const { t } = useI18n();
  useDocumentTitle(t("navLiked"));
  const [videos, setVideos] = useState<Video[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showShorts, setShowShorts] = useState(shortsEnabled);
  const includeShorts = shortsEnabled && showShorts;

  const load = useCallback((requestedPage = page) => {
    if (requestedPage === 0) setLoading(true);
    else setLoadingMore(true);
    api
      .feed({ liked: true, status: "all", shorts: includeShorts, all_sources: true, page: requestedPage })
      .then((r) => {
        setVideos((prev) => (requestedPage === 0 ? r.videos : [...prev, ...r.videos]));
        setHasMore(r.videos.length === 40);
        setLoading(false);
      })
      .catch(console.error)
      .finally(() => {
        setLoadingMore(false);
      });
  }, [page, includeShorts]);

  useEffect(load, [load]);

  const toggleShorts = () => {
    setPage(0);
    setVideos([]);
    setShowShorts((prev) => !prev);
  };
  const playbackQueue: PlaybackQueueContext = { version: 1, kind: "liked", showShorts: includeShorts };

  return (
    <MosaicPage>
      <PageHeader
        title={t("navLiked")}
        actions={shortsEnabled && <Chip active={showShorts === true} onClick={toggleShorts}>{t("navShorts")}</Chip>}
      />
      {loading && videos.length === 0 ? (
        <VideoGridSkeleton mosaic />
      ) : videos.length === 0 ? (
        <EmptyState art={<EmptyArt scene="nothingLiked" />} title={t("likedEmpty")} description={t("likedEmptyHint")} />
      ) : (
        <>
          <div className="video-grid video-mosaic">
            {videos.map((v) => (
              <VideoCard key={v.video_id} video={v} onPlay={(video) => onPlay(video, playbackQueue)} onChanged={() => { setPage(0); load(0); }} keepAfter={STATE_ONLY_FEEDBACK} />
            ))}
          </div>
          {loadingMore && <VideoGridSkeleton count={4} mosaic />}
          {hasMore && !loadingMore && (
            <div className="load-more">
              <Button onClick={() => setPage((p) => p + 1)}>{t("loadMore")}</Button>
            </div>
          )}
        </>
      )}
    </MosaicPage>
  );
}
