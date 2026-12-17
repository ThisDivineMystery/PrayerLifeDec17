# PrayerLife — Development Handoff Document

**App:** Remix: PrayerLife (*This Divine Mystery* by Laura Taylor Cox)  
**Owner / Primary Tester:** `laura@thisdivinemystery.com`  
**Document Generated:** December 17, 2026  
**Target Environment:** Google AI Studio Build — Development Preview (`https://ais-dev-fpkmrpvd65ia5k356hopru-403515740133.us-west1.run.app`)  
**Shared Preview URL:** `https://ais-pre-fpkmrpvd65ia5k356hopru-403515740133.us-west1.run.app`

> **How to Read This Document**  
> This handoff is written for **both the app owner (plain-language overview and checklists)** and **any incoming developer or AI assistant (exact technical architecture, file changes, safeguards, and verification gaps)**.  
>  
> **Transparency Note on Prompt History:** Earlier turns in this long session were condensed by session memory compaction. Prompts whose full original text remained intact are marked **`[Verbatim]`**, while earlier turns condensed prior to compaction are marked **`[Compacted Summary]`** so no historical wording is fabricated or guessed.

---

## 1. Executive Snapshot (For App Owner & Incoming Team)

### What We Are Building & Protecting
PrayerLife is an existing spiritual journaling and guided prayer web app. The goal of this work has been to add **strictly private Cloud Firestore saving** tied to each user's existing Google Sign-In account so that a user can:
1. Write and save prayers in their private PrayerLife journal.
2. Sign out and return later—or sign in on another computer, phone, or tablet—and find those same prayers, answered prayer records, milestones, streaks, assessment results, prayer paths, and reminder preferences.
3. Know that no other PrayerLife user can read or modify their private journal.

### Non-Negotiable Project Guardrails
Every past and future change must respect these strict boundaries set by the app owner:
- **Preserve the existing app:** Do not redesign PrayerLife or change its appearance, wording, colors, fonts, layout, buttons, pages, assessment questions, prayer paths, or navigation.
- **Preserve authentication:** Keep the existing Google Sign-In and Firebase Authentication setup intact.
- **One named Firestore database only:** Connect strictly to `ai-studio-remixprayerlife-7e954a18-00f7-43cb-a971-3f033f8b8337` (never `(default)`, and never create a new database).
- **No billing changes:** Do not enable billing or upgrade the Firebase plan.
- **Protect all prayer data:** Never overwrite or delete existing prayers, never silently wipe `localStorage`, and require explicit user confirmation before migrating local browser entries to the cloud.
- **No automatic rule deployment or public publishing without consent:** Security rules are reviewed and published manually by the owner in Firebase Console unless explicitly instructed otherwise.

### Current Status at a Glance

| Area | Current Status | Notes |
| :--- | :--- | :--- |
| **App Compilation & Type Safety** | **VERIFIED** | `npm run build` (`vite build` + `esbuild`) and `tsc --noEmit` pass with 0 errors. |
| **Automated Sync Safeguards** | **VERIFIED (Unit/Local)** | All 8/8 tests in `tests/sync-safeguards.test.ts` pass. |
| **Prayer-Saving Workflow Stabilization** | **IMPLEMENTED (Dev Only)** | Form text preserved on failure, retry ID reuse, auth init gate, and `getDocFromServer` server verification added. |
| **Temporary Diagnostic Button** | **REMOVED** | The temporary "Test Cloud Connection" UI and component (`CloudDiagnosticButton.tsx`) have been cleanly removed. |
| **Live Cloud Write & Cross-Device Sync** | **PENDING LIVE BROWSER TEST** | **Important:** Automated builds and unit tests do not test live authenticated writes to Firestore from Laura's Mac/phone browser. |

---

## 2. Chronological Prompt History

> **Legend:**  
> - **`[Compacted Summary]`** — Reconstructed faithfully from preserved session history after earlier conversation compaction (truncated raw portions are not guessed).  
> - **`[Verbatim]`** — Preserved word-for-word from the active session history.

