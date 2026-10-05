# Private Google Authentication & Cloud Firestore Persistence Plan

A phased, zero-disruption integration adding private Google account login and Cloud Firestore synchronization to the PrayerLife app, keeping every user's sacred prayer journal strictly confidential and accessible across devices.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following architectural and user experience decisions have been aligned with your preferences:

- **Confirmed Decision 1 (Migration Confirmation)**: When a user signs in with an existing local journal, a modal will immediately ask: *"Would you like to save your current PrayerLife journal to your Google account so you can return to it later?"*. If accepted, local records are copied into private cloud storage; if declined, local records stay in browser storage without being uploaded.
- **Confirmed Decision 2 (Sign-Out Isolation)**: Signing out immediately clears active memory state and restores separate guest storage so private cloud journal entries are never visible on a shared computer after signing out.
- **Confirmed Decision 3 (Strict Data Privacy)**: All Firestore paths are strictly quarantined under `users/{uid}/*` with per-user security rules (`request.auth.uid == userId`). No community walls, shared collections, or cross-user visibility.
- **Confirmed Decision 4 (Domain Authorization Guard)**: If Google Sign-In returns `auth/unauthorized-domain`, the interface presents a clear, actionable guide explaining how to add the current URL in Firebase Console without disrupting the app experience.

---

### 1. Overview & Core Concept

- **What It Does**: Enables users and their family members (such as daughters using multiple devices) to sign in with their Google/Gmail accounts, save their prayer entries, answered prayers, streaks, milestone badges, and prayer path progress to their private cloud space, and return to it anytime.
- **Target Audience**: PrayerLife journal users seeking confidential, continuous prayer logs across smartphones, tablets, and laptops.
- **Key Value**: Prayers are preserved permanently in a private, encrypted personal cloud space while retaining complete offline local functionality when signed out.

---

### 2. User Experience & Visual Design

The existing visual identity, colors, typography, spiritual language, assessment quiz, prayer path logic, milestone logic, and streak tracking remain 100% untouched.

#### User Flow 1: Guest Browsing (Default / Signed-Out)
1. User visits the app. The header displays a warm, simple **"Sign in with Google"** button alongside the streak counter.
2. Below the header, a gentle subtitle states: *"PrayerLife is saved in this browser until you sign in."*
3. The user can create prayers, check off answers, and follow their guided prayer path entirely within browser storage.

#### User Flow 2: Signing In & Migration Decision
1. User clicks **"Sign in with Google"**. A Google popup appears.
2. If the user already has entries in their local browser journal, a prompt appears:
   > *"Would you like to save your current PrayerLife journal to your Google account so you can return to it later?"*
   > - **[Save to Google Account]**: Copies local prayers, answered records, streak, badges, and settings to their private Firestore path (`users/{uid}/*`).
   > - **[Keep in This Browser Only]**: Leaves local entries in browser storage without uploading.
3. The header seamlessly transitions to show:
   - **"Signed in as [user email]"**
   - A discreet **"Sign out"** button.
   - A reassuring note: *"Your PrayerLife journal is private to your account."*

#### User Flow 3: Continuous Cloud Sync
1. Any newly added prayer, answered checklist toggle, or completed prayer path step writes directly to `users/{uid}/*`.
2. Browser storage acts as a secondary local cache for instant zero-latency loading.

#### User Flow 4: Sign Out
1. User clicks **"Sign out"**.
2. Active state in memory is reset. Cloud prayers are unmounted from the screen.
3. The app restores the separate local guest journal cleanly.

#### User Flow 5: Domain Setup Guide (if needed)
- If the browser encounters `auth/unauthorized-domain`, a friendly dialog appears explaining that the current URL needs to be added in **Firebase Console → Authentication → Settings → Authorized domains**, without altering or breaking the app codebase.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Document & Subcollection Hierarchy**
  - *Chosen Approach*: `users/{uid}/prayers/{prayerId}`, `users/{uid}/progress/main`, `users/{uid}/milestones/{milestoneId}`, and `users/{uid}/settings/main`.
  - *Why*: Strict alignment with your exact specification; guarantees single-document security isolation where parent-level collection scans cannot expose another user's prayer data.
  - *Alternatives Considered*: Flat root collections with query filters (rejected to prevent any risk of cross-user query leaks).

