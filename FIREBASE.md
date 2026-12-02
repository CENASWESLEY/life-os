# Firebase cloud sync — implementation branch

Branch: `feature/firebase-cloud-sync`. The existing production sites keep using `main` until this branch is merged and deployed. No real Firebase project, billing account, or production data has been created or changed by this implementation.

## What the app does

- Both hosting origins use the same Firebase project and the same Google account/UID.
- Google sign-in is separate from the ChatGPT sign-in protecting the private Site. Each origin maintains its own Firebase login session.
- Each task, event, goal, note, workout and meal is one Firestore record. Preferences and weekly reflection are separate records. The client subscribes once at the app level, rather than reconnecting on every page change.
- Changes are written to an account/project-scoped outbox before being sent. Trusted devices keep a persistent copy; other sessions use session storage. Keep the tab open until pending changes have synced if you did not opt into a trusted device. Photos on an untrusted session stay in memory until uploaded.
- Transactions compare the original, local and remote values. Independent field edits merge. Edits to the same field, or an edit versus a deletion, require a choice in settings. Tombstones retain deletion history.
- Different browser tabs write immutable outbox operation IDs. Different accounts use separate caches and photo stores. Logging out is disabled while changes remain pending. The original local-only dataset and photo database are preserved.
- Signing in never automatically uploads the old local dataset. Use **นำข้อมูลในเครื่องขึ้น Cloud** and confirm. It adds missing IDs and keeps existing cloud versions of duplicate IDs. JSON import/export is still available; importing with **ยืนยันแทนที่ข้อมูล** deliberately replaces the selected dataset, including Cloud when signed in.
- Meal images upload to private Storage before their corresponding meal records sync. Downloads use authenticated SDK requests, rather than public download-token URLs. Selecting a replacement photo creates a new immutable photo ID.
- Deleted/replaced image objects remain private in Storage to support old JSON backups. Resetting cloud records does not garbage-collect Storage objects. Remove unneeded objects through the Firebase console after checking backups.

## Create and connect a real project

1. Create a project in [Firebase Console](https://console.firebase.google.com/). Register a **Web app**; Firebase Hosting is not needed.
2. Enable **Authentication → Sign-in method → Google**. Add the following **Authorized domains**:
   - `cenaswesley.github.io`
   - `supavit-life-os.supavit-mu.chatgpt.site`
   - `127.0.0.1` for local development.
3. Create a **Cloud Firestore Standard edition** database in production mode. Choose its region before creating it.
4. For photo sync, enable **Cloud Storage** and create its bucket. Storage currently requires a linked billing account and the **Blaze** plan, even if usage stays within a no-cost quota. This branch does not enable billing. See [Firebase Storage billing requirements](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).
5. Copy `.env.example` to `.env.local`. Fill all five `VITE_FIREBASE_*` values from **Project settings → Your apps → SDK setup and configuration**. They are public Web app identifiers, not Admin SDK credentials. Never put an Admin SDK service account/private key in `VITE_*`, GitHub, or the browser.
6. Run `npm run dev`, open settings and sign in with your own Google account. Copy **รหัสบัญชี**. Cloud access will intentionally remain denied until the next step.
7. Replace `REPLACE_WITH_OWNER_UID` in **both** `firestore.rules` and `storage.rules` with this Firebase UID. The rules deny all other accounts. Keep the updated rules in source control; tests substitute only the owner identifier with an emulator fixture.
8. Use Node.js 24 LTS for the CLI. Deploy the rules to your actual project explicitly:

   ```text
   npx firebase login
   npx firebase deploy --project YOUR_PROJECT_ID --only firestore:rules,storage
   ```

   Do not switch the production database to open/test-mode rules.
9. Configure authenticated image downloads on the bucket using `storage.cors.json`, for example from a machine with Google Cloud CLI or Cloud Shell:

   ```text
   gcloud storage buckets update gs://YOUR_STORAGE_BUCKET --cors-file=storage.cors.json
   ```

10. Restart the app after changing `.env.local`. Sign in and wait for **ซิงก์กับ Cloud แล้ว**, then explicitly migrate the most complete local dataset (or import its latest JSON once). Retain the JSON backup until the second device has verified the records and photos.

## Publish both hosting versions

Use identical Firebase configuration on both builds. The Google account's Firebase UID must match the deployed rules.

- **GitHub Pages:** Add the five variables from `.env.example` under repository **Settings → Secrets and variables → Actions → Variables**. The Pages workflow injects them only at build time. Merge this branch and let the workflow build/deploy `/life-os/`.
- **Sites:** Build with the same five values in the Site checkout's ignored `.env.local`; run the normal root-path build and publish a new Site version through Sites. Keep the existing Site ID/access settings. The Site checkout created earlier is `C:/Users/supav/Documents/Codex/2026-11-28/new-chat/sites/life-os`.
- Keep `VITE_FIREBASE_USE_EMULATORS=false` in production. The client refuses emulator mode in a production build.
- Missing configuration leaves the app in its existing local/JSON mode. It does not pretend to be synced.
- After deployment, verify Google login, an edit from each origin/device, offline recovery, authenticated photo viewing, logout/account isolation and a JSON export. Production login/CORS cannot be verified until the real project exists.

## Tests without a cloud project

Install Node.js 24 LTS and Java 21, then `npm ci`.

```text
npm test
npm run test:cloud
npm run test:cloud:e2e
npm run build:pages
npm run test:pages
```

The emulator commands explicitly target **demo-life-os**; no real Firebase project or billing is used. Rules tests cover unauthenticated access, another user's access, collection listing, transaction conflicts, deletion races, revisions, and private image writes/reads. Browser tests use two isolated sessions and emulator-only custom tokens; the production app does not import the test sign-in helper.

References: [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions), [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin), [Rules unit tests](https://firebase.google.com/docs/rules/unit-tests).

## Dependency notes

`npm audit --omit=dev` reports no production dependency advisories after pinning patched `@grpc/grpc-js` and `tar` overrides. The current Firebase CLI has upstream moderate advisories in development-only transitive packages; `npm audit fix` leaves these unresolved without a breaking downgrade. The CLI is used for trusted emulator fixtures/rules deployment and is not shipped in the browser bundle. Review upstream CLI updates before removing the overrides; do not use `npm audit fix --force` as an automatic downgrade.