### Phase 1 — Initial Goal & Constraints `[Compacted Summary]`
- **User Prompt 1 Summary:** Requested completing private cloud-saving for the existing PrayerLife app (*This Divine Mystery* by Laura Taylor Cox) while strictly preserving existing Google Sign-In, Firebase Auth configuration, appearance, wording, colors, fonts, layout, buttons, pages, assessment questions, prayer paths, and navigation. Required signed-in users to save and retrieve prayers, answered prayers, journal history, assessment results, personalized prayer paths, progress, milestones, and reminder preferences across devices with strict per-user privacy.

### Phase 2 — Plan Approval & Conditions `[Compacted Summary]`
- **User Prompt 2 Summary:** Approved the private cloud-storage implementation plan under 8 strict conditions:
  1. Preserve existing Google Sign-In, appearance, wording, prayer entries, and assessment functionality.
  2. Connect only to the existing named Firestore database (do not create another database).
  3. Preserve all existing local prayer data and require confirmation before migrating it.
  4. Do not overwrite or delete existing prayers during synchronization.
  5. Do not enable billing or upgrade the Firebase plan.
  6. Do not modify or publish Firebase security rules automatically; instead provide exact private-access rules and step-by-step Firebase Console instructions.
  7. Stop and ask for confirmation after code changes before running cloud-saving tests requiring the new rules.
  8. Report any errors or incomplete work rather than claiming success.

### Phase 3 — Security Rules Published & Verification Guidance Requested `[Compacted Summary]`
- **User Prompt 3 Summary:** Confirmed private Firestore security rules were published in Firebase Console to the named database. Asked to verify PrayerLife could save and retrieve private prayer entries without modifying code, wording, design, or functionality. Requested answers on whether publishing to Vercel was required before cross-device testing, plus step-by-step instructions to test on Mac, retrieve on phone, and verify another Google account cannot access the private journal.

### Phase 4 — First Cloud-Saving Bug Report ("Cross-Device Test Prayer") `[Compacted Summary]`
- **User Prompt 4 Summary:** Reported that after creating `"Cross-Device Test Prayer"` while signed in with Google, the app displayed `"Prayer entry logged into my book of faith"` and showed the prayer in My Prayer Entries, yet Firebase Console only showed `milestones` and `progress` collections—with **no `prayers` collection**. Requested a read-only investigation checking:
  1. Whether the save button actually calls the Firestore prayer-saving function.
  2. Whether the app was saving only to `localStorage`.
  3. Whether Firestore returned a permission or connection error.
  4. Whether the correct named Firestore database was used.
  5. Whether the app reported success before cloud saving completed.
  6. Whether the prayer was saved under a different path or Firebase user ID.

### Phase 5 — Approved Fix for Undefined Fields, Migration Consent & Success Messaging `[Compacted Summary]`
- **User Prompt 5 Summary:** Approved corrections to Firestore prayer saving with safeguards:
  1. Fix the `undefined`-field error in `saveCloudPrayer` so entries without AI suggestions succeed in Firestore.
  2. Preserve all valid prayer fields while stripping `undefined` optional values before writing.
  3. Do not auto-upload local prayers without permission; use `"Save My Journal"` and `"Not Now"`.
  4. Prevent duplicate prayers during migration and avoid overwriting conflicting entries without confirmation.
  5. Do not display cloud-save success until Firestore confirms the write succeeded.
  6. Display a clear local-backup/not-synced message if cloud saving fails.

### Phase 6 — Migration Disappearance Bug Report `[Compacted Summary]`
- **User Prompt 6 Summary:** Reported clicking `"Save My Journal"` to transfer `"Cross-Device Test Prayer"`, after which the migration window closed, the dashboard showed `0` prayer entries, the journal showed no entries, and Firestore still had no `prayers` collection. Requested a read-only investigation (without clearing `localStorage` or changing code) into what happened to the prayer across `localStorage`, backup cache, migration, and Firestore, followed by the smallest safe correction proposal.

