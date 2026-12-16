---
name: Tideline
description: Daily spending ledger on a mint gradient with white cards, lemon highlights and black pill actions
colors:
  gradient-start: "#d2eae4"
  gradient-mid: "#dcefe2"
  gradient-end: "#e9f2cf"
  canvas: "#f3f6f5"
  canvas-hover: "#e8eeec"
  canvas-active: "#dfe7e4"
  surface: "#ffffff"
  ink: "#151716"
  muted: "#58605e"
  line: "#e6ebe9"
  input-line: "#8a9592"
  yellow: "#f5f57a"
  yellow-strong: "#e6e63a"
  today-row: "#fbfbd6"
  surplus: "#157a3a"
  surplus-bg: "#e3f4e8"
  deficit: "#b42318"
  deficit-bg: "#fbe9e7"
  warning: "#9c4f05"
  warning-bg: "#fcefdc"
  chart-dot: "#6b7270"
  chart-dot-future: "#dfe5e3"
typography:
  display:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 600
    letterSpacing: "-0.01em"
  page-title:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  section-title:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    lineHeight: 1.5
rounded:
  control: "0.875rem"
  panel: "1.5rem"
  pill: "999px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "1rem"
  card: "1.25rem"
  card-desktop: "1.5rem"
  rail: "6.5rem"
  entry-panel: "25rem"
  entry-panel-wide: "27.5rem"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    padding: "0.625rem 1.25rem"
    height: "3rem"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.625rem 1.25rem"
  button-danger:
    backgroundColor: "{colors.deficit}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    padding: "0.625rem 1.25rem"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.75rem 1rem"
    height: "3rem"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "1.25rem"
  hero-card:
    backgroundColor: "{colors.yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "1.25rem"
  segment:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    padding: "0.3125rem"
  segment-selected:
    backgroundColor: "{colors.yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
  nav-current:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
---

# Design System: Tideline

## Overview

**Creative North Star: "A calm money desk"**

Tideline is a daily ledger used several times a day. One visual style, no theme switching: a fixed mint-to-lime gradient canvas, white cards with large radii, one lemon-yellow card per screen for the number that matters most, and black pill controls. Manrope carries headings and amounts; Be Vietnam Pro carries body copy.

**Key Characteristics:**

- One highlighted (yellow) figure per screen: today's remaining amount, end-of-cycle balance or the payables forecast.
- Black pills for actions, segments and the cycle switcher; yellow marks the selected option.
- Surplus green and deficit red keep their meaning everywhere.

## Colors

The body uses a fixed 135° gradient (`gradient-start` → `gradient-mid` → `gradient-end`). Cards are `surface`; `canvas` fills chips, numpad keys, nested rows and hover states. `canvas-hover` and `canvas-active` are its pressed states. `ink` is text and primary action color; `muted` is secondary text and holds 4.5:1 even on the lightest end of the gradient; `line` divides; `input-line` bounds fields at 3:1 contrast. All of these live in `@theme` in `app.css`; components use the tokens, not raw hex values (the `theme-color` meta tag is the one exception).

**The Yellow Rule.** `yellow` is reserved for the hero figure, the selected segment, chart tooltips and the active chart column (`yellow-strong`). Never use it for body text, icon backgrounds or as a large background behind several figures; icon circles use `canvas` or a semantic `-bg`. Secondary text on a yellow surface is `ink` at 70%, not `muted`. Today's ledger row uses the paler `today-row`.

**The Semantic Color Rule.** Positive balances are `surplus`, negative ones `deficit`, with their `-bg` fills for status chips and messages. `warning` marks something due today (needs action, not late yet); `deficit` marks overdue. Status is never color alone: chips also say "quá hạn" or "hạn hôm nay", and the active chart column carries an ink-ringed marker.

## Typography

Page titles are 1.625rem, growing to 2.25rem from 64rem. Section titles keep the frontmatter size. Amounts use the `.money` class (Manrope, tabular figures, tight tracking) and wrap on narrow screens. Labels and context lines use 0.875rem.

## Layout

Full-bleed, no outer frame.

