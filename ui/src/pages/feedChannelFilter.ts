import type { Channel } from "../api";

/** Match the feed's ANY-tag semantics for the channel row. */
export function filterChannelsByTags(channels: Channel[], selectedTags: number[]): Channel[] {
  if (selectedTags.length === 0) return channels;
  const selected = new Set(selectedTags);
  return channels.filter((channel) => channel.tags.some((tag) => selected.has(tag.id)));
}

/** The channel that narrows the feed is always offered, even when the list moved on: first, where it is seen. */
export function withSelectedChannel<T extends { channel_id: string }>(channels: readonly T[], selected: T | null): T[] {
  if (!selected || channels.some((channel) => channel.channel_id === selected.channel_id)) return [...channels];
  return [selected, ...channels];
}
