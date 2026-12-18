---
name: BarTube
description: A wall of video on sea-slate, with almost no words.
colors:
  accent: "#6ea6d8"
  on-accent: "#0f1a21"
  live: "#f2293a"
  live-text: "#ff7a84"
  bg: "#101c24"
  surface: "#172630"
  surface-2: "#20333f"
  surface-3: "#304957"
  text: "#dde1e1"
  text-2: "#9eabb2"
  text-3: "#8796a0"
typography:
  wordmark:
    fontFamily: "Onest, Roboto, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 300
    letterSpacing: "0.14em"
  section-word:
    fontFamily: "Onest, Roboto, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 300
    lineHeight: 1.3
    letterSpacing: "0.14em"
  channel-word:
    fontFamily: "Onest, Roboto, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 300
    letterSpacing: "0.08em"
  tile-title:
    fontFamily: "Onest, Roboto, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 300
    lineHeight: 1.5
    letterSpacing: "0.01em"
  lead-title:
    fontFamily: "Onest, Roboto, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 300
    lineHeight: "19.5px"
    letterSpacing: "0.01em"
  watch-title:
    fontFamily: "Onest, Roboto, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 400
    lineHeight: 1.35
  body:
    fontFamily: "Onest, Roboto, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
rounded:
  media: "0px"
spacing:
  mosaic-gap: "4px"
  mosaic-row-gap: "14px"
  mosaic-inset: "12px"
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-5: "20px"
  space-6: "24px"
components:
  mosaic-tile:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    typography: "{typography.tile-title}"
    rounded: "{rounded.media}"
    padding: "7px 12px 0"
  channel-word:
    textColor: "{colors.text-2}"
    typography: "{typography.channel-word}"
    rounded: "{rounded.media}"
    padding: "6px 11px"
  channel-word-active:
    textColor: "{colors.accent}"
  top-bar:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    height: "58px"
  search-field:
    textColor: "{colors.text}"
    rounded: "{rounded.media}"
    height: "36px"
    width: "340px"
  watch-action-group:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.media}"
    height: "34px"
---

# Design System: BarTube

The product interface in `ui/`. The marketing site in `pages/` is separate. Recorded from source on 2026-12-18, after the finish review of the feed, shell and watch page. Component APIs are inventoried in `ui/DESIGN_SYSTEM.md`; working rules are in `AGENTS.md`.

## Overview

**Creative North Star: "Slate Mosaic"**

The main page is a wall of video with almost no words. Square thumbnails sit a hairline apart on a dark sea-slate ground and run to both edges of the window. The pictures carry the colour; the interface is fog-grey type, small, thin and widely spaced, with one cold blue for whatever is active.

A video is recognised by its picture, confirmed by one line of title, and played with a click. Everything else about it waits for the pointer or the keyboard.

**Key Characteristics:**

- Dark only: one slate ground, three tonal steps above it.
- Tiles without a card: no fill, border, rounding or shadow.
- One line of words per tile.
- Few labels, thin and widely tracked, in sentence case.
- Chrome kept to a slim bar: menu, name, search, avatar.

**Current state.** The feed, the app shell, the watch page, the channel page and search were built for this look. Every other page was only rethemed through tokens and keeps its older layout, two-line cards and heavier type. That is unfinished conversion, not a rule.

## Colors

Cold and quiet, so that thumbnails are the brightest thing on screen. Use the CSS variables of the same name from `ui/src/styles/tokens.css`, never the hex.

### Primary

- **Cold Blue** (`--accent`): the chosen channel word, active navigation, progress, focus rings, unread dots, and the hover of a section link. Content on a solid accent fill uses `--on-accent`, which is near-black: white reaches only 2.6:1.

### Secondary

- **Signal Red** (`--live`): what is live now, always as a small dot or badge with a word or the channel name beside it. It is also the failure colour for failed downloads, rejected PINs and destructive hovers. Where red has to be words, use `--live-text`: `--live` itself reaches only 4.25:1 on the ground.

### Neutral

- **Sea Slate** (`--bg`): the page, the top bar and the space between tiles.
- **Slate steps** (`--surface`, `--surface-2`, `--surface-3`): panels and row hover; then controls, overlays and skeletons; then hairlines, pressed states and scrollbars.
- **Fog** (`--text`): titles, section words, primary actions.
- **Mist** (`--text-2`): channels, dates, resting channel words.
- **Haze** (`--text-3`): placeholders and minor notes. It is 5.7:1 on `--bg` and 4.3:1 on `--surface-2`, so keep small text in it off the lighter steps.

### Named Rules

**The One Blue Rule.** Blue means active, focused or progressed. It never decorates.

**The Red Is Live Rule.** Outside failures, red means live. Played time is blue everywhere: thumbnails, hover preview and player.

## Typography

