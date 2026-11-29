---
name: Tideline
description: Daily spending ledger with one look - mint canvas, white cards, black pill actions and a lemon accent
colors:
  canvas: "#dcefe6"
  canvas-gradient: "linear-gradient(135deg, #cfe9de 0%, #e2f2e8 50%, #f3f5d2 100%)"
  surface: "#ffffff"
  ink: "#141414"
  muted: "#5f6664"
  line: "#e4ebe7"
  input-line: "#8a928f"
  lemon: "#f8f77a"
  surplus: "#1d7a37"
  surplus-bg: "#e4f4e6"
  deficit: "#a3162a"
  deficit-bg: "#fbe7e8"
typography:
  display:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 600
    letterSpacing: "-0.01em"
  page-title:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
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
  control: "1rem"
  panel: "1.5rem"
  pill: "9999px"
shadows:
  soft: "0 10px 30px -18px rgb(20 20 20 / 18%)"
  dialog: "0 24px 64px -16px rgb(20 20 20 / 24%)"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  compact: "0.75rem"
  md: "1rem"
  card: "1.25rem"
  card-desktop: "1.5rem"
  page-desktop: "2rem"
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
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    shadow: "{shadows.soft}"
    padding: "1.25rem"
  segment:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.25rem"
---

# Design System: Tideline

## Overview

**Creative North Star: "A dependable daily ledger"**

Tideline is an operating interface for frequent money entries. It has one look, taken from a light fintech dashboard: a mint canvas that drifts towards pale lemon, white cards with large radii and almost no border, black pill-shaped primary actions, and a lemon accent for the highlighted card and chart emphasis. There is no style or theme picker; the old "Hiện tại" / "Nổi mềm" styles and the eight cycle themes were removed.

**Key Characteristics:**

- Numbers and actions stay prominent; colour carries meaning, not decoration.
- One token set in `src/app.css` drives Tailwind utilities, shadcn-svelte components and the house classes.
- Green means surplus, dark red means deficit, everywhere.

## Colors

Tokens live in the `@theme` block of `src/app.css` and are exposed as Tailwind utilities (`bg-canvas`, `text-ink`, `bg-lemon`, ...). shadcn-svelte variables (`--primary`, `--accent`, ...) alias them in `:root`.

- **Canvas** `#dcefe6` is the solid mint used for trays, bars and code chips. The page body paints `--gradient-canvas` (mint to pale lemon) over it across the full page height.
- **Surface** `#ffffff` (`--color-white`, `bg-white`) is every card, field and dialog.
- **Ink** `#141414` is body text and the primary action fill.
- **Muted** `#5f6664` is secondary text (5.9:1 on white, 4.9:1 on canvas).
- **Line** `#e4ebe7` is a quiet divider; **input line** `#8a928f` keeps field boundaries at 3:1.
- **Lemon** `#f8f77a` is the single accent (`--accent`). Ink, surplus, deficit and muted text all pass AA on it.
- **Surplus** `#1d7a37` on `#e4f4e6`, **deficit** `#a3162a` on `#fbe7e8`.

**The Semantic Color Rule.** Positive amounts are green, negative amounts are dark red, labels are muted. Do not reuse surplus/deficit colours for decoration.

## Typography

Manrope carries headings and numeric emphasis; Be Vietnam Pro carries body copy and form labels. Amounts use tabular figures and wrap on narrow screens. The prominent daily amount uses clamp(2rem, 8vw, 2.625rem), weight 600 and line-height 1.15. Page titles grow from the frontmatter's mobile size to 1.75rem at the desktop breakpoint; section titles retain the recorded size. Labels and context use 0.875rem; ordinary entry text uses 1rem.

## Layout

