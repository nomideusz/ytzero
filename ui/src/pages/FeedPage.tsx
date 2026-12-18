import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import "./FeedPage.css";
import { emit, subscribe } from "../events";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Eye, Inbox, ListFilter, Plus, RefreshCw, Upload } from "lucide-react";
import { isShort } from "../shortVideos";
import { api, type Bucket, type Channel, type Tag, type Video } from "../api";
import { useI18n } from "../i18n";
import { useDocumentTitle } from "../useDocumentTitle";
import ChildTimeRequestBanner from "../components/ChildTimeRequestBanner";
import ChildDownloadRequestBanner from "../components/ChildDownloadRequestBanner";
import EmptyArt from "../components/illustrations/EmptyArt";
import TagFilterBar from "../components/TagFilterBar";
import VideoCard from "../components/VideoCard";
import { keepsCard, videoAfterFeedback, WATCHED_FEEDBACK, type CardFeedback } from "../videoCardKeep";
import { VideoGridSkeleton } from "../components/LoadingState";
import { GRID_SIZES, persistGridSize, readGridSize, type GridSize } from "../gridSize";
import { Button, ButtonLink, EmptyState, IconButton, RevealRegion, Tabs } from "../components/ui";
import { parseAppTimestamp } from "../dateTime";
import type { PlaybackQueueContext, PlayVideo } from "../playbackQueue";
import { filterChannelsByTags, withSelectedChannel } from "./feedChannelFilter";
import { videoFromDailymotion } from "../dailymotionCards";
import { mergeByRank, providerPath, type SearchProviderDescription } from "../searchProviderTypes";
import { feedVideosAfterFeedback, shelfVideosAfterFeedback } from "./feedCardFeedback";
import { groupFeedByDay, leadingRowsEnd } from "./feedDayGroups";
import FeedRecommendations from "./FeedRecommendations";
import type { ScheduledProgressPlacement } from "../../../shared/scheduledProgressPlacement";

type AvatarChannel = Channel & { watch_count?: number; is_live?: number };

/**
 * Last Scheduled and Continue watching shelves seen in this app session. Returning to the feed
 * shows them at once while a fresh request runs in the background. Switching profiles reloads
 * the app, so the cache never carries one profile's shelves into another.
 */
const shelfCache: { queued: Video[] | null; inProgress: Video[] | null } = { queued: null, inProgress: null };
type FeedSort = "published" | "arrival";
/** Gap between the tiles of the mosaic in px; `--mosaic-gap` in tokens.css is the same value. */
const MOSAIC_GAP = 4;
/** Mosaic tiles against the card width of the settings; VideoGrid.css multiplies by the same. */
const MOSAIC_SCALE = 1.2;

const FEED_WEEKDAY_KEYS = [
  "feedDayWeekday0", "feedDayWeekday1", "feedDayWeekday2", "feedDayWeekday3",
  "feedDayWeekday4", "feedDayWeekday5", "feedDayWeekday6",
] as const;
const FEED_DAY_KEYS = { today: "feedDayToday", yesterday: "feedDayYesterday", beforeYesterday: "feedDayBeforeYesterday", earlier: "feedDayEarlier" } as const;

function FeedOnboarding() {
  const { t } = useI18n();
  return (
    <section className="feed-onboarding">
      <div className="feed-onboarding-icon"><Inbox /></div>
      <div className="feed-onboarding-copy">
        <span className="feed-onboarding-eyebrow">YT Zero</span>
        <h1>{t("feedOnboardingTitle")}</h1>
        <p>{t("feedOnboardingDescription")}</p>
      </div>
      <div className="feed-onboarding-actions">
        <ButtonLink variant="primary" to="/subscriptions" leadingIcon={<Plus size={16} />}>{t("feedOnboardingAddChannels")}</ButtonLink>
        <ButtonLink to="/import" leadingIcon={<Upload size={16} />}>{t("feedOnboardingImportTakeout")}</ButtonLink>
      </div>
      <div className="feed-onboarding-steps" aria-label={t("feedOnboardingHowItWorks")}>
        <div><span className="feed-onboarding-step-number">1</span><p>{t("feedOnboardingStepOne")}</p></div>
        <ArrowRight aria-hidden="true" />
        <div><span className="feed-onboarding-step-number">2</span><p>{t("feedOnboardingStepTwo")}</p></div>
        <ArrowRight aria-hidden="true" />
        <div><span className="feed-onboarding-step-number">3</span><p>{t("feedOnboardingStepThree")}</p></div>
      </div>
    </section>
  );
}