- **Decision 2: Dual-Mode Persistence Strategy**
  - *Chosen Approach*: Guest users continue using existing `localStorage` keys; signed-in users make Firestore the authoritative source of truth with local mirroring.
  - *Why*: Ensures zero regressions for offline usage or first-time exploratory sessions while providing cloud permanence for account holders.

- **Decision 3: Zero Visual Disruption**
  - *Chosen Approach*: Keep the existing TDM header and dashboard layout; integrate the sign-in status into the existing right-hand navigation bar slot.
  - *Why*: Maintains familiar branding, colors, typography, and sacred user atmosphere.

---

### 4. Technical Architecture & Data Strategy

#### System Diagram

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PrayerLife React Client                         │
│                                                                        │
│   ┌─────────────────────┐              ┌───────────────────────────┐   │
│   │ Top Header Bar      │              │ Tab Views                 │   │
│   │ - "Sign in with     │              │ - Guided Prayer Path      │   │
│   │    Google" button   │              │ - Prayer Journal & Log    │   │
│   │ - "Signed in as     │              │ - PrayerLife Progress     │   │
│   │    [email]"         │              │                           │   │
│   │ - "Sign out" link   │              │                           │   │
│   └──────────┬──────────┘              └─────────────┬─────────────┘   │
│              │                                       │                 │
│              ▼                                       ▼                 │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                       PrayerLife Data Engine                   │   │
│   │    (Firebase Auth State + Firestore Sync + Local Storage)      │   │
│   └───────────────┬───────────────────────────────┬────────────────┘   │
└───────────────────┼───────────────────────────────┼────────────────────┘
                    │                               │                     
                    │ Authenticated (uid)           │ Signed Out / Guest  
                    ▼                               ▼                     
┌───────────────────────────────────────┐   ┌────────────────────────────┐
│      Cloud Firestore (Private)        │   │    Browser LocalStorage    │
│                                       │   │                            │
│  users/{uid}/                         │   │  - prayerlife_guest_prayers│
│   ├── prayers/{prayerId}              │   │  - prayerlife_guest_user   │
│   ├── progress/main                   │   │                            │
│   ├── milestones/{milestoneId}        │   └────────────────────────────┘
│   └── settings/main                   │                                 
└───────────────────────────────────────┘                                 
```

#### Firestore Data Model

1. **`users/{uid}/prayers/{prayerId}`**:
   - `id`: string
   - `title`: string
   - `content`: string
   - `isAnswered`: boolean
   - `answeredAt`: ISO timestamp string | null
   - `createdAt`: ISO timestamp string
   - `specificityPrompt`: optional string
   - `aiSuggestions`: optional string
   - `isShared`: boolean (defaults to false; strictly private)

2. **`users/{uid}/progress/main`**:
   - `streakCount`: number
   - `lastPrayerDate`: string | null
   - `level`: string ("PrayerLife Foundation" | "Steady Prayer" | "Faith Builder" | "Prayer Warrior")

3. **`users/{uid}/milestones/{milestoneId}`**:
   - `id`: string (e.g., `first_prayer`, `streak_3`, `prayer_10`, `first_answered`)
   - `unlockedAt`: ISO timestamp string

4. **`users/{uid}/settings/main`**:
   - `displayName`: string
   - `email`: string
   - `reminderTime`: string
   - `focusAreas`: string[]
   - `planType`: string
   - `completedSteps`: number[]
   - `isPlanQuizCompleted`: boolean

#### Firestore Security Rules Pattern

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

---

### Phased Execution Steps

- **Phase 1**: Configure Google Auth provider in `src/firebase.ts`, integrate simple header login/logout controls, and add the unauthorized-domain detection dialog.
- **Phase 2**: Implement the `users/{uid}/*` subcollection readers and writers in the data service layer.
- **Phase 3**: Add the interactive local-to-cloud migration prompt dialog triggered on first sign-in.
- **Phase 4**: Wire reactive sync, ensuring Firestore is the authoritative source for signed-in sessions while preserving separate guest storage on sign-out.
- **Phase 5**: Deploy the requested per-user Firestore security rules file.
- **Phase 6**: Audit all user-facing strings against the requested warm, simple phrasing list.
- **Phase 7**: Compile, lint, test, and prepare the detailed confirmation report covering all 8 requested deliverables.