### Phase 7 — Approved Sync & Backup Safeguards `[Compacted Summary]`
- **User Prompt 7 Summary:** Approved corrections with strict data-loss protections:
  1. Fix `getCloudPrayers` so reading from Firestore (empty, partial, or error) never replaces or deletes unsynced local prayer entries; keep unsynced pending prayers separate from the cloud cache.
  2. Combine cloud and pending local entries safely, deduplicating by stable prayer ID and preserving both versions (never silently overwriting) if content conflicts.
  3. Fix `migrateLocalDataToCloud` so local storage is not cleared when zero items migrate or when writes fail, and verify uploaded items.

### Phase 8 — Second Cloud-Saving Bug Report ("Cloud Verification Prayer 1") `[Compacted Summary]`
- **User Prompt 8 Summary:** Reported creating `"Cloud Verification Prayer 1"` while signed in with Google; both success banners appeared, yet refreshing Firebase Console still showed no `prayers` collection (while `assessments` and `milestones` were present). Requested a runtime diagnosis tracing the save from button click to Firestore, checking swallowed exceptions, return values, local-only fallback, misleading notifications, exact project/DB/UID/path, and whether writes went elsewhere.

### Phase 9 — Read-Only Diagnostic Audit Request `[Compacted Summary]`
- **User Prompt 9 Summary:** Noted Google Sign-In worked on Mac and test prayers were visible in the AI Studio Remix app (`"Cloud Verification Prayer 1"` and `"Firebase Test October 21"`), yet no `prayers` collection appeared in Firestore. Requested a strictly read-only audit answering 7 specific questions covering project/DB IDs, auth initialization timing, storage locations, false-success paths, presence of the two test prayers without exposing private text, local-only fallback handling, and the smallest recommended Mac verification test.

### Phase 10 — Operation Cloud Nine Plan Request `[Compacted Summary]`
- **User Prompt 10 Summary:** Initiated **"PRAYERLIFE — OPERATION CLOUD NINE"** in three phases:
  - *Phase 1:* Confirm configuration (`gen-lang-client-0058238397`, `ai-studio-remixprayerlife-7e954a18-00f7-43cb-a971-3f033f8b8337`), inspect Google Auth initialization, and review Firestore rules without changing them.
  - *Phase 2:* Design the smallest safe controlled test writing a disposable `CLOUD NINE VERIFICATION` prayer under `users/{uid}/prayers/{prayerId}` with direct server read-back (`getDocFromServer` / `getDocsFromServer`) and field verification, waiting for approval before executing.
  - *Phase 3:* Examine how false-positive success, guest fallback during auth init, cached entries, and swallowed errors occur.
- **User Follow-Up Approval (Operation Cloud Nine Script Modifications) `[Verbatim]`:**
  > I approve the Operation Cloud Nine controlled verification plan with three modifications:
  > 1. After reading the test document directly from the server, verify that the document ID, title, and content all match the values originally written. Only report PASSED if every comparison succeeds and the server read succeeds.
  > 2. Wrap the verification in appropriate error handling. Report the exact Firebase error code and message if authentication, writing, or reading fails. Do not display credentials or authentication tokens.
  > 3. Do not automatically delete the test document. Leave it available for manual inspection in Firebase Console.
  >
  > Do not modify existing PrayerLife code, security rules, authentication settings, or existing prayers.
  > Please provide the complete revised verification script, ready for my review. Do not execute it yet.
  > Also explain exactly where I should run the script in Chrome Developer Tools, including how to select the PrayerLife application frame rather than the Google AI Studio parent frame.