/** Value of the word that stands for the whole feed. */
const ALL_CHANNELS = "";

/**
 * The channels of the feed as plain words beside its headline: the most watched
 * of the subscriptions (or those of the selected tags), one of which narrows the feed.
 */
function ChannelAvatarRow({ selectedTags, selected, onSelect }: { selectedTags: number[]; selected: string | null; onSelect: (channelId: string | null) => void }) {
  const { t } = useI18n();
  const [channels, setChannels] = useState<AvatarChannel[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [unlisted, setUnlisted] = useState<AvatarChannel | null>(null);

  useEffect(() => {
    let active = true;
    const loadChannels = async () => {
      const next = selectedTags.length === 0
        ? (await api.topChannels()).channels
        : filterChannelsByTags((await api.channels()).channels, selectedTags);
      if (!active) return;
      setChannels(next);
      setLoaded(true);
    };
    void loadChannels().catch(() => {});
    const unsubscribe = subscribe("channels-changed", () => { void loadChannels().catch(() => {}); });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [selectedTags]);

  // A channel chosen earlier stays offered while it narrows the feed, even once the list moves on.
  const missing = loaded && selected && !channels.some((channel) => channel.channel_id === selected) ? selected : null;
  useEffect(() => {
    if (!missing) { setUnlisted(null); return; }
    let active = true;
    api.channel(missing)
      .then((result) => { if (active) setUnlisted(result.channel); })
      // A channel that is gone cannot be shown as the reason the feed is narrow.
      .catch(() => { if (active) onSelect(null); });
    return () => { active = false; };
    // onSelect is rebuilt on every render of the page; the request belongs to the channel alone.
  }, [missing]);

  if (channels.length === 0 && !selected) return null;

  return (
    <Tabs
      className="feed-channels"
      variant="words"
      label={t("feedChannelsLabel")}
      value={selected ?? ALL_CHANNELS}
      onChange={(channelId) => onSelect(channelId === ALL_CHANNELS || channelId === selected ? null : channelId)}
      options={[
        { value: ALL_CHANNELS, label: t("feedChannelsAll") },
        ...withSelectedChannel(channels, unlisted).map((ch) => ({
          value: ch.channel_id,
          label: ch.title,
          icon: ch.is_live === 1 ? <span className="feed-channel-live" role="img" aria-label={t("liveBadge")} /> : undefined,
        })),
      ]}
    />
  );
}

const BUCKET_ORDER: Bucket[] = ["today", "tonight", "tomorrow", "tomorrow_evening", "weekend"];

function useHScroll() {
  const [shadowLeft, setShadowLeft] = useState(false);
  const [shadowRight, setShadowRight] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  const ref = useCallback((el: HTMLDivElement | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (!el) return;
    const update = () => {
      setShadowLeft(el.scrollLeft > 4);
      setShadowRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const mo = new MutationObserver(update);
    mo.observe(el, { childList: true, subtree: false });
    cleanupRef.current = () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  return { ref, shadowLeft, shadowRight };
}

export default function FeedPage({
  onPlay,
  showToast,
  feedSort,
  keepWatchedInFeed,
  feedDayDividers,
  scheduledProgressPlacement,
  showTopChannels,
  showRecommendations,
}: {
  onPlay: PlayVideo;
  showToast: (m: string) => void;
  feedSort: FeedSort;
  keepWatchedInFeed: boolean;
  feedDayDividers: boolean;
  scheduledProgressPlacement: ScheduledProgressPlacement;
  showTopChannels: boolean;
  /** The Recommendations plugin is on for this profile: its picks open the page. */
  showRecommendations: boolean;
}) {
  const { t, timeZone } = useI18n();
  useDocumentTitle();
  const [videos, setVideos] = useState<Video[]>([]);
  const [queued, setQueued] = useState<Video[]>(() => shelfCache.queued ?? []);
  const [inProgress, setInProgress] = useState<Video[]>(() => shelfCache.inProgress ?? []);
  useEffect(() => { shelfCache.queued = queued; }, [queued]);
  useEffect(() => { shelfCache.inProgress = inProgress; }, [inProgress]);
  const navigate = useNavigate();
  /*
   * Dailymotion's own, kept beside rather than inside.
   *
   * They have no row in the library, so they cannot come from the query that
   * builds the shelf; what they do have is a position under this reader's
   * name, which is the whole of what a shelf of things to carry on with
   * needs. Held apart here, removing the experiment is removing this state
   * and the merge below.
   */
  const [dailymotionInProgress, setDailymotionInProgress] = useState<Video[]>([]);
  const [dailymotionProvider, setDailymotionProvider] = useState<SearchProviderDescription | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [selectedTags, setSelectedTags] = useState<number[]>(() => {
    try { return JSON.parse(sessionStorage.getItem("feedTags") ?? "[]"); } catch { return []; }
  });
  const [showAll, setShowAll] = useState(() => sessionStorage.getItem("feedShowAll") === "1");
  const [storedChannel, setStoredChannel] = useState<string | null>(() => sessionStorage.getItem("feedChannel"));
  // Without the row of channels there would be no way to see or undo the choice, so it does not apply.
  const selectedChannel = showTopChannels ? storedChannel : null;
  const [tagFiltersOpen, setTagFiltersOpen] = useState(false);
  /** Columns the mosaic draws at the current width; the recommendations fill whole rows of it. */
  const [gridColumns, setGridColumns] = useState(5);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);
  const [gridSize, setGridSize] = useState<GridSize>(readGridSize);
  const [inProgressExpanded, setInProgressExpanded] = useState(false);
  const [queuedExpanded, setQueuedExpanded] = useState(false);
  const [hasSubscriptions, setHasSubscriptions] = useState<boolean | null>(null);
  const [subscriptionStateLoading, setSubscriptionStateLoading] = useState(true);
  // Gates the full "start from scratch" walkthrough — separate from
  // hasSubscriptions so a profile with nothing followed yet, on an instance
  // that already has channels/videos (another profile, an import), gets a
  // lighter nudge instead of being told to start from zero.
  const [instanceHasData, setInstanceHasData] = useState<boolean | null>(null);
  const [enteringFeedVideoId, setEnteringFeedVideoId] = useState<string | null>(null);
  // Order of each card in the batch the last infinite-scroll page appended; those cards fade in.
  const [appearingOrder, setAppearingOrder] = useState<ReadonlyMap<string, number>>(() => new Map());
  const loadMoreRef = useRef<HTMLButtonElement>(null);
  const enteringFeedTimerRef = useRef<number | null>(null);
  const inProgressScroll = useHScroll();
  const queuedScroll = useHScroll();

  // Only the plain chronological feed grid gets a feed-context marker — the
  // queued/in-progress rows are different lists, so "next" there wouldn't
  // match what /feed/adjacent (and thus the autoplay setting) expects.
  // A feed narrowed to one channel is another list again: the marker cannot say so, and
  // "next" must not wander into the whole feed.
  const handleFeedPlay = useCallback((v: Video) => onPlay(v, selectedChannel ? undefined : {
    version: 1,
    kind: "feed",
    tags: selectedTags,
    showAll,
    sort: feedSort,
  }), [onPlay, selectedTags, showAll, feedSort, selectedChannel]);
  const hScrollWrapRef = useRef<HTMLDivElement>(null);
  const [hCardWidth, setHCardWidth] = useState(220);
  const [hCardMin, setHCardMin] = useState(248);

  useEffect(() => {
    const read = () => setHCardMin(Number.parseInt(getComputedStyle(document.documentElement).getPropertyValue("--video-card-min"), 10) || 248);
    read();
    const unsubscribeChanged = subscribe("video-card-size-changed", read);
    const unsubscribeApplied = subscribe("video-card-size-applied", read);
    return () => { unsubscribeChanged(); unsubscribeApplied(); };
  }, []);

  useEffect(() => {
    const el = hScrollWrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const min = Math.round(hCardMin * MOSAIC_SCALE);
      const gap = MOSAIC_GAP;
      // Match CSS Grid's auto-fill calculation: gaps consume width too.
      // Without them, a 220 px preference could squeeze in one extra card.
      const cols = Math.max(1, Math.floor((w + gap) / (min + gap)));
      setGridColumns(cols);
      setHCardWidth(Math.max(min, Math.floor((w - (cols - 1) * gap) / cols)));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hCardMin]);

  useEffect(() => () => {
    if (enteringFeedTimerRef.current !== null) window.clearTimeout(enteringFeedTimerRef.current);
  }, []);

  const cardFeedbackRef = useRef(new Map<string, CardFeedback>());

  const load = useCallback(async (requestedPage = page) => {
    if (requestedPage === 0) setLoading(true);
    else setLoadingMore(true);
    try {
      const feed = await api.feed({ tags: selectedTags, page: requestedPage, show_all: showAll, sort: feedSort, feed_channel: selectedChannel ?? undefined });
      const rows = feedVideosAfterFeedback(feed.videos, cardFeedbackRef.current, keepWatchedInFeed);
      setVideos((prev) => (requestedPage === 0 ? rows : [...prev, ...rows]));
      setAppearingOrder(requestedPage === 0 ? new Map() : new Map(rows.map((video, index) => [video.video_id, index])));
      setHasMore(feed.videos.length === 40);
      setLoading(false);
    } finally {
      setLoadingMore(false);
    }
  }, [selectedTags, page, showAll, feedSort, keepWatchedInFeed, selectedChannel]);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  const loadTags = useCallback(() =>
    api.tags().then((r) => setTags(r.tags)).catch(console.error), []);

  const loadQueued = useCallback(() =>
    api.watchlist().then((r) => setQueued(shelfVideosAfterFeedback(r.videos, cardFeedbackRef.current))).catch(console.error), []);

  const loadInProgress = useCallback(() =>
    api.inProgress().then((r) => setInProgress(shelfVideosAfterFeedback(r.videos, cardFeedbackRef.current).filter((video) => video.is_short !== 1))).catch(console.error), []);

  const loadDailymotionInProgress = useCallback(async () => {
    try {
      const [{ providers }, held] = await Promise.all([api.searchProviders(), api.dailymotionContinue()]);
      const provider = providers.find((candidate) => candidate.id === "dailymotion") ?? null;
      setDailymotionProvider(provider);
      // A profile that may not be offered the provider is not offered its
      // shelf either: the gate is the registry's, not this page's to repeat.
      const now = Date.now();
      setDailymotionInProgress(provider
        ? held.videos.map((video) => videoFromDailymotion(video, held.progress[video.videoId] ?? null, now))
        : []);
    } catch {
      setDailymotionInProgress([]);
    }
  }, []);

  useEffect(() => {
    loadTags();
    loadQueued();
    loadInProgress();
    void loadDailymotionInProgress();
  }, [loadTags, loadQueued, loadInProgress, loadDailymotionInProgress]);

  const loadSubscriptionState = useCallback(() => {
    setSubscriptionStateLoading(true);
    return api.subscriptionState().then((r) => {
      setHasSubscriptions(r.has_subscriptions);
      setInstanceHasData(r.instance_has_data);
      setSubscriptionStateLoading(false);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    loadSubscriptionState();
    return subscribe("channels-changed", loadSubscriptionState);
  }, [loadSubscriptionState]);

  useEffect(() => subscribe("tags-changed", loadTags), [loadTags]);
  useEffect(() => subscribe("queue-changed", loadQueued), [loadQueued]);

  // Infinite scroll
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !hasMore) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setPage((p) => p + 1); },
      { rootMargin: "200px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, videos]);

  const changeGridSize = (size: GridSize) => {
    setGridSize(size);
    persistGridSize(size);
  };

  const toggleTag = (id: number) => {
    setLoading(true);
    setPage(0);
    setSelectedTags((s) => {
      const next = s.includes(id) ? s.filter((t) => t !== id) : [...s, id];
      sessionStorage.setItem("feedTags", JSON.stringify(next));
      return next;
    });
  };

  const toggleShowAll = () => {
    setLoading(true);
    setPage(0);
    const next = !showAll;
    setShowAll(next);
    if (next) sessionStorage.setItem("feedShowAll", "1");
    else {
      sessionStorage.removeItem("feedShowAll");
      // Hidden tags are only offered while everything is shown; a selection left on one would filter invisibly.
      const hiddenIds = new Set(tags.filter((tag) => tag.hidden_from_filters).map((tag) => tag.id));
      const visibleSelection = selectedTags.filter((id) => !hiddenIds.has(id));
      if (visibleSelection.length !== selectedTags.length) {
        setSelectedTags(visibleSelection);
        sessionStorage.setItem("feedTags", JSON.stringify(visibleSelection));
      }
    }
  };

  const selectChannel = (channelId: string | null) => {
    setLoading(true);
    setPage(0);
    setStoredChannel(channelId);
    if (channelId) sessionStorage.setItem("feedChannel", channelId);
    else sessionStorage.removeItem("feedChannel");
  };

  const clearTags = () => {
    setLoading(true);
    setPage(0);
    setSelectedTags([]);
    sessionStorage.removeItem("feedTags");
  };

  const refresh = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    emit("feed-refresh-started");
    setRefreshing(true);
    try {
      const r = await api.refresh();
      showToast(t("refreshed", { channels: r.channels, added: r.added }));
      setLoading(true);
      setPage(0);
      await load(0);
    } catch (e) {
      showToast(`${t("refreshError")} ${e instanceof Error ? e.message : e}`);
    } finally {
      refreshingRef.current = false;
      emit("feed-refresh-finished");
      setRefreshing(false);
    }
  }, [load, showToast, t]);

  const reloadView = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    emit("feed-refresh-started");
    setLoading(true);
    setPage(0);
    try {
      await Promise.all([
        load(0),
        loadTags(),
        loadQueued(),
        loadInProgress(),
        loadSubscriptionState(),
      ]);
    } catch (error) {
      console.error(error);
    } finally {
      refreshingRef.current = false;
      emit("feed-refresh-finished");
    }
  }, [load, loadTags, loadQueued, loadInProgress, loadSubscriptionState]);

  useEffect(() => subscribe("feed-view-reload-requested", () => { void reloadView(); }), [reloadView]);

  // A profile that keeps watched videos in the feed sees the card stay in place, marked watched,
  // with the full progress bar the watched appearance setting already draws.
  const handleFeedCardChanged = (videoId?: string, feedback?: CardFeedback) => {
    if (videoId && feedback) {
      cardFeedbackRef.current.set(videoId, feedback);
      setQueued((current) => current.filter((video) => video.video_id !== videoId));
      setInProgress((current) => current.filter((video) => video.video_id !== videoId));
    }
    if (videoId && feedback && keepWatchedInFeed && keepsCard(WATCHED_FEEDBACK, feedback)) {
      setVideos((current) => current.map((video) => video.video_id === videoId
        ? videoAfterFeedback(video, feedback)
        : video));
    } else if (videoId) {
      setVideos((current) => current.filter((video) => video.video_id !== videoId));
    }
    loadQueued();
    loadInProgress();
  };

  const handleInProgressChanged = (videoId?: string, feedback?: CardFeedback) => {
    if (!videoId) return;
    if (feedback) cardFeedbackRef.current.set(videoId, feedback);
    setInProgress((current) => current.filter((video) => video.video_id !== videoId));
    setQueued((current) => current.filter((video) => video.video_id !== videoId));
    loadQueued();

    // Both finishing and un-finishing a video take it out of Continue watching. It returns to the
    // chronological grid below either as unwatched again, or — for a profile that keeps watched
    // videos — marked watched.
    const returningFeedback = feedback === "unwatched" || (keepWatchedInFeed && feedback === "watched") ? feedback : null;
    if (!returningFeedback) {
      setVideos((current) => current.filter((video) => video.video_id !== videoId));
      loadInProgress();
      return;
    }

    api.inProgress().then((result) => {
      setVideos((current) => current.map((video) => video.video_id === videoId
        ? videoAfterFeedback(video, returningFeedback)
        : video));
      setEnteringFeedVideoId(videoId);
      setInProgress(shelfVideosAfterFeedback(result.videos, cardFeedbackRef.current).filter((video) => video.is_short !== 1));
      if (enteringFeedTimerRef.current !== null) window.clearTimeout(enteringFeedTimerRef.current);
      enteringFeedTimerRef.current = window.setTimeout(() => setEnteringFeedVideoId(null), 800);
    }).catch(console.error);
  };

  // Time-based queued sections — only show videos that have unlocked. A started one moves to
  // Continue watching instead when the profile lists it there only.
  const now = new Date();
  const startedIds = scheduledProgressPlacement === "continue" ? new Set(inProgress.map((video) => video.video_id)) : null;
  const dueQueuedVideos = queued
    .filter((v) => v.bucket && (!v.show_from || parseAppTimestamp(v.show_from) <= now) && !startedIds?.has(v.video_id))
    .sort((a, b) => {
      const bucketDiff = BUCKET_ORDER.indexOf(a.bucket!) - BUCKET_ORDER.indexOf(b.bucket!);
      if (bucketDiff !== 0) return bucketDiff;
      return parseAppTimestamp(a.show_from ?? 0).getTime() - parseAppTimestamp(b.show_from ?? 0).getTime();
    });
  // A profile requesting a chronological feed keeps partially watched videos
  // in their original position too. The Continue shelf still shows anything
  // outside the loaded feed (for example an external video or a later page).
  const feedIds = new Set(videos.map((video) => video.video_id));
  const continueVideos = keepWatchedInFeed
    ? inProgress.filter((video) => !feedIds.has(video.video_id))
    : inProgress;
  /*
   * One shelf, two origins, merged by rank.
   *
   * Each list arrives in its own order of last watched, and there is no shared
   * instant to sort them against — the library's shelf does not carry one out
   * to the page. Alternating keeps both orders intact and gives neither the
   * head of the shelf for being somebody's.
   */
  const resumable = mergeByRank([
    continueVideos.map((video) => ({ video, provider: null as SearchProviderDescription | null })),
    dailymotionInProgress.map((video) => ({ video, provider: dailymotionProvider })),
  ]);
  const inProgressIds = new Set(continueVideos.map((video) => video.video_id));
  const narrowed = selectedChannel !== null || selectedTags.length > 0;
  // A narrowed feed hides the shelves, so it keeps what they would have held.
  const feedVideos = narrowed ? videos : videos.filter((video) => !inProgressIds.has(video.video_id));
  // Nothing to draw and nothing more to ask for; a later page may still hold something.
  const feedEmpty = feedVideos.length === 0 && (videos.length === 0 || !hasMore);
  const showQueuedSection = dueQueuedVideos.length > 0 && selectedTags.length === 0 && selectedChannel === null;
  const feedDayGroups = feedDayDividers
    ? groupFeedByDay(feedVideos, (video) => feedSort === "arrival" ? video.found_at : video.published_at, new Date(), timeZone)
    : null;
  const feedDayLabel = (group: NonNullable<typeof feedDayGroups>[number]) => t(group.label.kind === "weekday" ? FEED_WEEKDAY_KEYS[group.label.weekday] : FEED_DAY_KEYS[group.label.kind]);
  // The first day names the feed in its headline; the later ones divide it.
  const feedHeadline = feedDayGroups?.[0] ? feedDayLabel(feedDayGroups[0]) : t("feedLatest");
  // Two rows of the feed, or four tiles where a row holds one, come before the shelves.
  const leadCount = Math.max(gridColumns * 2, 4);
  const feedSections = feedDayGroups?.length
    ? feedDayGroups.map((group) => ({ key: group.key, label: feedDayLabel(group), items: group.items }))
    : [{ key: "feed", label: feedHeadline, items: feedVideos }];
  const shelvesShown = !narrowed && (resumable.length > 0 || dueQueuedVideos.length > 0);
  const leadEnd = leadingRowsEnd(feedSections.map((section) => section.items.length), gridColumns, Math.ceil(leadCount / gridColumns));
  const tagFiltersActive = selectedTags.length > 0 || showAll;
  const tagFiltersShown = tagFiltersOpen || tagFiltersActive;
  const inProgressQueue: PlaybackQueueContext = { version: 1, kind: "in-progress" };
  const dueQueuedQueue: PlaybackQueueContext = { version: 1, kind: "watchlist", sort: "schedule", dueOnly: true };
  const renderFeedCard = (v: Video) => (
    <VideoCard
      key={v.video_id}
      video={v}
      onPlay={handleFeedPlay}
      onChanged={handleFeedCardChanged}
      keepAfter={keepWatchedInFeed ? WATCHED_FEEDBACK : undefined}
      entering={v.video_id === enteringFeedVideoId}
      appearOrder={appearingOrder.get(v.video_id)}
      showFoundTime={feedSort === "arrival"}
    />
  );

  // What is already under way waits below the first rows of the feed: the new videos come first.
  const shelves = (
    <>
      <RevealRegion open={resumable.length > 0 && !narrowed}>
        <div className="continue-watching-section">
          <h2 className="feed-section-word">{t("continueWatching")}</h2>
          <div className={`h-scroll-wrap${inProgressScroll.shadowLeft ? " shadow-left" : ""}${inProgressScroll.shadowRight ? " shadow-right" : ""}`}>
            <div
              id="continue-watching-list"
              className={`h-scroll-row h-scroll-row--${gridSize} video-mosaic mobile-preview-row${inProgressExpanded ? " is-expanded" : ""}`}
              ref={inProgressScroll.ref}
            >
              {resumable.map(({ video: v, provider }) => (
                <div key={`${provider?.id ?? "library"}:${v.video_id}`} className="h-scroll-card" style={{ width: hCardWidth }}>
                  {/*
                    Leaving this shelf is not rejecting the video or claiming to
                    have finished it — the two the card already offers. It is "I
                    am not coming back to this one", which is what a remembered
                    position means and the only thing cleared. It belongs in the
                    card's own actions rather than beside them, where it merely
                    fought the menu for the same corner.
                  */}
                  <VideoCard
                    video={v}
                    provider={provider ?? undefined}
                    onPlay={(video) => (provider
                      ? navigate(providerPath(provider.watchPath, video.video_id))
                      : onPlay(video, video.playback_context ?? inProgressQueue))}
                    onChanged={handleInProgressChanged}
                    onRemoveFromContinue={(videoId) => {
                      if (provider) {
                        setDailymotionInProgress((current) => current.filter((video) => video.video_id !== videoId));
                        api.forgetDailymotionProgress(videoId).catch(() => { void loadDailymotionInProgress(); });
                        return;
                      }
                      setInProgress((current) => current.filter((video) => video.video_id !== videoId));
                      api.clearProgress(videoId).catch(() => loadInProgress());
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
          {resumable.length > 3 && (
            <div className="mobile-preview-toggle">
              <Button
                size="sm"
                aria-expanded={inProgressExpanded}
                aria-controls="continue-watching-list"
                onClick={() => setInProgressExpanded((expanded) => !expanded)}
              >
                {t(inProgressExpanded ? "showLess" : "showMore")}
              </Button>
            </div>
          )}
        </div>
      </RevealRegion>

      <RevealRegion open={showQueuedSection}>
        <div className="time-section">
          <h2 className="feed-section-word">{t("navWatchlist")}</h2>
          <div className={`h-scroll-wrap${queuedScroll.shadowLeft ? " shadow-left" : ""}${queuedScroll.shadowRight ? " shadow-right" : ""}`}>
            <div
              id="scheduled-feed-list"
              className={`h-scroll-row h-scroll-row--${gridSize} video-mosaic mobile-preview-row${queuedExpanded ? " is-expanded" : ""}`}
              ref={queuedScroll.ref}
            >
              {dueQueuedVideos.map((v) => (
                <div key={v.video_id} className="h-scroll-card" style={{ width: hCardWidth }}>
                  <VideoCard video={v} onPlay={(video) => onPlay(video, dueQueuedQueue)} onChanged={handleFeedCardChanged} />
                </div>
              ))}
            </div>
          </div>
          {dueQueuedVideos.length > 3 && (
            <div className="mobile-preview-toggle">
              <Button
                size="sm"
                aria-expanded={queuedExpanded}
                aria-controls="scheduled-feed-list"
                onClick={() => setQueuedExpanded((expanded) => !expanded)}
              >
                {t(queuedExpanded ? "showLess" : "showMore")}
              </Button>
            </div>
          )}
        </div>
      </RevealRegion>
    </>
  );
  const feedGrid = (items: Video[]) => <div className={`video-grid video-grid--${gridSize} video-mosaic`}>{items.map(renderFeedCard)}</div>;

  if (!loading && !subscriptionStateLoading && instanceHasData === false) {
    return (
      <>
        <ChildTimeRequestBanner />
        <ChildDownloadRequestBanner />
        <FeedOnboarding />
      </>
    );
  }

  return (
    <>
      <ChildTimeRequestBanner />
      <ChildDownloadRequestBanner />
      <div className="feed-page" ref={hScrollWrapRef}>
      {showRecommendations && <FeedRecommendations columns={gridColumns} gridSize={gridSize} onPlay={onPlay} />}

      <div className="feed-headline">
        <h2 className="feed-section-word">{feedHeadline}</h2>
        {showTopChannels && <ChannelAvatarRow selectedTags={selectedTags} selected={selectedChannel} onSelect={selectChannel} />}
        <div className="feed-headline__tools">
          <IconButton
            variant="ghost"
            className={tagFiltersActive ? "feed-headline__filter is-active" : "feed-headline__filter"}
            label={t("tags")}
            icon={<ListFilter />}
            aria-expanded={tagFiltersShown}
            aria-controls="feed-tag-filters"
            onClick={() => setTagFiltersOpen((open) => !open)}
          />
          <IconButton variant="ghost" label={t("refresh")} icon={<RefreshCw className={refreshing ? "spin" : undefined} />} onClick={refresh} disabled={refreshing} />
        </div>
      </div>
      <RevealRegion open={tagFiltersShown}>
        <div className="toolbar feed-tag-filters" id="feed-tag-filters">
          <TagFilterBar
            tags={showAll ? tags : tags.filter((t) => !t.hidden_from_filters)}
            selected={selectedTags}
            onToggle={toggleTag}
            onClearAll={clearTags}
            suffix={
              <button
                className={`chip${showAll ? " active" : ""}`}
                onClick={toggleShowAll}
                title={t("showAll")}
              >
                <Eye size={13} />
                {t("showAll")}
              </button>
            }
          />
        </div>
      </RevealRegion>

      {videos.length === 0 && (loading || (selectedTags.length === 0 && subscriptionStateLoading)) ? (
        <VideoGridSkeleton count={leadCount} gridSize={gridSize} mosaic />
      ) : feedEmpty ? (
        <>
        {shelves}
        {hasSubscriptions === false ? (
          <EmptyState
            art={<EmptyArt scene="noSubscriptions" />}
            title={t("feedEmptyNotFollowingTitle")}
            description={t("feedEmptyNotFollowingDescription")}
            action={<ButtonLink variant="primary" to="/subscriptions" leadingIcon={<Plus size={16} />}>{t("feedOnboardingAddChannels")}</ButtonLink>}
          />
        ) : selectedChannel !== null ? (
          <EmptyState
            icon={<Inbox />}
            title={t("feedEmptyChannelTitle")}
            description={t("feedEmptyChannelDescription")}
            action={<Button onClick={() => selectChannel(null)}>{t("feedEmptyChannelAction")}</Button>}
          />
        ) : selectedTags.length > 0 ? (
          <EmptyState
            icon={<Inbox />}
            title={t("feedEmptyNoTagMatchTitle")}
            description={t("feedEmptyNoTagMatchDescription")}
            action={<Button onClick={clearTags}>{t("feedEmptyNoTagMatchAction")}</Button>}
          />
        ) : (
          <EmptyState
            art={<EmptyArt scene="inboxZero" />}
            title={t("feedEmptyCaughtUpTitle")}
            description={t("feedEmptyCaughtUpDescription")}
          />
        )}
        </>
      ) : (
        <>
          {feedSections.map((section, index) => {
            const holdsShelves = index === leadEnd.group;
            const split = holdsShelves && shelvesShown ? leadEnd.items : section.items.length;
            return (
              <Fragment key={section.key}>
                {index > 0 && <h2 className="feed-section-word">{section.label}</h2>}
                {feedGrid(section.items.slice(0, split))}
                {holdsShelves && shelves}
                {section.items.length > split && <>
                  <h2 className="feed-section-word">{section.label}</h2>
                  {feedGrid(section.items.slice(split))}
                </>}
              </Fragment>
            );
          })}
          {loadingMore && <VideoGridSkeleton count={gridColumns} gridSize={gridSize} mosaic />}
          {hasMore && !loadingMore && (
            <div className="load-more">
              <Button ref={loadMoreRef} onClick={() => setPage((p) => p + 1)}>{t("loadMore")}</Button>
            </div>
          )}
        </>
      )}
      </div>
    </>
  );
}
