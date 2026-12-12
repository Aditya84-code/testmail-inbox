---
# Design tokens. Sections below refer to them as {colors.accent}, {radius.md}, and so on.
name: Testmail Inbox: Midnight Console
version: 2
# `colors` is the dark theme (the default). `colors-light` overrides the same tokens.
colors:
  # Surfaces: a ladder from darkest to lightest. Depth comes from these steps, never from shadows.
  canvas: "#0B0D10"          # app background, top bar
  surface-1: "#12151A"       # sidebar, email list, reading pane header
  surface-2: "#171B21"       # hovered row, inputs, cards, segmented control track
  surface-3: "#1E232B"       # selected row, command bar, menus, popovers
  surface-4: "#252B34"       # pressed states, active segment, tooltip
  # Lines
  hairline: "#262B33"        # default 1px borders and dividers
  hairline-strong: "#353C47" # input borders, focused or hovered panels
  # Text
  ink: "#E6E9EE"             # primary text, unread subjects, headings
  ink-muted: "#8B93A1"       # read rows, snippets, meta, icons
  ink-subtle: "#5C6470"      # placeholders, disabled, counts at rest (never for body text)
  # Accent: one colour, used sparingly
  accent: "#3DDC97"          # mint: unread dot, live indicator, primary button, focus ring, active nav marker
  accent-hover: "#5BE6A9"
  accent-pressed: "#2FC283"
  accent-soft: "rgba(61, 220, 151, 0.12)" # selected-tag background, new-email row flash
  on-accent: "#04130C"       # text on mint
  # States (system feedback only, never decoration)
  danger: "#F26D6D"
  danger-soft: "rgba(242, 109, 109, 0.12)"
  warning: "#E5B454"
  warning-soft: "rgba(229, 180, 84, 0.12)"
  star: "#E5B454"            # starred icon reuses warning amber
  # Email body
  paper: "#FFFFFF"           # background behind rendered HTML emails
  scrim: "rgba(5, 6, 8, 0.72)" # behind command bar and dialogs
colors-light:
  # Same ladder, stepping darker one level at a time (adjacent steps ~1.06:1). No pure white chrome.
  canvas: "#F7F8FA"
  surface-1: "#F1F3F6"
  surface-2: "#EAEDF1"
  surface-3: "#E2E6EB"
  surface-4: "#D9DEE5"
  hairline: "#D5DAE1"
  hairline-strong: "#C2C9D2"
  ink: "#15181D"             # 13.2:1 on surface-4, 16.7:1 on canvas
  ink-muted: "#535B67"       # 5.1:1 on surface-4, 6.5:1 on canvas
  ink-subtle: "#8A929E"      # placeholders only, not AA
  accent: "#05663F"          # deep mint: 5.2:1 on surface-4, 4.9:1 on accent-soft over surface-3
  accent-hover: "#045936"
  accent-pressed: "#034C2E"
  accent-soft: "rgba(5, 102, 63, 0.10)"
  on-accent: "#F3FBF7"       # 6.7:1 on accent
  danger: "#A92B2B"
  danger-soft: "rgba(169, 43, 43, 0.10)"
  warning: "#7E5400"
  warning-soft: "rgba(126, 84, 0, 0.10)"
  star: "#7E5400"
  paper: "#FFFFFF"           # unchanged: emails always render on white
  scrim: "rgba(17, 20, 24, 0.36)"
