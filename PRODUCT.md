# Life OS

Personal local-first web application for Supavit Mungmalee. Primary language Thai. Built in React/TypeScript/Vite. Local mode stores records in localStorage and meal photographs in IndexedDB; backups include photographs. The Firebase branch adds anonymous device identity and a shared private Firestore workspace when configured, with one-time device approval and no app login screen. No real Firebase project has been connected yet. There is no external calendar sync or medical analysis.

## Confirmed user needs

- The journal has its own approved Zodiac Edition: ornate gold engraved illustrations, twelve dark jewel month colors and a dedicated dark/gold reading environment across day/month/year. The selected global theme remains available on all other routes. This is a decorative month/sign identity, not horoscope analysis or a birth-date mapping tool.

- Editable display name and personal profile photo, with vertical crop and zoom controls. Include profile data and the photo in JSON backups and optional Firebase sync.
- A daily journal separate from the note library: freeform writing, optional mood and a daily highlight. Monthly and yearly summaries use actual recorded days and moods; no AI-generated interpretation. Read in chronological book pages with a contents list, search, month covers, and an offline HTML book export.
- Journal drafts are device-scoped, persistent only on trusted devices, and require explicit save before appearing in summaries, backup or cloud. Preserve open drafts if the saved entry changes elsewhere.

- One place for appointments, tasks, goals, notes, interests, food, and exercise.
- Used as a screen left open, with a wide desktop composition and usable mobile views.
- Overview, Today, tasks/Eisenhower, goals, calendar, and library use a bounded viewport with pagination/subviews. Food, exercise, settings, and long reading/editing surfaces may scroll internally.
- Tasks: a desktop left rail shows actual local-day completions and unfinished tasks planned/due today beside all four illustrated Eisenhower quadrants. Mobile switches between the today rail and the full 2×2 matrix. No decorative clock or cycling animal icons. The full list tab reviews created or completed tasks by month/year, with search, status filters, and annual month drilldown. Legacy closures without timestamps remain explicitly undated; never infer their completion date.
- Time is always 24-hour HH:mm, from 00:00 to 23:59. Meal and exercise times are optional; unknown values are not inferred.
- Exercise is manually written, with optional repetitions for each set and duration. Supavit's stated pushup pattern is 30 per set and no more than 120 per day. This is a personal reference, not a medical recommendation or enforced cap.
- Food uses the user-approved Food Wars × Life OS culinary anime composition with gold chef line art, plated dishes and decorative steam, following all three global themes. Missing meal photos get stable per-record category-based illustrations; user uploads override them. Fallback artwork is explicitly decorative, never counted as uploaded photos, calories or actual meals, and needs no data/schema change.
- Food accepts photos and optional user-entered calories. Date/calendar history, frequent dishes, and charts use actual records.
- Personal portrait supplied by the user. Small avatar should show the full head and neck.
- Top menu can open and close; settings is a scrolling list.
- Both hosting platforms should share one cloud dataset through approved device identities, with no app login screen. Keep JSON backups, preserve local data separately, and explicitly confirm migration. Surface pending/offline/conflict status; never silently overwrite colliding edits. Firebase setup is documented in FIREBASE.md.

## Current redesign brief

The user requested a full-page interface, with no outer rounded dashboard frame or margin. Individual components remain rounded. Add a colorful supplementary theme inspired by their supplied Serene dashboard reference: soft mint, peach, lilac, pale surfaces, dark contrasting sections, and subtle ambient motion. Remove the space/star theme. Give each of the eight pages a distinct composition while preserving record operations, backups, and familiar navigation.

Existing ivory and black/gold preferences remain supported. Aurora is an additional selectable theme. A theme deep link deliberately applies the selected theme; it does not reset records.
