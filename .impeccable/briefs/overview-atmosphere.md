# Personal overview atmosphere

Historical direction: the latest user-approved scope is recorded in studio-refresh.md. It replaces the portrait hero with zodiac art, removes the red palace mode, retires Today/Library navigation and removes the automatic-save footer. The older description below remains design history rather than the current UI contract.

Mode: Operate. Code-led extension of the incumbent full-page studio. Preserve existing theme identity, data, paging and routes. The user explicitly pins a pale mint portrait fade, zodiac journal artwork, continuous gold border light, opacity 0.75 for decorative photography, custom background images, and an optional moving crimson/gold palace backdrop. No replacement of the global design system or its existing files.

Desktop first viewport: mint portrait left, six overview insight tiles right, then journal on the left of the dark lower band, goals in the center, today's focus/tasks on the right. The journal opens today's actual entry and reflects the current month/sign. Phones retain the six insights with journal/focus side by side below; body remains viewport-bound and settings scroll internally. Existing compact landscape behavior remains.

Signature interaction: the journal's static rim masks a slow rotating gold light texture; text and cards stay still. Royal mode adds a fictional palace plate with a 32-second camera drift, layered light and sparse particles. All animation uses transform/opacity, respects motion-off/reduced-motion and document visibility, and border animation pauses offscreen.

Photo settings expose 31 independently named slots, vertical framing, a global opacity control, explicit Save and Restore. Profile still uses its existing editor for name/photo/crop. Custom photo IDs reference IndexedDB, travel in JSON, and upload before the preferences cloud record. Generated default artwork is a static packaged asset. Royal mode is scoped to overview; journal retains its existing Zodiac Edition.

Implementation: `src/personal-atmosphere.css`, `src/components/appearance.tsx`, `src/components/gilded-border.tsx`, `src/lib/appearance.ts`, `src/components/studio-parts.tsx`. Production art: `public/images/wallpapers`, with source and exact prompt metadata. Existing `DESIGN.md` and `.impeccable/design.json` remain intact; older documented token ramps do not enumerate these route-local material colors.
