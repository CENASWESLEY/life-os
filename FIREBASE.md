# Firebase cloud sync without an app login screen

Firebase support is included in `main`. Production activation is configured separately from the application code: both devices must use the same project configuration, and each browser must be explicitly approved before it can access the shared data.

The project in `.firebaserc` is `life-os-a1f76` (Life Os). Local development reads its public Web app configuration from the ignored `.env.local`; GitHub Pages reads the equivalent repository Actions variables. Credentials from `firebase login` stay outside the repository. Emulator commands explicitly target `demo-life-os` and never use the production project.

Creating a Web app and setting its configuration does not finish activation. Enable Anonymous Authentication, deploy the private rules, approve each device, and explicitly migrate the chosen local dataset. Photo sync additionally requires an active Storage bucket and its rules/CORS setup. No billing upgrade is performed by the application.

## Current deployment: Spark / text-only

The selected production setup uses the no-cost Spark plan with Anonymous Authentication and the existing Standard Firestore database. Storage and billing remain disabled. The project uses its free Firestore quota; exceeding that quota requires waiting for its reset rather than an automatic paid upgrade. Monitor usage in Firebase Console. See [Firestore quotas](https://firebase.google.com/docs/firestore/quotas) and [Firebase pricing](https://firebase.google.com/pricing).

When `VITE_FIREBASE_STORAGE_BUCKET` is empty:

- Explicit local migration sends text records and settings without uploaded profile, background or meal photo IDs. The original local dataset and its IndexedDB photos are preserved.
- Profile/meal photographs, custom backgrounds, image frames and opacity are editable device-local settings. `DeviceImageStore` persists their metadata separately from shared records. Image-only changes do not require Cloud readiness or create outbox operations; incoming text snapshots retain this device's images.
- The Cloud migration panel offers **สำรองข้อมูลเดิมพร้อมรูป**, which exports the preserved pre-Cloud local dataset. The ordinary export includes current shared text plus this device's image choices and blobs.
- JSON imports restore photographs into the active device cache and store their references locally. Only the text projection enters the Cloud outbox. The other device keeps its own image choices.
- Photos resolve only from this device's current cache or its original local photo database. No Firebase Storage check, upload or download is made in this mode. Trusted devices persist choices; session-only devices retain new photographs in memory.
- Same-device tabs merge unrelated image slots and reject conflicting edits. A failed shared outbox write rolls back the accompanying image metadata when it is still this operation's version, without overwriting a later tab's choice.
- The desktop and phone are approved separately. Clearing browser data, changing browser, using localhost or opening a different origin creates another identity and needs another approval.

## What the app does

- Both hosting origins use the same Firebase project and a shared private workspace. There is no Google account chooser, email/password form, or app registration screen.
- The existing private Sites hosting gate may still require ChatGPT sign-in; this does not add a Firebase login screen or change the Site audience.
- Firebase Anonymous Authentication identifies each browser/origin behind the scenes. Each approved device UID accesses `users/personal/records` and `users/personal/photos`. Anonymous sign-in alone grants no data access.
- Each browser/origin needs one-time device approval. Two sites on two devices can require four approvals. Firebase verifies device tokens; a public Web app config or knowledge of another UID does not grant access.
- Each task, event, goal, note, workout, meal, daily journal entry and annual review is one Firestore record. Journal IDs use `daily-YYYY-MM-DD`; annual review IDs use `annual-YYYY`. Preferences and weekly reflection are separate records. In text-only mode the shared preference record excludes device image choices/framing. The client subscribes once at the app level, rather than reconnecting on every page change.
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
7. Run `npm run cloud:authorize-device -- YOUR_DEVICE_UID` to append the UID to both rules files. The helper preserves previous approvals, validates input and rejects inconsistent rules. The checked-in allowlist contains only the explicitly approved browsers. Keep approved rules in source control.
8. Use Node.js 24 LTS for the CLI. Deploy the rules to your actual project explicitly:

   ```text
   npx firebase login
   npx firebase deploy --project YOUR_PROJECT_ID --only firestore:rules
   ```

   Do not switch the production database to open/test-mode rules.

   Once Storage has been enabled and its bucket created, deploy its rules separately:

   ```text
   npx firebase deploy --project YOUR_PROJECT_ID --only storage
   ```

9. Configure authenticated image downloads on the bucket using `storage.cors.json`, for example from a machine with Google Cloud CLI or Cloud Shell:

   ```text
   gcloud storage buckets update gs://YOUR_STORAGE_BUCKET --cors-file=storage.cors.json
   ```

10. Restart after changing `.env.local`, or press **ตรวจสิทธิ์และซิงก์อีกครั้ง** after deploying approved rules. Wait for **ซิงก์กับ Cloud แล้ว**, then migrate the most complete local dataset or import its latest JSON once. Retain that backup until another approved device verifies the records/photos. Repeat approval for each browser/origin you use, appending new UIDs rather than replacing old approvals.

To revoke a device, run `npm run cloud:revoke-device -- DEVICE_UID`, then deploy the rules again. Revocation restricts Cloud access but does not erase offline copies already downloaded to that device. The Firebase console/CLI administrative sign-in is separate from the app, which has no login screen.

## Publish both hosting versions

Use identical Firebase configuration on both builds. Each browser/origin's anonymous UID must be approved in the deployed rules.

- **GitHub Pages:** Add the four required variables from `.env.example` under repository **Settings → Secrets and variables → Actions → Variables**, plus `VITE_FIREBASE_STORAGE_BUCKET` when Storage is ready. The Pages workflow injects them only at build time. Run **Deploy Life OS to GitHub Pages → Run workflow** on `main` after changing variables; an already deployed build does not pick up new variables automatically.
- **Sites:** Build with the same five values in the Site checkout's ignored `.env.local`; run the normal root-path build and publish a new Site version through Sites. Keep the existing Site ID/access settings. The Site checkout created earlier is `C:/Users/supav/Documents/Codex/2026-11-28/new-chat/sites/life-os`.
- Keep `VITE_FIREBASE_USE_EMULATORS=false` in production. The client refuses emulator mode in a production build.
- Missing configuration leaves the app in its existing local/JSON mode. It does not pretend to be synced.
- After deployment, verify anonymous device connection/approval, edits from each origin/device, offline recovery, private photo viewing, revocation and JSON export. Production device access/CORS cannot be verified until the real project exists.

In a text-only build, device images are overlaid on shared text and never enter new Cloud operations. In a photo-enabled build, the sync engine uploads every referenced image before publishing the corresponding record; Storage must be ready first. Keep the original JSON export containing photos until both devices have verified the migrated data.

## Annual journal reviews

Deploy `firestore.rules` with the `annualReviews` kind before releasing the corresponding frontend. Refresh both devices to this build; older strict Cloud decoders do not understand the new kind. The JSON version remains 1, and old backups default to an empty annual-review collection.

Each year stores freeform reflection, wins, lessons and up to 200 named checklist intentions with checked state. Progress is calculated from checked items, without creating or completing ordinary tasks/goals automatically. Annual drafts remain device-scoped until explicit save, survive navigation/reload on trusted devices, and retain their base revision so concurrent edits require an explicit reload. Saved reviews/checklists appear in the exported yearly HTML book.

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

The Cloud browser command runs the photo-enabled scenarios on port `5190`, then starts a separate text-only run on `5191`. The Vite processes run sequentially to respect the project lock; both runs reset only the `demo-life-os` emulator data. The text-only scenario also verifies that the original local-photo backup remains complete while the shared dataset excludes those private image references.

References: [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions), [Anonymous Authentication](https://firebase.google.com/docs/auth/web/anonymous-auth), [Rules unit tests](https://firebase.google.com/docs/rules/unit-tests).

## Dependency notes

`npm audit --omit=dev` reports no production dependency advisories after pinning patched `@grpc/grpc-js` and `tar` overrides. The current Firebase CLI has upstream moderate advisories in development-only transitive packages; `npm audit fix` leaves these unresolved without a breaking downgrade. The CLI is used for trusted emulator fixtures/rules deployment and is not shipped in the browser bundle. Review upstream CLI updates before removing the overrides; do not use `npm audit fix --force` as an automatic downgrade.