**Font:** Onest, self-hosted as one variable file per script (Latin, Latin extended, Cyrillic). Japanese falls back to the system font. The user can replace the family in settings (`--app-font-family`), so layouts must not depend on Onest's widths.

**Character:** thin and small. Weight 300 carries the feed and shell; hierarchy comes from tracking, colour and position, not size or boldness.

### Hierarchy

- **Wordmark** (300, 16px, wide): the app name in the top bar.
- **Section word** (300, 14px, wide): "Recommendations", "Latest", a day, "Continue watching", and the related panel's heading.
- **Channel word** (300, 13px, half-wide): the channels beside the feed headline.
- **Tile title** (300, 13px; 15px on the lead tile): one line, ellipsis.
- **Watch title** (400, 21px, balanced): the only large type.
- **Related title** (400, 13px, two lines) and **body** (400, 14px).
- **Meta** (11–12.5px): channels, dates, duration.

### Named Rules

**The Wide Label Rule.** Wide tracking (`--label-tracking`) belongs only to the few words that label the page. Titles, body text and buttons use normal tracking.

**The Sentence Case Rule.** New labels are sentence case, neither uppercase nor all-lowercase.

## Layout

### Mosaic

Use `video-grid video-mosaic`. Columns auto-fill at the card width chosen in settings: the 248px default gives five columns at 1440px and seven at 1920px. Never hard-code a column count. Tiles are 4px apart across and 14px apart down, where the title line sits.

- **Lead tile:** `video-mosaic--lead` makes the first tile two columns by two rows. Use it only from four columns up, and only when the remaining tiles fill both rows; `feedRecommendedLogic.ts` decides. Three columns show one plain row, fewer show two. It asks for YouTube's 1280px image.
- **The inset:** every word of the page, including titles, section words and the channel row, starts 12px inside the tile's outer edge (`--mosaic-inset`). The page itself stops 4px from the window.
- **Two copies to keep in step:** `FeedPage.tsx` repeats the gap (4) from the CSS.

### Main page order

