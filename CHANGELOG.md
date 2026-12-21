# Changelog

The package version is **0.2.0**. The JSON data schema remains **1**. The entries below describe the current development branch and do not imply that either hosted site already runs this revision.

The UX/UI integration branch is `codex/update-ux-ui-dec2025-life-studio`. “Dec2025” is the requested change-set label; engineering review and integration were performed in December 2026. GitHub Pages publishes after the integration reaches `main` and its deployment workflow succeeds.

## 0.2.0 — current development version

### Readiness review for 2027 — 2026-12-21

- Follow the current local day in food, exercise and journal views across midnight/year boundaries, preserve explicitly selected historical/future dates and retain the previous day's journal draft. Refresh the local day on window focus and visibility changes.
- Guard task, appointment, goal, note, meal and workout saves/deletions against changes made since opening the editor. Keep stale form inputs visible and require an explicit reload; remotely deleted records cannot be resurrected by a stale save.
- Ignore a meal save after its uploading editor unmounts, and cancel dataset replacement when settings closes or the photo namespace changes during a backup photo import.
- Treat annual-review-only workspaces as populated, preventing sample-data setup from replacing yearly plans.
- Align the food content with its page title and improve spacing between settings image categories, upload controls, gallery and crop editor.
- Add browser regressions for New Year rollover, preserved historical selections/drafts, all six record editors, stale deletion, annual-only data and cancelled imports. Keep package version 0.2.0 and JSON schema 1.
- Restrict Vite dependency discovery to the app's `index.html` and ignore scratch/test-report folders while watching, preventing trace HTML from slowing startup or reloading open app pages.
- Hide unmeasured form fields until pagination is ready and preserve the focused field and its value when pages reflow after resizing. Add a regression that reproduces the formerly hidden goal-progress input and retain CI failure traces for seven days.

### Device-local images and annual reviews — 2026-12-15

- Replaced the text-only photo rejection guard with device-local image preferences, meal-photo references, crop frames and opacity. Images can be changed without Firebase Storage checks; ordinary shared text still syncs.
- Kept local images across incoming Cloud snapshots and reloads, preserved original-photo fallback, and included current device photographs in JSON exports/imports. Added same-device image conflict and rollback checks.
- Added the journal's annual reflection/wins/lessons view, yearly intention checklist and completion percentage, device-scoped drafts, revision protection and yearly HTML book content.
- Added backward-compatible `annualReviews` data/Cloud records and private-rule support; old version-1 backups default to an empty collection.

### Firebase activation — 2026-12-15

- Connected the Life Os project configuration to local development and GitHub Pages; enabled-device access uses an explicit private allowlist. The selected Spark setup does not enable billing or Storage.
- Added explicit text-only local migration that omits uploaded photo references without changing the original local data or photographs.
- Added original-local JSON/photo export while Cloud is active. The initial unsupported-photo guard was subsequently replaced by device-local image storage above.
- Added migration regressions and a separate Storage-free browser scenario alongside the existing photo-enabled emulator checks.

### Added

- Editable profile name/photo and custom artwork with drag/zoom framing, five hero images and ten-second rotation.
- Daily freeform journal with mood/highlight, scoped drafts, searchable monthly/yearly books, zodiac artwork and standalone HTML export.
- Daily task rail and month/year task review based on creation or actual local completion dates.
- Culinary anime food page with stable automatic meal illustrations, upload precedence and an illuminated gold meal dial.
- Additional strength-training presets, manual exercises, per-set repetitions and optional training load.
- Optional Firebase device-based sync, private photo storage, offline outbox and explicit conflict resolution inherited from the Firebase branch.

### Changed

- Seven active routes: overview, calendar, tasks, goals, exercise, food and journal. Today/Library links fall back to overview while preserving legacy data.
- Overview uses an interactive monthly calendar spanning two rows, four data-driven summary cards and one journal entrance.
- Desktop goals show four records per page; mobile Eisenhower shows all four categories together.
- All three themes share full-page layouts and gold active navigation, with per-page artwork and reduced-motion support.

### Fixed during the 2026-12-09 review

- Failed local journal saves no longer become false edit conflicts; drafts remain available for retry.
- Profile and artwork editors reject stale cross-tab/device edits and provide explicit reload controls.
- Restoring artwork uses its actual slot-specific default focal point instead of always resetting to the center.
- Photo views reset by image ID and namespace; obsolete background CSS mappings are hidden while new scoped images resolve.
- Reusable hooks, calendar layout and navigation metadata have separate module boundaries; lint now rejects warnings.
- English JSDoc covers public domain contracts and reusable UI modules. README and coding standards describe the current implementation and checks.
- The profile backup/restore browser check waits for the restored image to decode before reading its natural width, avoiding a timing race after its Blob URL becomes available.
