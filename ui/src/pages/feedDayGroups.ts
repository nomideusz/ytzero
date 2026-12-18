import { appDayKey, calendarDayDifference } from "../dateTime";

/** Days, counted back from today, that get their own label; older videos share "Earlier". */
export const FEED_DAY_LABELLED_DAYS = 7;

export type FeedDayLabel =
  | { kind: "today" }
  | { kind: "yesterday" }
  | { kind: "beforeYesterday" }
  /** 0 = Sunday … 6 = Saturday, for days three to six back. */
  | { kind: "weekday"; weekday: number }
  | { kind: "earlier" };

export type FeedDayGroup<T> = { key: string; label: FeedDayLabel; items: T[] };

function labelForDay(day: string, today: string): { key: string; label: FeedDayLabel } {
  // A premiere or clock skew can date a video after today; it still belongs to today.
  const daysAgo = Math.max(0, calendarDayDifference(today, day));
  if (daysAgo >= FEED_DAY_LABELLED_DAYS) return { key: "earlier", label: { kind: "earlier" } };
  if (daysAgo === 0) return { key: today, label: { kind: "today" } };
  if (daysAgo === 1) return { key: day, label: { kind: "yesterday" } };
  if (daysAgo === 2) return { key: day, label: { kind: "beforeYesterday" } };
  return { key: day, label: { kind: "weekday", weekday: new Date(`${day}T12:00:00Z`).getUTCDay() } };
}

/**
 * Splits an already date-ordered feed into consecutive day groups without
 * reordering it. An item without a date joins the group it appears in, so it
 * never opens a duplicate label.
 */
export function groupFeedByDay<T>(
  items: readonly T[],
  dateOf: (item: T) => string | null | undefined,
  now: Date,
  timeZone: string,
): FeedDayGroup<T>[] {
  const today = appDayKey(now, timeZone);
  const groups: FeedDayGroup<T>[] = [];
  for (const item of items) {
    const value = dateOf(item);
    const current = groups[groups.length - 1];
    if (!value) {
      if (current) current.items.push(item);
      else groups.push({ key: "earlier", label: { kind: "earlier" }, items: [item] });
      continue;
    }
    const { key, label } = labelForDay(appDayKey(value, timeZone), today);
    if (current?.key === key) current.items.push(item);
    else groups.push({ key, label, items: [item] });
  }
  return groups;
}

/**
 * Where the first `rows` rows of the feed end. Every day starts its own row, so a short
 * day uses one up; `items` is how many tiles of group `group` still belong to those rows.
 */
export function leadingRowsEnd(groupSizes: readonly number[], columns: number, rows: number): { group: number; items: number } {
  const safeColumns = Math.max(1, Math.floor(columns));
  let left = rows;
  for (let group = 0; group < groupSizes.length; group += 1) {
    const groupRows = Math.ceil(groupSizes[group] / safeColumns);
    if (groupRows >= left) return { group, items: Math.min(groupSizes[group], left * safeColumns) };
    left -= groupRows;
  }
  const last = Math.max(0, groupSizes.length - 1);
  return { group: last, items: groupSizes[last] ?? 0 };
}