### Phase 11 — Safe Verification Button `[Verbatim]`
- **User Prompt 11:**
  > **OPERATION CLOUD NINE — Safe Verification Button**
  >
  > Instead of running JavaScript through Chrome Developer Tools, please create a temporary diagnostic button in the PrayerLife development preview.
  >
  > Label it **Test Cloud Connection**.
  >
  > When clicked, the button should:
  > 1. Confirm Firebase Authentication has fully initialized and I am signed in.
  > 2. Verify the correct named Firestore database is selected.
  > 3. Create one uniquely identified, disposable CLOUD NINE VERIFICATION record under my authenticated user's private prayers collection.
  > 4. Read that exact record directly from the Firestore server, bypassing local caches.
  > 5. Verify the document ID, title, and content match exactly.
  > 6. Display a clear PASS or FAIL result, including any Firebase error code.
  > 7. Leave the test record available for inspection in Firebase Console.
  >
  > **Safety requirements:**
  > - Do not change existing prayer-saving functionality.
  > - Do not modify existing prayers, browser storage, security rules, or authentication settings.
  > - Do not automatically delete the test record.
  > - Do not expose credentials, tokens, or private prayer contents.
  > - Keep the diagnostic button separate from the normal PrayerLife interface.
  > - Do not publish or deploy the app.
  >
  > Make only the minimum code changes necessary for this temporary diagnostic feature. Explain what you changed and confirm that the project builds successfully.
  >
  > Do not execute the test automatically. Wait for me to click the button.

### Phase 12 — Workflow Stabilization & Diagnostic Cleanup `[Verbatim]`
- **User Prompt 12:**
  > Stabilize PrayerLife's existing prayer-saving workflow in this DEVELOPMENT version only.
  >
  > Problem: The app displays a successful-save message, but prayers sometimes disappear after leaving the journal and returning.
  >
  > Make these focused changes:
  > 1. In DailyLog.tsx, do not clear the prayer form or display success when saving fails or only a local pending backup was created. Preserve the complete prayer text and show a clear retry message. Disable repeated submissions while saving. Use the same prayer document ID on retry to avoid duplicates.
  > 2. In App.tsx, wait for Firebase authentication initialization before deciding between cloud and guest storage. Ensure the authenticated user UID matches the intended prayer owner. Only update progress or streaks after a confirmed successful save.
  > 3. In firebase.ts, inspect the actual Firestore write outcome. Distinguish server-confirmed success from locally queued or failed cloud writes. Never report a failed write as successfully synchronized. Preserve existing pending prayers without deleting or overwriting them.
  > 4. Remove the temporary Cloud Nine diagnostic button from the visible interface and its development-only component.
  >
  > STRICT SAFETY RULES: Do not change Firebase project/database IDs, Firestore security rules, authentication providers, existing prayers, user records, or other app features. Do not erase local storage, change migration behavior, push to GitHub, publish, or deploy. Do not run destructive tests or create test records automatically.
  >
  > After editing, run TypeScript/build checks and existing sync safeguard tests if available. Report the exact files modified, test results, any unresolved issues, and whether a failed cloud save can still incorrectly show success. Do not claim real cloud persistence has been tested by compilation alone.

### Phase 13 — Handoff Documentation Request `[Verbatim]`
- **User Prompt 13:**
  > can you create a handoff document of all of the prompts we’ve used in this app and the changes we’ve made
- **Clarifying Selections Confirmed:**
  - *Audience:* Both app owner and another developer or AI assistant.
  - *Compacted Prompt Handling:* Include preserved prompts verbatim and summarize compacted earlier prompts clearly.
  - *Delivery Format:* Saved as a Markdown handoff file (`HANDOFF.md`) in the project root.

---

## 3. Summary of All Changes Made (Chronological Engineering Log)