typography:
  sans: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
  mono: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
  features: "'cv11', 'ss01', 'tnum'"   # Inter: single-storey a off, tabular numbers on
  scale:
    title:      { family: sans, size: 20px, weight: 600, line-height: 1.3,  tracking: -0.015em }
    heading:    { family: sans, size: 15px, weight: 600, line-height: 1.4,  tracking: -0.01em }
    body:       { family: sans, size: 14px, weight: 400, line-height: 1.55, tracking: 0 }
    row:        { family: sans, size: 13px, weight: 400, line-height: 1.4,  tracking: 0 }
    row-strong: { family: sans, size: 13px, weight: 600, line-height: 1.4,  tracking: 0 }
    label:      { family: sans, size: 12px, weight: 500, line-height: 1.3,  tracking: 0 }
    eyebrow:    { family: sans, size: 11px, weight: 600, line-height: 1.2,  tracking: 0.06em, case: uppercase }
    mono:       { family: mono, size: 12px, weight: 400, line-height: 1.5,  tracking: 0 }
    mono-sm:    { family: mono, size: 11px, weight: 500, line-height: 1.3,  tracking: 0 }
    kbd:        { family: mono, size: 11px, weight: 500, line-height: 1,    tracking: 0 }
radius:
  xs: 4px      # tag chips, kbd hints, count badges
  sm: 6px      # buttons, inputs, rows, menu items
  md: 8px      # panels, popovers, cards
  lg: 12px     # command bar, dialogs, sign-in card
  full: 9999px # live dot, unread dot, avatars
spacing: [2, 4, 6, 8, 12, 16, 20, 24, 32, 48]
layout:
  topbar-height: 48px
  sidebar-width: 232px
  list-width: 420px          # resizable 340–560px
  row-height: 36px
  reading-max-width: 760px
motion:
  fast: 120ms
  base: 180ms
  easing: "cubic-bezier(0.2, 0, 0, 1)"
---

# How Testmail Inbox is designed

## Overview

**Midnight Console** is a calm, fast tool for reading test emails. It looks like a developer console, not a consumer mail app.

- **Dark first, light too.** Dark is the default: a near-black canvas with four surface steps for depth. A light theme mirrors it on a soft off-white canvas (see **Themes**). There are no shadows in either.
- **One accent.** Mint `{colors.accent}` means "alive or new": unread, live, focus, and the one primary action. Everything else is grayscale.
- **Dense and keyboard-first.** Single-line 36px rows. Search, tags, and actions are all reachable from a ⌘K command bar.
- **Data in mono.** Addresses, tags, IDs, and times use JetBrains Mono, because they are values to copy and compare.
- **The email is the content.** The app UI stays quiet. The rendered email sits on its own white paper so its design shows as the sender meant it.

This is **not** a Gmail look-alike. Do not use colourful avatars, a big "Compose" button, red unread counts, a white chrome, or rounded pill search fields.

## Colors

| Token | Value | Use |
|---|---|---|
| `canvas` | `#0B0D10` | App background and top bar |
| `surface-1` | `#12151A` | Sidebar, email list, reading pane |
| `surface-2` | `#171B21` | Row hover, inputs, cards |
| `surface-3` | `#1E232B` | Selected row, command bar, menus |
| `surface-4` | `#252B34` | Pressed state, active segment, tooltip |
| `hairline` | `#262B33` | All default borders and dividers |
| `hairline-strong` | `#353C47` | Input borders, hovered panels |
| `ink` | `#E6E9EE` | Primary text, unread subjects |
| `ink-muted` | `#8B93A1` | Read rows, snippets, meta, icons |
| `ink-subtle` | `#5C6470` | Placeholders, disabled, resting counts |
| `accent` | `#3DDC97` | Unread dot, live dot, primary button, focus ring |
| `accent-soft` | `rgba(61,220,151,.12)` | Selected tag, new-row flash |
| `on-accent` | `#04130C` | Text on mint |
| `danger` | `#F26D6D` | Sync errors, sign-in errors |
| `warning` / `star` | `#E5B454` | Warnings, starred icon |
| `paper` | `#FFFFFF` | Behind rendered HTML emails |

The table lists dark values. Light values are in `colors-light` and under **Themes**.

