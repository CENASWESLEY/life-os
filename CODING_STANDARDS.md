# Coding standards

These conventions apply to Life OS 0.2.0. Product-facing copy remains Thai; JSDoc and engineering identifiers use English.

## TypeScript and modules

- Keep TypeScript strict mode, unused-variable checks and fallthrough checks enabled. Use `import type` for type-only dependencies.
- Keep React components in `src/components/`, reusable hooks in `src/hooks/`, and data transformations, validation and domain rules in `src/lib/`.
- React component modules export components. Move reusable non-component exports to hooks or library modules so Fast Refresh retains a valid boundary.
- Prefer names that describe the domain and narrow types over unstructured strings. Avoid unrelated refactors, speculative abstractions and duplicated defaults.
- Follow `.prettierrc.json`. Do not disable lint rules merely to make checks pass. `npm run lint` rejects warnings as well as errors.

## English JSDoc

- Document exported domain helpers, reusable hooks and components at their declaration. Explain the contract, units, ownership and important edge cases; do not repeat TypeScript types in JSDoc.
- Add `@param`, `@returns` and `@throws` when they clarify a non-obvious contract. Document side effects, async cleanup and persistence guarantees where relevant.
- Keep comments current when behavior changes. A short explanation of why an invariant exists is more useful than narrating each statement.

## React state and asynchronous work

- Keep render pure. Store renderable values in state; use refs for event-time ownership, DOM handles and async cancellation.
- Effects own subscriptions and resource cleanup. Revoke object URLs, disconnect observers and unsubscribe listeners on replacement/unmount.
- Key resource-owning components by resource identity and scope when their state must reset. Never show the previous account's cached photo while resolving a new namespace.
- Check scope and mounted state after awaited uploads before publishing changes.
- Editors retain the revision they opened. Recheck it immediately before saving or restoring, including after async work. Reject stale edits visibly and require an explicit reload; retain unsaved local inputs until that choice.

## Data, dates and persistence

- Validate imported/untrusted data through Zod. Preserve backward compatibility with schema version 1 unless a migration is deliberately introduced.
- Use local `YYYY-MM-DD` keys for calendar days and ISO timestamps for record creation/update/completion. Never derive a local day with `timestamp.slice(0, 10)`.
- Keep unknown values unknown. Decorative food art must not add photos, calories or meal records. Legacy undated closures stay outside dated totals.
- A successful journal/settings save means the snapshot persisted locally or entered the durable Cloud outbox. Failed journal/settings saves leave their editor retryable; they do not publish a new revision as though it were saved.
- Preserve unreadable source JSON until an explicit replace/reset. Other ordinary record edits may remain in memory after storage failure, with an error and an export path; do not silently treat them as durable.
- Keep uploaded image IDs immutable. Store blobs separately from record references. Do not publish a Cloud record before its referenced image upload succeeds.
- Never put Admin SDK credentials in browser code, environment variables prefixed `VITE_`, commits or logs.

## UI and verification

- Preserve the agreed appearance, Thai labels, all three themes, reduced motion, keyboard operation and accessible control names.
- Document scrolling remains bounded; long food/exercise/settings/reading surfaces scroll internally. Keep pagination and all four mobile Eisenhower categories reachable.
- Test behavior and regression boundaries, especially failed writes, cross-tab changes, imports, image ownership and date boundaries. Avoid tests that only restate implementation details.
- Before committing: run formatting, lint, unit tests and the browser checks relevant to the change. For deployment/base-path changes, also run the Pages build and smoke test.
- For changes touching Cloud data or photo contracts, run emulator checks or require the Cloud CI workflow to pass. Record limitations honestly; emulator checks do not prove a real project is configured.