### Stage 1: Private Cloud Architecture & User Controls
- **Named Firestore Binding (`src/firebase.ts`, `firebase-applet-config.json`):** Bound Firestore explicitly via `getFirestore(app, firebaseConfig.firestoreDatabaseId)` to target the named instance rather than `(default)`.
- **Private Subcollection Model (`firebase-blueprint.json`, `src/firebase.ts`):** Implemented read/write operations under `users/{uid}/prayers/{prayerId}`, `users/{uid}/progress/main`, `users/{uid}/milestones/{milestoneId}`, `users/{uid}/settings/main`, and `users/{uid}/assessments/{assessmentId}`.
- **Google Auth Integration & Modals (`src/App.tsx`, `src/components/MigrationModal.tsx`, `src/components/UnauthorizedDomainModal.tsx`, `src/components/AccountModal.tsx`, `src/components/DomainAuthModal.tsx`):**
  - Preserved sign-in/sign-out controls and guest isolation (signing out clears cloud state from React memory and restores guest storage).
  - Added user-confirmed migration modal (`"Save My Journal"` / `"Not Now"`).
  - Added helpful guidance modal if Firebase reports `auth/unauthorized-domain`.
- **Per-User Security Rules (`firestore.rules`):** Documented owner-only rules matching `/users/{userId}/{document=**}` where `request.auth != null && request.auth.uid == userId`.

### Stage 2: Data-Loss & Undefined-Field Safeguards
- **Sanitization (`dataService.cleanPayload` in `src/firebase.ts`):** Strips keys whose value is `undefined` (such as optional `aiSuggestions` or `specificityPrompt`) before `setDoc`, preventing Firestore rejections when prayers are submitted without AI suggestions.
- **Partitioned Browser Storage (`src/firebase.ts`):** Separated local browser keys so cloud reads never overwrite unsynced prayers:
  - Guest prayers: `prayerlife_guest_prayers` (plus legacy `prayerlife_prayers`)
  - Unsynced pending cloud queue: `prayerlife_pending_prayers_{uid}` (plus legacy `prayerlife_cloud_backup_prayers_{uid}`)
  - Server-fetched cloud cache: `prayerlife_cloud_cache_prayers_{uid}`
  - Post-migration safety snapshot: `prayerlife_migrated_backup_{uid}`
- **Non-Destructive Deduplication & Conflict Preservation (`combineAndDeduplicatePrayers`):** Merges cloud and pending lists by `id`. If an entry shares the same `id` with differing `title` or `content`, both versions are kept (preserving the local version under `${id}_local_conflict` titled `"... (Local Version)"`) so data is never silently overwritten.
- **Hardened Migration (`migrateLocalDataToCloud`):** Refuses to report success if zero items need migration, verifies uploaded prayer existence and content in Firestore, and preserves local backup snapshots even after successful migration.
- **Automated Test Suite (`tests/sync-safeguards.test.ts`):** Added 8 unit/integration tests covering empty cloud fetches, partial cloud lists, offline failures, migration retention, zero-item failure prevention, duplicate IDs, conflicting content preservation, and `undefined`-property stripping.

### Stage 3: Operation Cloud Nine Diagnostic Tool (Temporary — Now Removed)
- **Diagnostic Audit:** Traced earlier false-positive saves to three root causes:
  1. Guest fallback running if `currentUser` was `null` (or before `onAuthStateChanged` resolved) while still returning `{ success: true }`.
  2. `DailyLog.tsx` showing `"Prayer entry logged to your book of faith!"` unconditionally on form submit and clearing form inputs even on error.
  3. `saveCloudPrayer` returning `{ success: false, offline: true }` after `setDoc` without verifying direct server persistence (`getDocFromServer`), while `getCloudPrayers` surfaced local pending/cached records seamlessly.
- **Temporary Button (`src/components/CloudDiagnosticButton.tsx`):** Added a separate "Test Cloud Connection" diagnostic card in `src/App.tsx` for interactive browser testing, then **fully deleted** `CloudDiagnosticButton.tsx` and unmounted it from `src/App.tsx` in Phase 12 per owner instructions.

