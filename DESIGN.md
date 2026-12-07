---
name: Life OS
description: Thai personal studio with a full-page pastel atmosphere.
colors:
  ivory-paper: "#fcfbf8"
  ivory-ink: "#292824"
  ivory-accent: "#80603a"
  aurora-paper: "#f8f9fb"
  aurora-ink: "#21262b"
  aurora-accent: "#355d58"
  aurora-mint: "#c6e5df"
  aurora-peach: "#f0d4c5"
  aurora-lilac: "#d8d4ec"
  aurora-card: "#ffffffc9"
  gold-paper: "#111216"
  gold-ink: "#f1ede4"
  gold-accent: "#d9b879"
typography:
  body:
    fontFamily: "DM Sans, Noto Sans Thai, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.65
  headline:
    fontSize: "1.9rem"
    fontWeight: 400
    lineHeight: 1.3
rounded:
  panel: "22px"
  signature: "24px"
  pill: "999px"
spacing:
  panel-inset: "18px"
  page-inset: "32px"
components:
  panel:
    backgroundColor: "{colors.aurora-card}"
    rounded: "{rounded.panel}"
---
# Design System: Life OS

## Overview
Personal studio for Thai daily planning. Ivory, Gold, and Aurora share rounded inner components on a full-viewport page. The supplied Supavit portrait is the identity asset.
## Colors
Aurora combines mint, peach, and lilac with restrained translucency and dark contrast sections. Ivory retains warm brown accents; Gold retains pale gold on charcoal. Colored and dark local surfaces own their text palettes. Theme links, including `?theme=aurora`, preserve records.
## Typography
DM Sans with Noto Sans Thai fallback carries interface text. Playfair Display with Georgia fallback is reserved for the wordmark. Page titles become (1.5rem) on phones; timer digits use tabular numerals. Preserve Thai labels and 24-hour HH:mm times.
## Layout
The shell fills viewport width and measured viewport height, falling back to (100dvh), without outer margin, padding, border, or radius. Desktop header/footer are (76px/28px); content padding is (10px 32px 14px). Planning pages use pagination/subviews; food, exercise, settings, and long editors scroll internally.
Overview places portrait and six insight tiles above a dark working strip. Today uses a focus-timer rail. Tasks use colored Eisenhower quadrants. Goals combine spotlight, cards, and dark weekly time planning. Calendar has a mini-month rail; library has a lilac index and note cards. Food uses a meal clock and dark history; exercise uses a dark mint hero and set chips.
Inline navigation is centered on the viewport, independently of toolbar width, and yields to the menu at (1250px). Calendar rail disappears at (1100px). Portrait, Today rail, and library index disappear at (800px), with horizontal padding (20px). At (600px), padding becomes (14px), header/footer (59px/25px), and auxiliary overview/goal sections disappear. Height rules compact at (720px/600px/500px). The full matrix needs measured content (760px × 340px); the week grid needs (850px × 380px).
## Elevation & Depth
Tonal layering, a 1px inset highlight, a soft lower inner shadow, and restrained outer shadows establish depth. Pale cards use white inner edges; charcoal surfaces use low-opacity white highlights and black inner depth. Structural layout wrappers do not receive card edges. Dialog backdrops blur (8px). Three radial ribbons drift on the actual page over (38s), using transform only; pause hidden or motion-off, hide wallpaper-off, and disable under reduced motion. Cards stay stationary on hover. Overview photographs transition from 50% to 68% opacity over (180ms) and shift (2px) with a slight scale over (200ms). Reduced motion and motion-off remove image movement.

## Photography
Routes except food have a masked, stationary photographic atmosphere at low opacity. Selected route surfaces use separate image layers behind content, fading toward the text area. Overview appointment, food, exercise, and thought tiles use 50% image opacity; task and goal tiles have no photograph. The thought portrait is positioned at (center 26%) to keep the head inside the card. Supavit's supplied photographs vary across focus, agenda, goals, and library. Food uses a luxury steak photograph only on its overview tile; the food page contains no decorative photography. Exercise uses a locally stored push-up photograph. Decorative imagery never replaces uploaded meal photos or represents a logged activity. Keep originals unchanged and crop with CSS. Stock provenance is recorded in `public/images/moods/SOURCES.md`. `src/atmosphere.css` follows `studio.css` for these refinements.

