# Firebase cloud sync without an app login screen

Branch: `feature/firebase-cloud-sync`. The existing production sites keep using `main` until this branch is merged and deployed. No real Firebase project, billing account, or production data has been created or changed by this implementation.

## What the app does

- Both hosting origins use the same Firebase project and a shared private workspace. There is no Google account chooser, email/password form, or app registration screen.
- The existing private Sites hosting gate may still require ChatGPT sign-in; this does not add a Firebase login screen or change the Site audience.
- Firebase Anonymous Authentication identifies each browser/origin behind the scenes. Each approved device UID accesses `users/personal/records` and `users/personal/photos`. Anonymous sign-in alone grants no data access.
- Each browser/origin needs one-time device approval. Two sites on two devices can require four approvals. Firebase verifies device tokens; a public Web app config or knowledge of another UID does not grant access.
- Each task, event, goal, note, workout, meal and daily journal entry is one Firestore record. Journal IDs are deterministic per local calendar date (`daily-YYYY-MM-DD`), so simultaneous entries for the same day use the existing conflict flow. Preferences (including profile name, photo ID and crop) and weekly reflection are separate records. The client subscribes once at the app level, rather than reconnecting on every page change.
- Changes are written to a device/project/workspace-scoped outbox before being sent. Trusted devices retain their identity and cached data between sessions. Other sessions use session storage and may need a new approval in a future session. Keep the tab open until pending changes have synced. Photos on an untrusted session stay in memory until uploaded.
- Transactions compare the original, local and remote values. Independent field edits merge. Edits to the same field, or an edit versus a deletion, require a choice in settings. Tombstones retain deletion history.
- Different browser tabs write immutable outbox operation IDs. Forgetting a device is disabled while changes remain pending. Clearing browser data or choosing **ลืมการเชื่อมต่อเครื่องนี้** creates a new UID on reconnect, which needs a fresh approval. Do not enable automatic cleanup of anonymous accounts when relying on long-lived device identities.
- Connecting never automatically uploads the old local dataset. Use **นำข้อมูลในเครื่องขึ้น Cloud** and confirm. It adds missing IDs and keeps existing cloud versions of duplicate IDs. JSON import/export remains available; **ยืนยันแทนที่ข้อมูล** deliberately replaces the selected dataset, including Cloud when connected. Original local-only data is preserved separately.
- Meal and profile images upload to private Storage before their corresponding records sync. Downloads use authenticated SDK requests, rather than public download-token URLs. Selecting a replacement photo creates a new immutable photo ID. Text-only Firestore setup does not sync custom photographs without Storage.
- Deploy the updated `firestore.rules` with the `journal` kind before using this feature with Firebase, and update both hosting origins to this version. Old browser builds do not understand journal records. Draft text stays on its originating device until the user explicitly saves it.
- Deleted/replaced image objects remain private in Storage to support old JSON backups. Resetting cloud records does not garbage-collect Storage objects. Remove unneeded objects through the Firebase console after checking backups.

## Create and connect a real project

1. Create a project in [Firebase Console](https://console.firebase.google.com/). Register a **Web app**; Firebase Hosting is not needed.
2. Enable **Authentication → Sign-in method → Anonymous**. No Google Sign-In provider or OAuth redirect setup is needed for the app.
3. Create a **Cloud Firestore Standard edition** database in production mode. Choose its region before creating it.
4. For photo sync, enable **Cloud Storage** and create its bucket. Storage currently requires a linked billing account and the **Blaze** plan, even if usage stays within a no-cost quota. This branch does not enable billing. See [Firebase Storage billing requirements](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).
5. Copy `.env.example` to `.env.local`. Fill `apiKey`, `authDomain`, `projectId`, and `appId` from **Project settings → Your apps → SDK setup and configuration**. Add `storageBucket` when enabling photo sync; text sync can start without it. These are public Web app identifiers. Never put Admin SDK/private-key credentials in `VITE_*` or the browser.
6. Run `npm run dev`, open settings, select the personal-device option and press **เชื่อม Cloud บนเครื่องนี้**. Copy **รหัสอุปกรณ์**. Cloud access remains denied until the device is approved.
7. Run `npm run cloud:authorize-device -- YOUR_DEVICE_UID` to append the UID to both rules files. The helper preserves previous approvals, validates input and rejects inconsistent rules. The checked-in placeholder permits no devices. Keep approved rules in source control.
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

10. Restart after changing `.env.local`, or press **ตรวจสิทธิ์และซิงก์อีกครั้ง** after deploying approved rules. Wait for **ซิงก์กับ Cloud แล้ว**, then migrate the most complete local dataset or import its latest JSON once. Retain that backup until another approved device verifies the records/photos. Repeat approval for each browser/origin you use, appending new UIDs rather than replacing old approvals.

To revoke a device, run `npm run cloud:revoke-device -- DEVICE_UID`, then deploy the rules again. Revocation restricts Cloud access but does not erase offline copies already downloaded to that device. The Firebase console/CLI administrative sign-in is separate from the app, which has no login screen.

## Publish both hosting versions

Use identical Firebase configuration on both builds. Each browser/origin's anonymous UID must be approved in the deployed rules.

- **GitHub Pages:** Add the five variables from `.env.example` under repository **Settings → Secrets and variables → Actions → Variables**. The Pages workflow injects them only at build time. Merge this branch and let the workflow build/deploy `/life-os/`.
- **Sites:** Build with the same five values in the Site checkout's ignored `.env.local`; run the normal root-path build and publish a new Site version through Sites. Keep the existing Site ID/access settings. The Site checkout created earlier is `C:/Users/supav/Documents/Codex/2026-11-28/new-chat/sites/life-os`.
- Keep `VITE_FIREBASE_USE_EMULATORS=false` in production. The client refuses emulator mode in a production build.
- Missing configuration leaves the app in its existing local/JSON mode. It does not pretend to be synced.
- After deployment, verify anonymous device connection/approval, edits from each origin/device, offline recovery, private photo viewing, revocation and JSON export. Production device access/CORS cannot be verified until the real project exists.

## Tests without a cloud project

Install Node.js 24 LTS and Java 21, then `npm ci`.

```text
npm test
npm run test:cloud
npm run test:cloud:e2e
npm run build:pages
npm run test:pages
```

The emulator commands target **demo-life-os** with no cloud billing. Tests cover unapproved devices, other workspace paths, collection listing, transaction conflicts, deletion races, revisions, and private photos. Browser tests use real anonymous connections with different UIDs, approve them in emulator rules, and verify shared data/offline recovery/photo backups. There is no custom-token sign-in fixture.

References: [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions), [Anonymous Authentication](https://firebase.google.com/docs/auth/web/anonymous-auth), [Rules unit tests](https://firebase.google.com/docs/rules/unit-tests).

## Dependency notes

`npm audit --omit=dev` reports no production dependency advisories after pinning patched `@grpc/grpc-js` and `tar` overrides. The current Firebase CLI has upstream moderate advisories in development-only transitive packages; `npm audit fix` leaves these unresolved without a breaking downgrade. The CLI is used for trusted emulator fixtures/rules deployment and is not shipped in the browser bundle. Review upstream CLI updates before removing the overrides; do not use `npm audit fix --force` as an automatic downgrade.
