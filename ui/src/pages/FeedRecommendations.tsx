import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type Video } from "../api";
import { VideoGridSkeleton } from "../components/LoadingState";
import { MosaicWord } from "../components/MosaicPage";
import VideoCard from "../components/VideoCard";
import type { GridSize } from "../gridSize";
import { useI18n } from "../i18n";
import type { PlaybackQueueContext, PlayVideo } from "../playbackQueue";
import { withSuggestions } from "../relatedPanel";
import { pickRecommended, recommendedHasLead, recommendedTileCount } from "./feedRecommendedLogic";
import { prepareRecommendationVideos } from "./recommendationsPageLogic";

/** Enough for the widest grid the page draws; the block shows only what fills its rows. */
const REQUEST_LIMIT = 24;
const PLAYBACK_QUEUE: PlaybackQueueContext = { version: 1, kind: "recommendations" };

interface Recommended { suggested: Video[]; ranked: Video[] }

/**
 * Last recommendations seen in this app session, so returning to the main page
 * draws them at once. Switching profiles reloads the app, as for the shelves.
 */
let cache: Recommended | null = null;

/** The recommendations that open the main page: a few tiles, no explanation, the full page one click away. */
export default function FeedRecommendations({ columns, gridSize, onPlay }: { columns: number; gridSize: GridSize; onPlay: PlayVideo }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [recommended, setRecommended] = useState<Recommended | null>(cache);

  useEffect(() => {
    let active = true;
    api.recommendations({ page: 0, limit: REQUEST_LIMIT }).then((result) => {
      if (!active) return;
      cache = {
        suggested: withSuggestions([], result.suggested, { allowed: result.downloads_allowed, enabled: result.downloads_enabled }),
        ranked: prepareRecommendationVideos(result.videos),
      };
      setRecommended(cache);
    }).catch(() => {
      // The main page is whole without this block: give back the room held for it.
      if (active) setRecommended((current) => current ?? { suggested: [], ranked: [] });
    });
    return () => { active = false; };
  }, []);

  const remove = (videoId: string) => setRecommended((current) => {
    if (!current) return current;
    cache = {
      suggested: current.suggested.filter((video) => video.video_id !== videoId),
      ranked: current.ranked.filter((video) => video.video_id !== videoId),
    };
    return cache;
  });

  const tiles = recommended ? pickRecommended(recommended.suggested, recommended.ranked, columns) : [];
  if (recommended && tiles.length === 0) return null;
  const lead = recommendedHasLead(columns, tiles.length);

  return (
    <section className="feed-recommended" aria-labelledby="feed-recommended-title">
      <MosaicWord id="feed-recommended-title">
        <Link to="/recommendations">{t("recommendationsTitle")}</Link>
      </MosaicWord>
      {!recommended ? (
        <VideoGridSkeleton count={recommendedTileCount(columns)} gridSize={gridSize} delay={0} mosaic={recommendedHasLead(columns, recommendedTileCount(columns)) ? "lead" : true} />
      ) : <div className={`video-grid video-grid--${gridSize} video-mosaic${lead ? " video-mosaic--lead" : ""}`}>
        {tiles.map(({ video, suggested }, index) => suggested ? (
          <VideoCard key={video.video_id} video={video} onPlay={(item) => navigate(`/watch/${item.video_id}`)}
            onChanged={() => remove(video.video_id)} inLibrary={false} processing={false} largeThumbnail={lead && index === 0} />
        ) : (
          <VideoCard key={video.video_id} video={video} onPlay={(item) => onPlay(item, PLAYBACK_QUEUE)}
            onChanged={() => remove(video.video_id)} showWatchProgress largeThumbnail={lead && index === 0} />
        ))}
      </div>}
    </section>
  );
}