Gold Eisenhower quadrants use deep warm brown, forest, navy, and violet surfaces, near-white primary text, light secondary text, and tinted accents. Empty states, task metadata, check controls, and pagination inherit the quadrant palette.
## Journal: Zodiac Edition
The user approved the illustrated twelve-zodiac collector edition on 2026-12-06. This is a deliberate route-specific visual identity: the journal uses near-black `#0e1113`, charcoal `#181d20`, warm ivory `#f1e8d8`, muted text `#b9b1a4`, and antique gold `#d6b983`, independent of the stored Ivory/Gold/Aurora preference. Leaving the journal restores that preference. Other routes keep the studio system above.

The twelve monthly covers use the authored gold engraved animals/objects in `public/images/zodiac/*.webp`. Each has a distinct dark jewel ground, live Thai month and sign labels, a small English sign name, actual entry count, and dynamic year. Fine double gold frames, geometric corner engraving and shaded spines match the approved book artwork. No month/year/count is baked into the image. Month/sign pairing is decorative, not a birth-date calculation. Exact prompts and origins are in `public/images/zodiac/SOURCES.md` and adjacent provenance sidecars.

Desktop keeps four columns by three rows with twelve covers visible at 1440×900 and 1280×720; narrower desktop can scroll the shelf internally. Mobile uses larger single-column covers and a collapsible summary so the artwork/writing leads. Daily and monthly headings reuse the selected month's illustration; reading and writing bodies stay on quiet dark surfaces. Cards stay still on hover while only artwork opacity and a small image shift change; motion-off and reduced motion remove movement.

## Shapes
Generous inner radii are intentional. Panels use (22px), signature surfaces (24px), overview contrast strip (26px), and pill controls (999px). Phone panels tighten to (19px). The outer workspace remains square and unframed.
## Components
Buttons use pill shapes, minimum shared height (44px), padding (10px 16px), and color transitions (160ms); Gold primary actions use gold fill and dark text. Focus outline is (2px), offset (4px). Library search is a borderless pill (42px). Panels use horizontal inset (18px), heading (45px); phone values are (13px/40px). Timer offers (15/25/45)-minute presets, pause/reset, and persistence across routes. Short calendar events use one ellipsized line with full tooltip details. Counts, bars, and progress use actual records and local calendar dates.
## Do's and Don'ts
- Do preserve all three themes, distinct route compositions, supplied portrait, optional ambient motion, and reduced-motion behavior.
- Don't restore an outer dashboard frame, space imagery, or stars; don't normalize the large inner radii or pastel gradients into another style.
- Do follow `src/studio.css` over imported base styles; product truth lives in `PRODUCT.md`. Render references are `.impeccable/review/studio-{route}-1440-900.png` and `studio-{route}-390-844.png`.

## Task workspace refinement
A neutral daily task rail sits left of the illustrated 2×2 Eisenhower grid at widths above 1000px. The rail distinguishes today’s actual closures from unfinished work planned or due today. At smaller widths, inline buttons switch between the rail and all four quadrants. Remove the decorative time wheel and cycling animal outlines; preserve the four quadrant illustrations, gold rims and reduced-motion-aware auras. The full list tab is a bounded month/year review with period controls, created/closed counts, completion bars, search and paginated dated records. Short screens compact controls before sacrificing record access.

## Food: Culinary Anime Edition
The 2026-12-07 approved image pins the Food Wars × Life OS direction: charcoal/champagne-gold or ivory/bronze surfaces, warm engraved manga chef artwork at the page edges, richly painted plated dishes, gold 24-hour dial and fine steam. Runtime art lives in public/images/culinary, with exact generation prompts in SOURCES.md. Its transparent WebP layers remain independent of real UI. Other routes retain their incumbent composition. Preserve daily/monthly/yearly food calendars, uploaded-photo handling and internal history scrolling. Missing photos receive a stable per-record category-based illustration in meal cards, rankings and history. User photos override decorative art; statistics count only records, supplied calorie values and actual photoId references. On phones the dial sits above the four meal cards, artwork recedes and all records remain reachable in the internal scroller. Steam pauses with motion-off/hidden tabs and disables under reduced motion.

Food artwork refinement: use culinary-backdrop-v2.webp with Soma shifted left into the desktop gap between navigation and right controls, and a restrained red/copper hair rim. The food header and navigation background are transparent, retaining the active gold tab. The meal dial has a static illuminated gold rim and tick marks; text and clock point controls remain clear.