- **≥ 64rem:** a 6.5rem sticky icon rail on the left (logo, five nav circles, help "?" at the bottom), content capped at 84rem. On Today, the entry panel is a fixed right column (25rem, 27.5rem from 80rem) and content reserves that margin.
- **≥ 96rem (Today):** content splits into two columns.
- **< 64rem:** fixed bottom navigation with safe-area padding; the help button floats top-right (page headers reserve its space); Today's entry panel becomes a bottom sheet opened by the Chi/Thu buttons.

Every app page starts with `PageHeader` (title, context line, optional tools). History, Stats and Payables put the black `CycleSwitcher` pill in the header tools. Settings puts its two cards side by side from 48rem and stacks them on phones. Auth and setup pages are a centered white card with no rail.

Payables keeps its structure: forecast beside the schedule from 48rem, three views in a segment, forecast details and filters on demand, payment adjustments as secondary disclosures. Its dialogs keep drafts while the page is open.

## Elevation & Depth

Cards use a soft two-layer `shadow-card`; dialogs and the bottom sheet use the larger `shadow-dialog`. No borders on cards. Fields keep a one-pixel boundary.

## Shapes

Cards and dialogs use `panel` (24px). Fields, tooltips and nested rows use `control` (14px) or 20px. Buttons, segments, nav items, chips and the cycle switcher are full pills or circles.

## Components

### Buttons

`ui-button` is a 3rem pill. Primary is ink on white text; secondary is white with a line border; danger is deficit. Hover lightens primary and turns secondary to canvas. Active moves down one pixel. Disabled is 50% opacity. Focus is a two-pixel ink outline at three-pixel offset (yellow inside black trays).

### Cards

`ui-card`: white, `panel` radius, `shadow-card`, 1.25rem padding (1.5rem on desktop). The hero card sits inside the yellow fill.

### Inputs

`ui-input`: one-pixel `input-line` border, white, 3rem minimum height. Focus turns the border ink with a soft ring. Validation messages use semantic fills outside the field.

### Navigation

Rail items are 3.25rem circles; the current one is ink with white icon. Bottom-nav items show an icon over a label, the current icon in an ink pill. Tooltips on the rail come from `data-tip`.

### Segments and cycle switcher

`ui-segment` is an ink tray; selected items (`aria-pressed` or `aria-selected`) turn yellow with weight 600. `CycleSwitcher` is an ink pill with two round arrow buttons and a live label.

### Dot chart

`DotChart` draws each day as three sub-columns of dots (the sides averaged with neighbours); on narrow plots it draws one column per day so dots stay legible. The dot area is at most 168px tall and dots stay round. One dot is a round 1·2·5 × 10ⁿ amount, chosen so the tallest column has at most 20 dots. Future days are pale dots. The active day is `yellow-strong` with a ringed marker and a yellow tooltip that sits just above the tallest column it covers, clamped inside the plot. Each column is a transparent button for keyboard and screen-reader selection; dragging across the plot also picks a day.

### Entry panel (Today)

Chi/Thu segment, a compact date row, the amount, quick-pick chips (payable reminders, then recent notes), the note field and the remaining-after preview. These scroll on short screens; the numpad (with a `000` key) and the submit button stay pinned at the bottom. Digits, Backspace and Enter work from the keyboard when focus is not in a field.

### Motion

Motion is feedback, not decoration. Routine state changes take 120–150ms. Sheets and dialogs enter in about 200–220ms with `cubic-bezier(0.16,1,0.3,1)` and leave faster (160ms, ease-in); the sheet backdrop fades with the sheet. The one authored moment is saving an entry: the hero balance swaps (old value lifts out, new settles in), the new row slides into the list and its card glows pale yellow before fading back to white. Only the row just added or deleted animates, so switching days never replays the list. Page navigation shows a thin progress bar only when it takes longer than 150ms.

Reduced motion drops movement (slides, scaling, travel) but keeps fades and colour changes; spinners and the progress bar pulse instead of moving. In forced-colors mode, cards and selected controls get system-color borders.

## Do's and Don'ts

### Do:

- Do keep one yellow hero figure per screen.
- Do keep the contrast of amounts, focus outlines and field boundaries readable.
- Do reuse `PageHeader`, `CycleSwitcher`, `DotChart`, `ui-card`, `ui-button` and `ui-segment` before writing new styles.

### Don't:

- Don't add themes, style choices or dark mode without a design decision.
- Don't put borders on cards or square corners on buttons.
- Don't change spending calculations to fit a visual.