Rules:
- **Mint is for state, not decoration.** Use it only for unread, live, focus, the active nav marker, and the single primary button on a screen. Never fill a panel, a card, or a large area with mint.
- **Surfaces step up, one level at a time.** A menu on `surface-1` uses `surface-3`. Do not skip from `canvas` straight to `surface-4`.
- **Read vs unread is shown by text, not by colour blocks.** Unread: `ink` + `row-strong` + mint dot. Read: `ink-muted` + `row`.
- **Contrast:** `ink` and `ink-muted` pass WCAG AA on every surface, in both themes. `ink-subtle` does **not** pass for body text, so use it only for placeholders, disabled items, and decorative counts.
- Never use pure `#000000` for the canvas or text, and never use pure `#FFFFFF` for text or the canvas. `paper` is the only pure white, and only behind email bodies.

## Themes

- **Preference:** `system` (default), `light`, or `dark`, stored in `localStorage` under `theme`. `system` follows `prefers-color-scheme` and updates live when the OS changes.
- **Mechanism:** `:root` holds the dark tokens with `color-scheme: dark`. `:root[data-theme="light"]` overrides every colour token and sets `color-scheme: light`. Components only ever use tokens, so they need no theme logic.
- **No flash:** a tiny blocking inline script in `<head>` resolves the preference and sets `html[data-theme]` before first paint. `<html>` has `suppressHydrationWarning`. `ThemeProvider` (`components/theme/`) keeps the attribute in sync afterwards (`useTheme()` → `{ preference, resolved, setPreference }`).
- **Toggle:** a ghost icon button in the top bar (monitor / sun / moon) cycles system → light → dark. It is also in the command bar (`ACTIONS` → Toggle theme), on the `t` key, and in a corner of the sign-in pages.
- **Light mode rules:** the ladder steps *darker* from `canvas` to `surface-4`, one level at a time. Mint is darkened to `#05663F` so mint text and the focus ring pass AA; `on-accent` becomes near-white. `paper` stays white and keeps its 1px `hairline` border so the email stays distinct from the off-white canvas.

| Token | Light | Contrast (worst surface) |
|---|---|---|
| `canvas` / `surface-1..4` | `#F7F8FA` `#F1F3F6` `#EAEDF1` `#E2E6EB` `#D9DEE5` | |
| `hairline` / `hairline-strong` | `#D5DAE1` / `#C2C9D2` | |
| `ink` | `#15181D` | 13.2:1 on `surface-4` |
| `ink-muted` | `#535B67` | 5.1:1 on `surface-4` |
| `ink-subtle` | `#8A929E` | 2.3:1 (placeholders only) |
| `accent` | `#05663F` (hover `#045936`, pressed `#034C2E`) | 5.2:1 on `surface-4` |
| `on-accent` | `#F3FBF7` | 6.7:1 on `accent` |
| `danger` | `#A92B2B` | 5.1:1 on `surface-4` |
| `warning` / `star` | `#7E5400` | 4.9:1 on `surface-4` |
| `scrim` | `rgba(17,20,24,.36)` | |

## Typography

- **Inter** for all UI text, with `font-feature-settings: 'cv11', 'ss01', 'tnum'` so numbers line up in counts and times.
- **JetBrains Mono** for: email addresses, tags (`#signup`), message IDs, times in the list (`2m`, `14:02`), raw JSON, headers, and keyboard hints.
- Load both with `next/font` (`Inter` and `JetBrains_Mono`) and expose them as `--font-sans` and `--font-mono`.

| Role | Spec | Where |
|---|---|---|
| `title` | 20 / 600 / 1.3 / −0.015em | Subject in the reading pane, sign-in heading |
| `heading` | 15 / 600 / 1.4 | Panel titles, dialog titles |
| `body` | 14 / 400 / 1.55 | Plain-text email view, settings text |
| `row-strong` | 13 / 600 | Unread sender and subject |
| `row` | 13 / 400 | Read rows, sidebar items, buttons |
| `label` | 12 / 500 | Meta lines, form labels, tooltips |
| `eyebrow` | 11 / 600 / +0.06em / UPPERCASE | Sidebar group titles (`TAGS`) |
| `mono` | 12 / 400 | Addresses, raw JSON, plain headers |
| `mono-sm` | 11 / 500 | Tag chips, list times, counts |

Rules: only weights 400, 500, and 600. No 700. No italics in the UI. Sizes never go below 11px.

