# Code review — 2026-12-21

## Readiness review for 2027

Reviewed local persistence and JSON/photo imports, current-day selection, ordinary record editors, annual-review-only workspaces, Cloud merge/outbox behavior, and production subdirectory loading. Tests use isolated browser contexts and the `demo-life-os` Firebase emulators; they do not edit the user's production records.

| Priority | Confirmed problem                                                                                                                                                           | Resolution                                                                                                                                                                                                                                                  |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1       | A stale task/event/goal/note/meal/workout form could overwrite a newer record after an incoming snapshot. A remotely deleted record could also be recreated by an old form. | Capture the original record when opening the editor and compare it with the actual mutation source immediately before saving or deleting, including after meal-photo writes. Reject stale writes, retain form inputs and provide an explicit reload action. |
| P2       | Food/exercise selected dates and capture actions remained on December 31 after the header advanced to January 1. The journal's default initial date also stayed behind.     | Share a calendar-selection hook that follows the current day until explicitly pinned to a different date. Schedule local midnight refreshes, retain focus/visibility and clock-change recovery, and retain each day's journal draft.                        |
| P2       | Closing settings while backup photos were being decoded did not cancel the pending dataset replacement.                                                                     | Check mounted ownership and the original photo namespace after restoration, before replacing records. Ignore meal saves after their editor unmounts.                                                                                                        |
| P2       | Annual-review-only data was treated as an empty workspace, allowing sample-data setup to replace annual plans.                                                              | Include annual reviews in both the sample-data mutation guard and overview empty-state checks.                                                                                                                                                              |

The verification run also exposed Vite scanning report HTML as additional application entries and reloading pages when traces changed. Dependency discovery now starts only from `index.html`; the watcher ignores scratch and test-report folders. Browser reports for this review are written outside the project.

Regression coverage in `tests/readiness.spec.ts` exercises all six editors, stale deletion/resurrection, New Year before the ordinary polling interval, historical-date pinning, preserved journal drafts, annual-only data, and cancellation during photo decoding. This review adds no runtime dependency and keeps package version 0.2.0 / data schema 1.

### Remaining limits

- In the free text-only Cloud configuration, uploaded pictures and unsaved journal drafts remain device-local. The optional photo-enabled emulator scenario does not enable paid Storage in production.
- The import UI accepts backups up to 50 MiB. A photo-heavy year can exceed that size; split/archive backup support is a follow-up before relying on a very large single-file photo backup.
- The existing application and Firebase chunks still exceed Vite's 500 kB advisory threshold. Production build/smoke checks pass; this is not a measured mobile performance guarantee.
- Offline sync checks cover an already loaded app. A local review neither deploys the updated build nor proves that the two real devices are on the same version.

### Verification — 2026-12-21

GitHub traces identified a pagination race: an initially unmeasured field could appear available before being hidden on its final page. A separate regression reproduced the underlying focus issue by shrinking an open goal form from 1440×900 to 390×568. `FormPages` now hides fields until its first measurement, exposes layout readiness, and follows the focused field when groups reflow. The formerly failing resize scenario, ordinary goal creation/progress, and small-screen required-field flow each passed three repeated local runs. The save scenario also verifies the edited input, accepted save, persisted value and original progress-bar assertion. Helpers wait for measured pagination and open search through its button; CI preserves failed browser diagnostics for seven days.

| Check                                         | Result                                                                                                                                                     |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prettier, Oxlint, strict TypeScript           | Passed; zero lint warnings                                                                                                                                 |
| Unit tests                                    | 67 passed across 15 files                                                                                                                                  |
| Ordinary browser scenarios                    | 73 distinct scenarios validated through the full run and focused reruns, including all three themes/six viewport sizes and three repeated form-reflow runs |
| Firebase rules/transactions                   | 7 passed locally with Java 21 and `demo-life-os` emulators                                                                                                 |
| Two-browser Cloud scenarios                   | 3 passed: offline/reconnect/migration, optional private photo transfer, and device-local pictures with text-only sync and annual reviews                   |
| Production build and Pages subdirectory smoke | Passed; all seven routes and production assets load under `/life-os/`                                                                                      |
| Production dependency audit                   | `npm audit --omit=dev`: zero reported vulnerabilities                                                                                                      |
| Mobile stale-editor notice                    | Checked at 390×844: no document overflow, draft retained, reload/save/cancel controls reachable                                                            |

The production account, device approvals and Firebase rules were not changed by this review. The modifications remain local until committed and deployed.

## Previous UX/UI review — 2026-12-09

## Scope

