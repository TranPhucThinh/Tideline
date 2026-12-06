---
version: 1
slug: "src-app-css"
primary_target: "src/app.css"
related_targets: ["src/routes/(app)/+layout.svelte","src/routes/(app)/+page.svelte","src/lib/DotChart.svelte","src/lib/PageHeader.svelte","src/lib/CycleSwitcher.svelte"]
---

# Tideline single style

Mode: Operate. Scope: the whole app (Today, History, Stats, Payables, Settings, auth and setup) in one visual style; spending calculations and data stay as they are. Reference: the user-supplied fintech dashboard (mint gradient, white cards, lemon hero card, black pills, icon rail, dotted bar chart, numpad entry panel), used for layout and visual language, not copied pixel for pixel. The earlier style choice and cycle-based themes are removed.

## Direction contract

THESIS: A calm money desk: today's remaining amount in one lemon card, everything else quiet white on a mint gradient.

OWN-WORLD: Fixed mint-to-lime gradient canvas, white cards with 24px radii and soft shadows, ink text and black pill controls, lemon for the single hero figure and selected options. Manrope for headings and amounts, Be Vietnam Pro for body. No dark mode.

STORY: See what is left today, enter an amount on the numpad, glance at the dotted chart, move to another cycle with the black switcher. Green and red keep their financial meaning.

FIRST VIEWPORT: Desktop: icon rail, greeting header with advice strip, the yellow "Còn lại hôm nay" card with Chi/Thu/Phải trả actions, stat cards, entries and the dotted chart, with the entry panel fixed on the right. Mobile: stacked content, bottom navigation, the entry panel as a bottom sheet.

FORM: User-pinned reference, mockup-approved (previews/mockup-today.html, previews/mockup-pages.html). Signature interaction: tapping a chart column picks the entry date; the numpad also follows the keyboard.

FINISH: DESIGN.md rewritten for the single style; screenshots at 1440, 1100 and 375 pixels checked before shipping.