## Layout

Three columns on desktop, with fixed chrome and scrolling content:

```
┌ topbar 48px ─────────────────────────────────────────────────────────────┐
│ ◆ inbox   ns.abc12            [ ⌘K  Search or jump… ]          ● live  ⎋ │
├ sidebar 232 ─┬ list 420 (resizable) ─────┬ reading pane (flex) ──────────┤
│ VIEWS        │ #signup              4    │ Verify your email          ☆  │
│ ▸ All   1284 │ ● acme-bot  Verify yo… 2m │ acme-bot <no-reply@acme.dev>  │
│ ▸ Unread  12 │   stripe    Receipt #… 1h │ → ns.signup@inbox.testmail…  ⧉│
│ ▸ Starred  3 │ #stripe              1    │ #signup · 14:02 · 12 Dec 2026 │
│ TAGS         │   github    [repo] PR… 3h │ [ html │ text ]   📎 1        │
│ #signup    4 │                           │ ┌ paper ────────────────────┐ │
│ #reset     2 │                           │ │  rendered email           │ │
│ #orders   31 │ 1–50 of 1,284    ‹  ›     │ └───────────────────────────┘ │
└──────────────┴───────────────────────────┴───────────────────────────────┘
```

- **Top bar:** `canvas`, 48px tall, 1px `hairline` bottom border. It holds the wordmark, the namespace in `mono`, the command-bar trigger (centre, 420px wide), the live indicator, and sign-out.
- **Columns** are separated by 1px `hairline` borders, never by gaps or shadows. Sidebar and list are `surface-1`. The reading pane is `surface-1`, and its email body sits on `paper`.
- The **list** width can be dragged from 340 to 560px. Save the width in `localStorage`.
- The **reading pane** content is centred with a max width of 760px and 24px side padding.
- **Spacing** uses the scale `{spacing}` only (2, 4, 6, 8, 12, 16, 20, 24, 32, 48). Panel padding is 12px (sidebar, list) or 24px (reading pane). Do not invent values in between.
- **Tag groups:** the list is grouped by tag (the server orders by tag, then newest first). Each group has a sticky 28px header: `#tag` in `mono-sm` `ink-muted`, the count right-aligned in `mono-sm` `ink-subtle`, and `N unread` in `ink` when above 0. Rows carry no tag chip.

## Elevation & depth

- **No box-shadows.** Depth comes only from the surface ladder plus a 1px hairline.
- Floating layers (command bar, menus, tooltips, toasts) use `surface-3` or `surface-4`, a 1px `hairline-strong` border, and a `scrim` behind modals.
- **Focus:** 2px `accent` outline with a 2px offset (`outline: 2px solid var(--accent); outline-offset: 2px`). Every focusable element must show it under `:focus-visible`.

## Shapes

- Rows, buttons, inputs, menu items: `{radius.sm}` (6px).
- Panels, popovers, the email paper: `{radius.md}` (8px).
- Command bar, dialogs, sign-in card: `{radius.lg}` (12px).
- Tag chips, kbd hints, count badges: `{radius.xs}` (4px).
- Dots and avatars: `{radius.full}`.
- Never use pill-shaped buttons or pill search fields.

## Components

### Email row (list)
- Height 36px, padding 0 12px, `radius.sm`, a 1px gap between rows.
- Layout: `[unread dot 6px] [star 14px] [sender 140px, truncate] [subject — snippet, flex, truncate] [📎] [time, mono-sm, right]`.
- **Unread:** mint dot, sender and subject in `row-strong` `ink`, snippet in `ink-muted`.
- **Read:** no dot (keep the space), all text `ink-muted`, subject in `row`.
- **Hover:** `surface-2`, and row actions appear on the right in place of the time (star, mark read/unread, copy address). **Selected:** `surface-3`, plus a 2px mint bar on the left edge. **Checked** (bulk mode): checkbox replaces the dot, and the row is `surface-2`.
- **New email arrives:** the row slides in from the top (`motion.base`), and its background flashes `accent-soft`, then fades out over 1.2s.