1. **Recommendations**, when that plugin is enabled: two rows, heading linking to the full page, no explanation.
2. **The feed headline:** "Latest" (or the first day's name when day dividers are on), then "All" and the channels as words, then the tag filter and refresh icons.
3. **Two rows of the feed** (at least four tiles).
4. **Continue watching** and the due **Scheduled** videos, as horizontal rows of the same tiles.
5. **The rest of the feed**, under its headline again, divided by day when that setting is on.

New videos come before unfinished ones. Choosing a channel or tag hides the shelves and keeps the recommendations.

### Mosaic pages

Wrap the page in `MosaicPage`, label its parts with `MosaicWord`, and put filters and tools on a `MosaicHeadline` with `Tabs variant="words"` (`ui/src/components/MosaicPage.tsx`).

- **Channel:** banner to both edges, then one compact header: avatar, name, numbers, one line of description that opens to the rest, tags. Tabs are words with plain counts; the search beside them is underlined like the one in the top bar. Tiles show the date on hover, never the channel.
- **Search:** what the library has, then "Results" with the sources as words. Channels are people in a row, not cards. Tiles here keep a second line (channel, views, age), because the channel is often unknown. No other mosaic of the library has a second line; one that needs it sets `--mosaic-words` so the action bar moves down.
- **History, Liked, Rejected, Live, Recommendations, playlists:** a `PageHeader` with the page's name, then the tiles. Days, "Live now" and channels are `MosaicWord`s. The one filter or tool a page has sits at the end of its header. Why something is recommended is one quiet line of names, not chips.
- **Scheduled:** rows, not tiles, because the time of each video is the point. The pictures are 168px wide and start where tiles start.
- **A playlist from YouTube:** its picture, name, channel and buttons stand on the page itself, without a panel.
- **Dailymotion:** the same grid with its own tile (`DailymotionCard`), which keeps the channel on a second line.

### Pages that are not video

Subscriptions, Downloads, Bookmarks, Pulse, Clean up and Settings keep the normal content gutter. Channels are people: picture, name, numbers and tags with no box around them, in columns of at least 260px. Pulse draws time in the accent, Shorts in sand (`--insights-shorts`) and live in `--live`; its panels use the `--card-*` tokens.

### Watch page

Player and a 380px related panel, 24px apart, up to 1750px wide. Above 1280px the panel is sticky and scrolls on its own; below it, the panel drops under the player and the player sticks instead. Theater mode runs full width, with related videos in a grid underneath.

### Breakpoints

| Width | What changes |
| --- | --- |
| 1280px | the related panel moves under the player |
| 760px | the sidebar becomes a drawer; content gutter goes from 32px to 8px; shelves show three tiles and "Show more" |
| 640px | search collapses to an icon and then takes the whole top bar |
| 480px | tighter top bar |

The mosaic needs no breakpoint. Settings sections and thumbnail actions respond to their container, not the window. The spacing scale is `--space-1` to `--space-6`.

## Elevation & Depth

The page is flat; depth is tonal. Tiles, page sections and the top bar cast no shadow. Only things that float over the page do: popovers and menus (`0 4px 24px rgba(0,0,0,.55)`), dialogs (`0 16px 48px rgba(0,0,0,.55)`), toasts and the mobile drawer. The bar is the ground at 88% with a 10px blur.

Panels paint from the `--card-*` tokens in `surfaces.css`, so the user's optional card material or tint applies. Use `--card-bg` and `--card-shadow` rather than a fixed colour for a new panel.

## Shapes

Everything is square (`--radius`, 0px): tiles, player, buttons, fields, chips, badges, popovers, dialogs and settings sections. Circles are for people and dots: avatars, live dots, unread dots. Switches and slider handles stay round, so a switch never reads as a checkbox, and so do the few controls that float over a playing video. Fields on the bare page are a hairline under the text, as in search.

Write `var(--radius)`, never a literal radius. A skeleton needs none.

## Components

### Mosaic tile

A thumbnail and one title line, from `VideoCard` inside a mosaic. The duration chip is always visible at the lower right. Hover or focus anywhere in the tile fades in channel and date at the end of the title line, and the action handle on the picture; nothing moves down. Without a hover pointer the channel and date are always shown. With the "bar, always visible" action setting, the actions are one line of bare icons under the title. The avatar is not drawn. Watch progress is a 3px blue bar along the bottom edge.

### Word tabs

`<Tabs variant="words">`: plain words on one scrolling line, fading at the cut edge. Resting words are Mist, hover is Fog, the chosen one is Cold Blue with a 1px underline. A live channel carries a red dot before its name. The chosen word is scrolled into view. Use it to narrow content in place; settings tabs and filter chips keep their own variants.

### Top bar and avatar menu

Left to right: menu button, app name, search, avatar. The name comes from the `app_name` setting, so never hard-code it. The plain logo mark is hidden; the incognito and seasonal marks still appear, and an extension button shows only while the companion extension is connected. The sidebar is closed until the user opens it, and the browser remembers.

Everything else lives in the avatar menu: profiles, notifications, play queue, view options (card size, feed sort, incognito, clean up feed), manage profiles and log out. Items appear according to permissions. One blue dot on the avatar says something is waiting, and its accessible label says what and how many. Do not add icons to the bar; add a menu item.

### Watch page and related panel

Title, then channel beside square action groups (buttons inside a group touch, split by a hairline), then a flat description block. A related row is a 168px square thumbnail, a two-line title, channel and date, and a quiet row of icon actions under the words, never over them.

### Buttons and fields

Reuse `Button`, `IconButton`, `Input` and `Select`. Primary is Fog with Slate text, not blue. Default height is 36px, compact 30px. Ghost icon buttons serve page tools.

### Settings

Settings are composed only of `SettingsSection`, `SettingRow`, `Field` and the shared controls. No raw controls or one-off layout. If a pattern is missing, extend `components/ui` first.

### Loading, empty and narrowed states

- **Loading:** `VideoGridSkeleton` with `mosaic` (or `mosaic="lead"`) has the same boxes as the loaded tiles, so nothing jumps. The recommendation block is drawn at once; other skeletons wait 200ms. The headline and channels stay usable.
- **Failed or empty recommendations:** the block disappears without a message.
- **Narrowed to nothing:** plain `EmptyState` icon, one line of explanation and a button that undoes the filter.
- **No subscriptions, or caught up:** illustrated `EmptyState`. See `docs/illustrations.md` before adding another.

### Motion

Short and functional: 140–180ms fades for state, 160ms for popovers, 260ms for newly loaded tiles. Under `prefers-reduced-motion`, remove movement, shimmer and looping pulses, and keep the state change.

## Do's and Don'ts

### Do:

- **Do** let the thumbnail be the loudest thing on the page.
- **Do** change the look in `tokens.css` first, then `components/ui`, then the owning component or page.
- **Do** give every control a visible `:focus-visible` (2px Cold Blue outline; a hairline field turns its line blue instead) and a localized label.
- **Do** make everything work by keyboard and without hover: whatever hover reveals, focus reveals too, and touch shows it outright.
- **Do** translate every new string into all 9 locales (en, pl, de, fr, es, pt-BR, ru, ja, hu) in the same change, and check the longest one fits.
- **Do** keep card width, UI font, app name, icon colour, seasonal themes and card materials working.

### Don't:

- **Don't** put a fill, border, radius or shadow around a mosaic tile.
- **Don't** add a second line, an avatar or a permanent menu button under a mosaic tile.
- **Don't** use wide tracking on titles, body text or buttons.
- **Don't** use blue as decoration, or red for progress or emphasis.
- **Don't** write colours from the old neutral palette (`#0f0f0f` and its greys) as surfaces.
- **Don't** restyle a shared control from a page stylesheet to make it fit.