### Stage 4: Prayer-Saving Workflow Stabilization (Current State)
1. **`src/firebase.ts` (`saveCloudPrayer`):**
   - Imports `getDocFromServer` from `firebase/firestore`.
   - Validates `auth.currentUser` is initialized and `auth.currentUser.uid === uid` before attempting a write; otherwise queues locally in pending storage and returns `{ success: false, offline: true, error }`.
   - Calls `setDoc(prayerDoc, sanitized, { merge: true })`, then immediately calls `await getDocFromServer(prayerDoc)` and confirms `serverSnap.exists() && !serverSnap.metadata.fromCache`.
   - Only removes the entry from pending storage and updates the cloud cache after server confirmation succeeds. Never returns `{ success: true }` for a queued/failed write.
2. **`src/App.tsx` (`waitForAuthReady` & `handleAddPrayer`):**
   - Added `isAuthReady` state (set when `onAuthChange` fires) and `waitForAuthReady()` so `handleAddPrayer` waits for Firebase Auth initialization before deciding between cloud and guest storage.
   - Verifies `newPrayer.userId === activeUser.uid` for signed-in writes.
   - Accepts optional `existingId` so retries reuse the same document ID.
   - Strictly gates `setPrayers`, streak calculation, badge unlocks, level updates, and `updateProfileAndSave` behind `if (!saveResult.success) return saveResult;`.
3. **`src/components/DailyLog.tsx` (`handleSubmit` & Form UI):**
   - Tracks `isSubmitting`, `activeDocId`, and `retryNotice`.
   - Disables the submit button while saving (`SAVING PRAYER...`) to block duplicate clicks.
   - Generates and retains `activeDocId` on failure so clicking **RETRY SAVING PRAYER** writes to the exact same Firestore document ID.
   - Preserves `title`, `content`, and `aiResult` if `result?.success` is not `true`, displaying an amber `⚠️ Save Incomplete` retry banner instead of `"Prayer entry logged to your book of faith!"`.

---

## 4. Technical Architecture & Data Reference (For Incoming Developers)

### Firebase Configuration (`firebase-applet-config.json`)
- **Project ID:** `gen-lang-client-0058238397`
- **Named Firestore Database ID:** `ai-studio-remixprayerlife-7e954a18-00f7-43cb-a971-3f033f8b8337`
- **Auth Domain:** `gen-lang-client-0058238397.firebaseapp.com`
- **Active Rules (`firestore.rules`):**
  ```javascript
  rules_version = '2';

  service cloud.firestore {
    match /databases/{database}/documents {
      // Strictly isolate all documents under users/{userId} to the authenticated owner
      match /users/{userId}/{document=**} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
  ```

### Stabilized Prayer-Save Data Flow

```
User clicks "ADD TO MY PRAYER JOURNAL" (DailyLog.tsx)
   │
   ├──► Locks submit button (`isSubmitting = true`)
   ├──► Locks stable `activeDocId` (reused on any retry)
   │
   ▼
handleAddPrayer (App.tsx)
   │
   ├──► Waits for `isAuthReady` (`waitForAuthReady()`)
   │
   ├─── [Signed Out after Auth Ready] ──► Saves to `prayerlife_guest_prayers` ──► Updates UI & Streaks
   │
   └─── [Signed In: activeUser.uid confirmed]
           │
           ▼
        saveCloudPrayer(uid, prayer) (firebase.ts)
           │
           ├──► Guard: `auth.currentUser.uid === uid`
           ├──► Strip `undefined` fields (`cleanPayload`)
           ├──► `setDoc(users/{uid}/prayers/{id})`
           ├──► `getDocFromServer(users/{uid}/prayers/{id})`
           │
           ├─── [Server Confirmed (`exists && !fromCache`)]
           │       ├──► Remove from pending queue, update cloud cache
           │       ├──► Return `{ success: true }`
           │       └──► App updates prayers/streaks; DailyLog clears form & shows success
           │
           └─── [Write Error OR Cache-Only Response]
                   ├──► Preserve in `prayerlife_pending_prayers_{uid}`
                   ├──► Return `{ success: false, offline: true, error }`
                   └──► App skips streak increment; DailyLog keeps draft text & shows "RETRY SAVING PRAYER"
```