### Sidebar
- Group titles in `eyebrow` `ink-subtle` (`VIEWS`, `TAGS`).
- Items: 30px tall, `row` `ink-muted`, icon 16px, count right-aligned in `mono-sm` `ink-subtle`.
- **Active item:** `surface-3`, `ink` text, a 2px mint marker on the left. The Unread count turns `ink` when it is above 0. Count badges are never red.
- Tags show as `#name` in `mono`. Hovering a tag shows a copy button that copies `ns.tag@inbox.testmail.app`.

### Tag chip
- `mono-sm`, `ink-muted` text, `surface-2` background, 1px `hairline` border, `radius.xs`, padding 2px 6px. It reads `#signup`.
- **Active filter:** `accent-soft` background, `accent` text, no border.

### Command bar (⌘K / Ctrl+K and `/`)
- A centred dialog, 560px wide, `surface-3`, `radius.lg`, 1px `hairline-strong`, on `scrim`.
- Input 44px tall, `body` size, no border, with a search icon in `ink-muted`.
- Results are grouped by `eyebrow` headers: `EMAILS` (full-text matches, with the match highlighted in `ink` on `accent-soft`), `TAGS`, `FILTERS` (`is:unread`, `is:starred`, `has:attachment`, `after:2026-12-01`), `ACTIONS` (copy address, refresh, toggle theme, sign out).
- Each result row is 36px. The highlighted row is `surface-4`. Keyboard hints sit on the right as kbd chips.
- Filter chips typed in the bar (`tag:signup`, `is:unread`) become tag chips at the top of the list.

### Reading pane
- Header: subject in `title` `ink`, then the meta lines in `label`. From name in `ink`, addresses in `mono` `ink-muted`. The "to" address has a copy button (⧉).
- One meta row holds the tag chip, the time (`mono-sm`), and the full date.
- A segmented control switches `html | text`. Its track is `surface-2`, the active segment is `surface-4` with `ink` text, and it is 28px tall.
- **Email body:** a sandboxed iframe on `paper`, `radius.md`, 1px `hairline`, 24px padding inside. `paper` is white in both themes, so emails look the way they would in a real inbox; the hairline keeps it distinct from the light canvas. The plain-text view uses `mono` `ink` on `surface-2` with `white-space: pre-wrap`.
- **Attachments:** a row of cards (`surface-2`, `radius.md`, 1px `hairline`, 8px 12px padding): file-type icon, filename in `row`, size in `mono-sm` `ink-subtle`. On hover the border becomes `hairline-strong`. If the link has expired, the card shows "Expired at testmail" in `ink-subtle` and is not clickable.

### Buttons
- Height 32px (28px compact), padding 0 12px, `row` weight 500, `radius.sm`, 16px icons.
- **Primary** (one per screen at most, for example "Sign in"): `accent` background, `on-accent` text. Hover `accent-hover`, pressed `accent-pressed`.
- **Secondary:** `surface-2`, `ink` text, 1px `hairline`. Hover `surface-3`.
- **Ghost** (toolbar icons): transparent, `ink-muted` icon. Hover `surface-2` with an `ink` icon. Icon-only buttons are 28×28 and need an `aria-label` and a tooltip.
- **Danger:** `danger-soft` background, `danger` text. Use only for destructive actions.

### Inputs
- 32px tall, `surface-2`, 1px `hairline-strong`, `radius.sm`, padding 0 10px, `row` text, `ink-subtle` placeholder.
- Focus: border `accent` and the focus ring. Error: border `danger`, with the message below in `label` `danger`.

### Live indicator
- A 6px mint dot plus "live" in `mono-sm` `ink-muted`. While a sync runs, the dot pulses (opacity 1 → 0.4, 1.6s).
- While paused (tab hidden): the dot is `ink-subtle` and the label says "paused". After a sync error: a `warning` dot, and clicking it shows the error.

