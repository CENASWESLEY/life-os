# Code review — 2026-12-09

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