The app is mobile-first, capped at 30rem with fixed bottom navigation and safe-area padding. At 48rem it widens to 72rem: a sticky 5.5rem icon rail on the left (logo, nav, account initial) and the content column beside it. Every page sits under a header with the greeting "Chào, <tên>!" (name from user metadata, else the email's local part, else "Chào bạn!") and the round `?` guide button. The main region is a plain slot; content padding grows from 1.25rem to 2rem. Today uses a 1.2fr/1fr desktop grid, with the entry form beside the balance and transactions. Its left column opens with a white card holding the lemon balance panel (cycle label, status, large balance, today's net change; `aria-live`) above a three-way quick-action row (Thêm chi, Thêm thu, Phải trả), then three stat tiles (limit, spent, income today) with circular tinted icon wells, then the spending-advice card. Settings uses two desktop columns. Panels use 1.25rem padding, growing to 1.5rem on desktop; recurring major gaps are 1.5rem.

History switches cycles with round white chevron buttons around the cycle label, shows a spent/received summary card, then lists days newest first: each day shows its limit, spending and carried balance above its entries as read-only transaction rows. Login, signup and setup sit in a single white panel-radius card on the canvas, with the logo above the title and a black pill primary action.

Payables places the compact forecast (a lemon highlight card) beside the payment schedule from 48rem, stacking them on mobile. Its three view choices share the available width. Forecast breakdown and filters expand on demand; the amount after previous-cycle arrears stays visible whenever arrears exist. Payment details emphasize the earliest unpaid occurrence and disclose the remaining schedule. Primary payment actions use the shared button styles; adjustments are secondary disclosures.

Payables dialogs announce their heading and provide a return path for actions opened from item details. Create/edit drafts survive dialog dismissal within the page, refreshing untouched fields from current data when reopened. Drafts clear after a successful save and do not persist across page navigation or reload. Savings copy describes a hypothetical exclusion of recurring items without assuming the commitments are optional.

## Elevation & Depth

Cards are white on the gradient with a transparent one-pixel border (which forced-colors mode turns visible) and the soft shadow `--shadow-soft`. Dialogs use the larger `--shadow-dialog` over an ink scrim. Nothing else casts a shadow.

## Shapes

Buttons, segmented controls and their items are pills (`--radius-pill`). Fields use the control radius (16px). Cards, panels and dialogs use the panel radius (24px). Swatches and icon wells are circles.

## Components

### Buttons

`ui-button` is the shared base: 3rem minimum height, pill radius, weight 600. Primary is ink on white text, hover mixes 15% white in. Secondary is a white pill with the line border; hover fills with canvas. Danger is deficit with white text. Disabled buttons use opacity 0.5 and a not-allowed cursor. shadcn `Button` variants map onto these classes.

### Cards / Containers

`Card.Root` and `rounded-panel` surfaces are white, 24px radius, soft shadow, 1.25rem padding growing to 1.5rem on desktop. A highlighted summary card may use `bg-lemon`; status summaries keep the surplus/deficit fills.

### Inputs / Fields

`ui-input`: white, one-pixel input-line border, 16px radius, minimum height 3rem, 0.75rem by 1rem padding. Focus darkens the border to ink and shows the global outline. Date wrappers get their own outline. Validation uses deficit text outside the field.

### Navigation

Each link is a round white icon well with the soft shadow; the current link (`aria-current="page"`) is an ink circle with a white icon. On mobile the wells sit over short labels in a bottom bar on the canvas colour; from 48rem they stack in the left rail with visually hidden labels (and a `title` tooltip). The rail ends with a lemon circle holding the account initial. Focus remains visible.

### Segmented tabs

`ui-segment` is a canvas-coloured pill tray; items are pills and the selected item is ink with white text.

### Focus and accessibility

Every interactive element shows a two-pixel ink outline with three-pixel offset on `:focus-visible`. Buttons are at least 44px in both directions. Text contrast meets WCAG AA on surface, canvas and lemon.

## Do's and Don'ts

### Do:

- Do add new colours as tokens in `src/app.css` and record them here.
- Do keep amounts in tabular figures and semantic colours.
- Do keep focus outlines and 44px touch targets.

### Don't:

- Don't reintroduce per-user styles or per-cycle themes.
- Don't use lemon for text or for anything that must read as status.
- Don't add borders or heavy shadows to cards; depth comes from the soft shadow.