### Sync error banner
- A 32px strip at the top of the list: `danger-soft` background, `danger` text in `label`, and a "Retry" ghost button. It never covers content.

### Keyboard hints
- `kbd` style: `mono` 11px, `surface-3` background, 1px `hairline-strong`, `radius.xs`, padding 1px 5px, `ink-muted` text.
- Show them in tooltips and in the command bar. `?` opens a shortcuts sheet.

### Sign-in page
- `canvas` background, with a faint 1px `hairline` dot grid at 24px spacing.
- A centred 360px card: `surface-1`, `radius.lg`, 1px `hairline`, 32px padding.
- Wordmark at the top, `title` "Sign in", email and password inputs, a full-width primary button, and a "Forgot password?" link in `label` `ink-muted`. No sign-up link, because there is only one account.

### Empty, loading, and error states
- **Empty:** a 32px icon in `ink-subtle`, a one-line message in `row` `ink-muted` (for example "No emails tagged #reset yet"), and the copyable test address below in `mono`. Never use illustrations.
- **Loading:** skeleton rows in `surface-2` with a slow shimmer to `surface-3` (1.4s). Never show a spinner across the whole page.
- **Toasts:** bottom-centre, `surface-4`, `radius.md`, `label` text, gone after 3s (for example "Address copied"). A toast can carry one action button (`accent` text, for example **Undo** after "Moved to trash"); those stay 5s.

## Motion

- Use `motion.fast` (120ms) for hover and press, and `motion.base` (180ms) for panels, dialogs, and the new-row slide. Use `{motion.easing}` everywhere.
- Animate only `opacity` and `transform`.
- Respect `prefers-reduced-motion`: turn off the slide, the pulse, and the shimmer, but keep instant state changes.

## Responsive behavior

- **≥ 1280px:** three columns as above.
- **1024–1279px:** the sidebar folds to a 56px icon rail (counts show as tooltips). List and pane stay side by side.
- **768–1023px:** two columns, rail plus list. Opening an email slides the reading pane over the list, with a back button.
- **< 768px:** one column. The top bar shows a menu button that opens the sidebar as a sheet (`surface-1`, from the left). The list is full width with rows grown to 56px (two lines: sender + time, then subject). The reading pane is a full screen with a back arrow, and the command bar is full width.
- Tap targets are at least 40px on touch screens.

## Do's and don'ts

**Do:**
- Use mint only for state: unread, live, focus, the active marker, and the one primary action.
- Build depth from `surface-1` → `surface-4` and 1px hairlines.
- Put every address, tag, ID, and time in JetBrains Mono.
- Keep rows single-line and 36px on desktop.
- Give every action a keyboard shortcut and show it in a tooltip.
- Render email bodies on `paper` inside a sandboxed iframe.

**Don't:**
- Copy Gmail: no red badges, no multicolour letter avatars, no Compose button, no white chrome, no pill search bar.
- Add box-shadows, gradients, glows, or blur effects.
- Add a second accent colour, or use mint as a fill for panels or cards.
- Use font weight 700, or text smaller than 11px.
- Use `ink-subtle` for text people need to read.
- Use pure black for the canvas or pure white for text.
- Let an email's own CSS reach the app (it always stays inside the iframe).

## Notes for coding agents

- Turn the frontmatter into CSS variables in `app/globals.css` (`--canvas`, `--surface-1`, … `--accent`), and map them in the Tailwind v4 `@theme` block, so you write `bg-surface-2 text-ink-muted border-hairline`.
- Use shadcn/ui components, then restyle them to these tokens. Remove their default shadows and rings, and set `--radius: 6px`.
- Icons: lucide-react, 16px in rows and buttons, 1.5px stroke, colour `ink-muted`.
- Use only the tokens above. If a value is missing, pick the nearest token instead of a new one.
- Two themes (see **Themes**). Never hard-code colours or branch on the theme in components: use tokens, and both themes work. `color-scheme` is set per theme in `globals.css`, not on `<html>`.
- Check every new screen against **Do's and don'ts** before finishing.