- Application version: **0.2.0**; persisted JSON schema: **1**.
- Reviewed feature baseline: `feature/firebase-cloud-sync` (`7de3be2a04691b8e51ee23f205db196dc5f18def`).
- Initial reviewed feature head: `738160f` (profiles/journals, overview/crop tooling, task review, training and culinary artwork).
- Follow-up review includes the working-tree fixes and documentation in this review commit.
- Sources: user requirements, `PRODUCT.md`, existing compiler/lint/format settings, source, tests, `FIREBASE.md` and the new `CODING_STANDARDS.md`.
- Standards and specification checks were performed independently, then the concrete findings were fixed and re-reviewed. This is a targeted engineering review, not a security certification or proof of production Firebase setup.

## Standards

Four initial findings; all addressed:

| Severity | Finding                                                                                              | Resolution and evidence                                                                                                                                                                                                                                                                                                                                    |
| -------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | Restoring an image always centered its crop, disagreeing with slot-specific defaults.                | `ImageEditor.restore` derives the restored frame through `imageFrame`. Browser regression verifies the matrix's right-edge default and subsequent save.                                                                                                                                                                                                    |
| P2       | An open profile/artwork form could overwrite a later change from another device.                     | Grouped revision guards, explicit reload actions and an atomic `applyPreferenceEdit` check at the app's current mutation boundary. Background patches merge only owned slots, preserving changes in other slots. Guards also run after async photo writes. Browser and unit regressions cover stale edits, retries, reset, deletion and independent slots. |
| P2       | README did not identify the current version and retained contradictory feature/storage descriptions. | README rewritten for package 0.2.0/schema 1, seven routes, JSON/photo behavior, optional Cloud, scripts, architecture, deployment and troubleshooting. Added CHANGELOG and coding standards.                                                                                                                                                               |
| P3       | Public contracts lacked sufficient English JSDoc.                                                    | Documented date/crop units, default fallbacks, scoped photo lifetimes, journal drafts/books, task-history periods, Cloud persistence and reusable UI/hook contracts.                                                                                                                                                                                       |

The profile/artwork follow-up also identified a same-task async race: a React ref could lag the app's current data. Central validation now checks the actual mutation source; unit coverage verifies rejection of a stale profile and preservation of another slot updated after an editor constructed its patch.

Seven baseline lint warnings were removed by separating reusable hooks, navigation metadata and calendar layout from component modules, avoiding synchronous state resets in resource effects, and using state for renderable recovery data. No lint suppression was added. CI now checks formatting and rejects warnings; the PR workflow also runs the ordinary browser suite.

**Standards: 4 initial findings resolved; no remaining actionable review finding. The highest initial severity was P2, including stale profile/artwork ownership.**

## Spec

Two initial findings; all addressed:

1. **P2 — Failed journal save became a false external-edit conflict.** The app previously published the new in-memory revision before local storage succeeded, while the editor correctly retained its original revision on failure. Journals/settings now publish only after durable acceptance; failed drafts remain retryable. Regression coverage forces a quota error, restores storage and verifies a successful retry and reload.
2. **P2 — Current-version documentation was incomplete.** README now distinguishes app version from schema version, removes the retired Today page from active features, and accurately documents local versus optional Cloud behavior.

No substantiated scope-creep finding. Existing visual choices, Thai copy, three themes, legacy JSON compatibility and ordinary-record in-memory recovery behavior remain part of the product contract.

**Spec: 2 initial findings resolved; no remaining actionable review finding. The highest initial severity was P2, failed journal persistence and retry behavior.**

## Verification

The final commit records the results of formatting, strict lint, TypeScript, unit tests, full browser regressions and the GitHub Pages production build/smoke checks. Cloud rules/transaction and two-device browser checks run in the PR workflow with Java 21 and Firebase emulators; they do not deploy a real project.

| Local check                                    | Result                                                                                               |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Prettier                                       | Passed                                                                                               |
| Oxlint                                         | Passed, zero warnings                                                                                |
| TypeScript project build                       | Passed                                                                                               |
| Vitest                                         | 52 tests passed                                                                                      |
| Browser scenarios                              | All 57 validated: full run plus targeted rerun after fixing the hero-gallery edit-session regression |
| GitHub Pages build and seven-route asset smoke | Passed                                                                                               |
| Firebase emulators                             | Delegated to the PR workflow; Java is not available on the local PATH                                |

The hero-gallery follow-up starts a fresh editor session after a successful multi-image upload, so the newly added image is editable immediately without being misclassified as an external update. It retains the stale-edit checks for actual remote changes.

Cloud validation also exposed an outdated browser scenario: it attempted to toggle completion in the now read-only history tab. The scenario now closes the offline-created task through Inbox, then still verifies the completion arrives on the other device. Sync assertions and timeouts are unchanged.

Regression cases added in `tests/review-regressions.spec.ts` cover quota-failed journal retry, stale profile edits, quota-failed profile retry and stale artwork/default crop handling. `src/lib/preference-revisions.test.ts` covers atomic ownership and slot merging.

Known build advisory: the existing Firebase/application chunks exceed Vite's 500 kB advisory threshold. This review does not change runtime dependencies or treat a bundle-size advisory as a passing performance audit.