### Notable Codebase Observations for Next Developer
- **Secondary Update Flows:** `handleAddPrayer` now strictly gates UI state and progression on confirmed server saves. Note that `handleToggleAnswered` in `src/App.tsx` still updates local `prayers` state optimistically before `saveCloudPrayer` completes (though it shows an error notice if cloud sync fails), and `saveCloudProgress` / `saveCloudSettings` / `saveCloudMilestone` catch Firestore errors silently (`console.warn`). If future stability work is needed beyond prayer creation, audit those helper methods next.
- **Unresolved / Pending Live Checks:** Look closely at why earlier tests (`"Cross-Device Test Prayer"`, `"Cloud Verification Prayer 1"`) had `milestones`/`progress`/`assessments` in Firestore without `prayers`. Now that `saveCloudPrayer` no longer silently returns success on cache-only/failed writes and `DailyLog` surfaces the exact `error` string in `retryNotice`, a live test in the authenticated Mac browser will either write to `users/{uid}/prayers` cleanly OR display the exact Firestore error code/message directly inside the form.

---

## 5. Verification Matrix & Recommended Next Steps

### Automated Checks Executed (Latest Codebase State)

| Check | Command | Result | Scope Covered |
| :--- | :--- | :--- | :--- |
| TypeScript Check | `npx tsc --noEmit` (`npm run lint`) | **PASSED (0 errors)** | Static types across client & server files. |
| Production Bundle | `npm run build` | **PASSED** | `vite build` + `esbuild server.ts` compilation. |
| Sync Safeguard Tests | `npx tsx tests/sync-safeguards.test.ts` | **PASSED (8/8)** | `localStorage` cache/pending separation, deduplication, conflict preservation, `cleanPayload`. |

> **Verification Boundary:** None of the automated checks above connect to live Firebase Auth or the live Firestore database from an authenticated browser session.

### Recommended Next Steps

#### For Laura (App Owner — Safe Live Verification in Development Preview)
1. **Open the Development Preview** (`https://ais-dev-fpkmrpvd65ia5k356hopru-403515740133.us-west1.run.app`) and confirm the top header says **Signed in as `laura@thisdivinemystery.com`**.
2. **Submit one test prayer** in **Prayer Journal & Checklist**:
   - **If cloud save succeeds:** The form will clear, the success banner will appear, and the document will appear in Firebase Console under database `ai-studio-remixprayerlife-7e954a18-00f7-43cb-a971-3f033f8b8337` at `users/{your-uid}/prayers/{pray_...}`.
   - **If cloud save fails:** Your prayer text will remain safely in the editor, streaks will not falsely advance, and an amber **Save Incomplete** box will display the exact reason with a **RETRY SAVING PRAYER** button. Share that exact message with your developer/assistant.
3. **Cross-Device & Isolation Test (Once Step 2 Succeeds):**
   - Sign in with the same Google account on your phone/tablet (or an Incognito browser window) to confirm the prayer loads from Firestore.
   - Optionally sign in with a secondary Google account to verify it sees an empty private journal and cannot view `laura@thisdivinemystery.com`'s prayers.

#### For the Incoming Developer / AI Assistant
1. Read `firebase-applet-config.json`, `firestore.rules`, `src/firebase.ts`, `src/App.tsx`, and `src/components/DailyLog.tsx` before making any changes.
2. Never change `projectId` or `firestoreDatabaseId`, and never clear `prayerlife_pending_prayers_{uid}` or `prayerlife_guest_prayers` on empty cloud reads.
3. If the owner reports an error string from the new `Save Incomplete` retry banner during live testing, diagnose that exact error code against the named database and published rules without reintroducing optimistic false-success banners.
