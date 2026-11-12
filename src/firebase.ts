import { initializeApp, getApp, getApps } from "firebase/app";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  User 
} from "firebase/auth";
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  getDocFromServer,
  getDocs, 
  collection, 
  deleteDoc
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

// Validate configuration
const isRealConfig = !!(
  firebaseConfig && 
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== "placeholder-api-key" &&
  !firebaseConfig.apiKey.includes("placeholder") &&
  !firebaseConfig.apiKey.includes("remixed")
);

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// CRITICAL: Strictly connect to the named database specified in config (no fallback to default)
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

export { isRealConfig };

// ==========================================
// MODELS & INTERFACES
// ==========================================

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  streakCount: number;
  lastPrayerDate: string | null;
  level: "PrayerLife Foundation" | "Steady Prayer" | "Faith Builder" | "Prayer Warrior";
  unlockedBadges: string[];
  prayerPreferences: {
    reminderTime: string;
    focusAreas: string[];
    isPlanQuizCompleted: boolean;
    planType: string;
    completedSteps?: number[];
  };
}

export interface PrayerEntry {
  id: string;
  userId: string;
  title: string;
  content: string;
  isAnswered: boolean;
  answeredAt: string | null;
  createdAt: string;
  specificityPrompt?: string;
  aiSuggestions?: string;
  isShared: boolean;
}

// Default profile generator
export const DEFAULT_PROFILE = (uid = "guest-user", email = "", name = "Devoted Seeker"): UserProfile => ({
  uid,
  email,
  displayName: name,
  streakCount: 0,
  lastPrayerDate: null,
  level: "PrayerLife Foundation",
  unlockedBadges: [],
  prayerPreferences: {
    reminderTime: "08:00",
    focusAreas: ["healing"],
    isPlanQuizCompleted: true,
    planType: "Healing & Grace Plan",
    completedSteps: [0]
  }
});

// Storage keys
export const GUEST_USER_KEY = "prayerlife_guest_profile";
export const GUEST_PRAYERS_KEY = "prayerlife_guest_prayers";
export const LEGACY_USER_KEY = "prayerlife_user";
export const LEGACY_PRAYERS_KEY = "prayerlife_prayers";

export const CLOUD_CACHE_PRAYERS_PREFIX = "prayerlife_cloud_cache_prayers_";
export const PENDING_PRAYERS_PREFIX = "prayerlife_pending_prayers_";
export const LEGACY_BACKUP_PRAYERS_PREFIX = "prayerlife_cloud_backup_prayers_";
export const MIGRATED_BACKUP_PRAYERS_PREFIX = "prayerlife_migrated_backup_";

// ==========================================
// DATA SERVICE: STRICT PRIVATE SUBCOLLECTIONS
// ==========================================

export const dataService = {
  // Listen to Auth State Changes
  onAuthChange(callback: (user: User | null) => void) {
    return onAuthStateChanged(auth, callback);
  },

  getCurrentUser(): User | null {
    return auth?.currentUser || null;
  },

  // Google Authentication
  async signInWithGoogle(): Promise<{ user: User }> {
    try {
      const result = await signInWithPopup(auth, provider);
      return { user: result.user };
    } catch (err: any) {
      console.warn("[Auth] Google Sign-in:", err);
      throw err;
    }
  },

  async signOutUser(): Promise<void> {
    try {
      if (auth) {
        await signOut(auth);
      }
    } catch (err) {
      console.error("[Auth] Sign out error:", err);
    }
  },

  // Helper to remove any undefined properties before writing to Firestore
  cleanPayload<T extends Record<string, any>>(obj: T): Record<string, any> {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = value;
      }
    }
    return cleaned;
  },

  // Separate Unsynced Pending Prayers Storage (Never overwritten by cloud fetches)
  getPendingPrayers(uid: string): PrayerEntry[] {
    const pendingKey = `${PENDING_PRAYERS_PREFIX}${uid}`;
    const legacyKey = `${LEGACY_BACKUP_PRAYERS_PREFIX}${uid}`;
    const results: PrayerEntry[] = [];
    const seenIds = new Set<string>();

    const rawPending = localStorage.getItem(pendingKey);
    if (rawPending) {
      try {
        const list = JSON.parse(rawPending);
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && item.id && !seenIds.has(item.id)) {
              seenIds.add(item.id);
              results.push(item);
            }
          }
        }
      } catch {}
    }

    // Also check legacy backup key so no previously saved local prayers are missed
    const rawLegacy = localStorage.getItem(legacyKey);
    if (rawLegacy) {
      try {
        const list = JSON.parse(rawLegacy);
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && item.id && !seenIds.has(item.id)) {
              seenIds.add(item.id);
              results.push(item);
            }
          }
        }
      } catch {}
    }

    return results;
  },

  savePendingPrayer(uid: string, prayer: PrayerEntry): void {
    const pendingKey = `${PENDING_PRAYERS_PREFIX}${uid}`;
    const current = this.getPendingPrayers(uid);
    const idx = current.findIndex(p => p.id === prayer.id);
    if (idx >= 0) {
      current[idx] = prayer;
    } else {
      current.unshift(prayer);
    }
    localStorage.setItem(pendingKey, JSON.stringify(current));
  },

  removePendingPrayer(uid: string, prayerId: string): void {
    const pendingKey = `${PENDING_PRAYERS_PREFIX}${uid}`;
    const legacyKey = `${LEGACY_BACKUP_PRAYERS_PREFIX}${uid}`;

    const rawPending = localStorage.getItem(pendingKey);
    if (rawPending) {
      try {
        const list = JSON.parse(rawPending) as PrayerEntry[];
        localStorage.setItem(pendingKey, JSON.stringify(list.filter(p => p.id !== prayerId)));
      } catch {}
    }

    const rawLegacy = localStorage.getItem(legacyKey);
    if (rawLegacy) {
      try {
        const list = JSON.parse(rawLegacy) as PrayerEntry[];
        localStorage.setItem(legacyKey, JSON.stringify(list.filter(p => p.id !== prayerId)));
      } catch {}
    }
  },

  // Separate Cloud Cache (Only stores data confirmed to have come from Firestore)
  getCloudCachePrayers(uid: string): PrayerEntry[] {
    const cacheKey = `${CLOUD_CACHE_PRAYERS_PREFIX}${uid}`;
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      try {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      } catch {}
    }
    return [];
  },

  saveCloudCachePrayers(uid: string, prayers: PrayerEntry[]): void {
    const cacheKey = `${CLOUD_CACHE_PRAYERS_PREFIX}${uid}`;
    localStorage.setItem(cacheKey, JSON.stringify(prayers));
  },

  // Combine and deduplicate cloud prayers and pending local entries without data loss
  combineAndDeduplicatePrayers(cloudPrayers: PrayerEntry[], pendingPrayers: PrayerEntry[]): PrayerEntry[] {
    const combined: PrayerEntry[] = [];
    const cloudMap = new Map<string, PrayerEntry>();

    for (const cp of cloudPrayers) {
      if (cp && cp.id) {
        cloudMap.set(cp.id, cp);
        combined.push(cp);
      }
    }

    for (const pp of pendingPrayers) {
      if (!pp || !pp.id) continue;
      const existing = cloudMap.get(pp.id);
      if (!existing) {
        // Pending prayer is not yet in cloud: safely preserve it!
        combined.push(pp);
      } else {
        // Same ID: check for content conflict
        const cloudContent = (existing.content || "").trim();
        const pendingContent = (pp.content || "").trim();
        const cloudTitle = (existing.title || "").trim();
        const pendingTitle = (pp.title || "").trim();

        if (cloudContent === pendingContent && cloudTitle === pendingTitle) {
          // Exactly matching: cloud copy is authoritative and identical
          continue;
        } else {
          // Conflicting content or title: PRESERVE BOTH VERSIONS (never silently overwrite!)
          const preservedLocalVersion: PrayerEntry = {
            ...pp,
            id: `${pp.id}_local_conflict`,
            title: `${pp.title || "Prayer"} (Local Version)`
          };
          combined.push(preservedLocalVersion);
        }
      }
    }

    // Sort newest first
    return combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // 1. prayers: users/{uid}/prayers/{prayerId}
  async getCloudPrayers(uid: string): Promise<PrayerEntry[]> {
    let cloudPrayers: PrayerEntry[] = [];
    let fetchSucceeded = false;

    try {
      const prayersCol = collection(db, "users", uid, "prayers");
      const snap = await getDocs(prayersCol);
      snap.forEach((docSnap) => {
        cloudPrayers.push({ id: docSnap.id, ...docSnap.data() } as PrayerEntry);
      });
      fetchSucceeded = true;
      // Strictly update the cloud cache only (NEVER touch unsynced local pending storage)
      this.saveCloudCachePrayers(uid, cloudPrayers);

      // If cloud returned prayers, safely remove any pending prayers that are now confirmed identical in cloud
      if (cloudPrayers.length > 0) {
        const pending = this.getPendingPrayers(uid);
        for (const p of pending) {
          const match = cloudPrayers.find(c => c.id === p.id);
          if (
            match && 
            (match.content || "").trim() === (p.content || "").trim() && 
            (match.title || "").trim() === (p.title || "").trim()
          ) {
            this.removePendingPrayer(uid, p.id);
          }
        }
      }
    } catch (err) {
      console.warn("[Firestore] Could not load cloud prayers, reading from cloud cache:", err);
      cloudPrayers = this.getCloudCachePrayers(uid);
    }

    if (!fetchSucceeded && cloudPrayers.length === 0) {
      cloudPrayers = this.getCloudCachePrayers(uid);
    }

    // Always retrieve unsynced local pending prayers and combine them safely with cloud prayers
    const pendingPrayers = this.getPendingPrayers(uid);
    return this.combineAndDeduplicatePrayers(cloudPrayers, pendingPrayers);
  },

  async saveCloudPrayer(uid: string, prayer: PrayerEntry): Promise<{ success: boolean; offline?: boolean; error?: string }> {
    try {
      // Guard: Ensure user authentication is initialized and matches target owner UID
      const currentUser = auth.currentUser;
      if (!currentUser || currentUser.uid !== uid) {
        const authErr = "User authentication is not initialized or user ID does not match intended prayer owner.";
        console.warn("[Firestore] saveCloudPrayer guard:", authErr);
        // Preserve locally in pending storage without overwriting other entries
        this.savePendingPrayer(uid, prayer);
        return { success: false, offline: true, error: authErr };
      }

      const sanitized = this.cleanPayload(prayer);
      const prayerDoc = doc(db, "users", uid, "prayers", prayer.id);
      
      // Perform write to Firestore
      await setDoc(prayerDoc, sanitized, { merge: true });

      // Rigorously inspect actual Firestore write outcome from the server
      const serverSnap = await getDocFromServer(prayerDoc);
      if (!serverSnap.exists() || serverSnap.metadata.fromCache) {
        throw new Error("Firestore server write was not confirmed.");
      }

      // Server-confirmed success: safe to remove from pending queue
      this.removePendingPrayer(uid, prayer.id);

      // Update cloud cache with verified record
      const cached = this.getCloudCachePrayers(uid);
      const updatedCache = [prayer, ...cached.filter(p => p.id !== prayer.id)];
      this.saveCloudCachePrayers(uid, updatedCache);

      return { success: true };
    } catch (err: any) {
      console.warn("[Firestore] Cloud save prayer note:", err);
      // Safely preserve in local pending storage so prayer is NEVER lost
      this.savePendingPrayer(uid, prayer);
      return { success: false, offline: true, error: err?.message || String(err) };
    }
  },

  async deleteCloudPrayer(uid: string, prayerId: string): Promise<{ success: boolean }> {
    try {
      const prayerDoc = doc(db, "users", uid, "prayers", prayerId);
      await deleteDoc(prayerDoc);
    } catch (err) {
      console.warn("[Firestore] Cloud delete prayer note:", err);
    }

    this.removePendingPrayer(uid, prayerId);
    const cached = this.getCloudCachePrayers(uid);
    this.saveCloudCachePrayers(uid, cached.filter(p => p.id !== prayerId));
    return { success: true };
  },

  // Backward compatibility aliases
  updateLocalCloudPrayerBackup(uid: string, prayer: PrayerEntry) {
    this.savePendingPrayer(uid, prayer);
  },

  getLocalCloudPrayerBackup(uid: string): PrayerEntry[] {
    return this.getPendingPrayers(uid);
  },

  // 2. progress: users/{uid}/progress/main
  async getCloudProgress(uid: string): Promise<{ streakCount: number; lastPrayerDate: string | null; level: UserProfile["level"] } | null> {
    try {
      const docRef = doc(db, "users", uid, "progress", "main");
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return snap.data() as any;
      }
    } catch (err) {
      console.warn("[Firestore] Progress read note:", err);
    }
    return null;
  },

  async saveCloudProgress(uid: string, streakCount: number, lastPrayerDate: string | null, level: UserProfile["level"]): Promise<void> {
    try {
      const docRef = doc(db, "users", uid, "progress", "main");
      await setDoc(docRef, this.cleanPayload({ streakCount, lastPrayerDate, level }), { merge: true });
    } catch (err) {
      console.warn("[Firestore] Progress save note:", err);
    }
  },

  // 3. milestones: users/{uid}/milestones/{milestoneId}
  async getCloudMilestones(uid: string): Promise<string[]> {
    try {
      const colRef = collection(db, "users", uid, "milestones");
      const snap = await getDocs(colRef);
      const badges: string[] = [];
      snap.forEach((d) => badges.push(d.id));
      return badges;
    } catch (err) {
      console.warn("[Firestore] Milestones read note:", err);
    }
    return [];
  },

  async saveCloudMilestone(uid: string, milestoneId: string): Promise<void> {
    try {
      const docRef = doc(db, "users", uid, "milestones", milestoneId);
      await setDoc(docRef, this.cleanPayload({ id: milestoneId, unlockedAt: new Date().toISOString() }), { merge: true });
    } catch (err) {
      console.warn("[Firestore] Milestone save note:", err);
    }
  },

  // 4. settings: users/{uid}/settings/main
  async getCloudSettings(uid: string): Promise<Partial<UserProfile["prayerPreferences"] & { displayName: string; email: string }> | null> {
    try {
      const docRef = doc(db, "users", uid, "settings", "main");
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return snap.data() as any;
      }
    } catch (err) {
      console.warn("[Firestore] Settings read note:", err);
    }
    return null;
  },

  async saveCloudSettings(uid: string, settings: any): Promise<void> {
    try {
      const docRef = doc(db, "users", uid, "settings", "main");
      await setDoc(docRef, this.cleanPayload(settings), { merge: true });
    } catch (err) {
      console.warn("[Firestore] Settings save note:", err);
    }
  },

  // 5. assessments: users/{uid}/assessments/{assessmentId}
  async saveCloudAssessment(uid: string, assessmentId: string, assessmentData: any): Promise<void> {
    try {
      const docRef = doc(db, "users", uid, "assessments", assessmentId);
      await setDoc(docRef, this.cleanPayload({ ...assessmentData, savedAt: new Date().toISOString() }), { merge: true });
    } catch (err) {
      console.warn("[Firestore] Assessment save note:", err);
    }
  },

  // Combined Cloud Profile
  async loadFullCloudProfile(user: User): Promise<UserProfile> {
    const defaultProf = DEFAULT_PROFILE(user.uid, user.email || "", user.displayName || "Devoted Seeker");
    defaultProf.photoURL = user.photoURL || "";

    const [progress, milestones, settings] = await Promise.all([
      this.getCloudProgress(user.uid),
      this.getCloudMilestones(user.uid),
      this.getCloudSettings(user.uid)
    ]);

    const fullProfile: UserProfile = {
      uid: user.uid,
      email: user.email || "",
      displayName: settings?.displayName || user.displayName || defaultProf.displayName,
      photoURL: user.photoURL || "",
      streakCount: progress?.streakCount !== undefined ? progress.streakCount : defaultProf.streakCount,
      lastPrayerDate: progress?.lastPrayerDate !== undefined ? progress.lastPrayerDate : defaultProf.lastPrayerDate,
      level: progress?.level || defaultProf.level,
      unlockedBadges: milestones.length > 0 ? milestones : defaultProf.unlockedBadges,
      prayerPreferences: {
        reminderTime: settings?.reminderTime || defaultProf.prayerPreferences.reminderTime,
        focusAreas: settings?.focusAreas || defaultProf.prayerPreferences.focusAreas,
        isPlanQuizCompleted: settings?.isPlanQuizCompleted !== undefined ? settings.isPlanQuizCompleted : true,
        planType: settings?.planType || defaultProf.prayerPreferences.planType,
        completedSteps: settings?.completedSteps || defaultProf.prayerPreferences.completedSteps
      }
    };

    localStorage.setItem(`prayerlife_cloud_backup_profile_${user.uid}`, JSON.stringify(fullProfile));
    return fullProfile;
  },

  async saveFullCloudProfile(profile: UserProfile): Promise<void> {
    await this.saveCloudProgress(
      profile.uid,
      profile.streakCount,
      profile.lastPrayerDate,
      profile.level
    );

    await this.saveCloudSettings(profile.uid, {
      displayName: profile.displayName,
      email: profile.email,
      reminderTime: profile.prayerPreferences.reminderTime,
      focusAreas: profile.prayerPreferences.focusAreas,
      planType: profile.prayerPreferences.planType,
      completedSteps: profile.prayerPreferences.completedSteps || [],
      isPlanQuizCompleted: profile.prayerPreferences.isPlanQuizCompleted
    });

    if (profile.unlockedBadges && profile.unlockedBadges.length > 0) {
      for (const badge of profile.unlockedBadges) {
        await this.saveCloudMilestone(profile.uid, badge);
      }
    }

    localStorage.setItem(`prayerlife_cloud_backup_profile_${profile.uid}`, JSON.stringify(profile));
  },

  // --- GUEST STORAGE (LOCAL-ONLY) ---
  getGuestPrayers(): PrayerEntry[] {
    const raw = localStorage.getItem(GUEST_PRAYERS_KEY) || localStorage.getItem(LEGACY_PRAYERS_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    return [];
  },

  saveGuestPrayers(prayers: PrayerEntry[]): void {
    localStorage.setItem(GUEST_PRAYERS_KEY, JSON.stringify(prayers));
    localStorage.setItem(LEGACY_PRAYERS_KEY, JSON.stringify(prayers));
  },

  getGuestProfile(): UserProfile {
    const raw = localStorage.getItem(GUEST_USER_KEY) || localStorage.getItem(LEGACY_USER_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            ...DEFAULT_PROFILE("guest-user", "", "Devoted Seeker"),
            ...parsed,
            uid: "guest-user"
          };
        }
      } catch {}
    }
    const fresh = DEFAULT_PROFILE("guest-user", "", "Devoted Seeker");
    this.saveGuestProfile(fresh);
    return fresh;
  },

  saveGuestProfile(profile: UserProfile): void {
    const guestData = { ...profile, uid: "guest-user" };
    localStorage.setItem(GUEST_USER_KEY, JSON.stringify(guestData));
    localStorage.setItem(LEGACY_USER_KEY, JSON.stringify(guestData));
  },

  // --- STEP 4: SAFE LOCAL-TO-CLOUD MIGRATION (NON-DESTRUCTIVE) ---
  async hasUnsyncedLocalData(uid: string): Promise<boolean> {
    const guestPrayers = this.getGuestPrayers();
    const pendingPrayers = this.getPendingPrayers(uid);
    const candidatePrayers: PrayerEntry[] = [];
    const seenIds = new Set<string>();

    for (const p of [...guestPrayers, ...pendingPrayers]) {
      if (p && p.id && !seenIds.has(p.id)) {
        seenIds.add(p.id);
        candidatePrayers.push(p);
      }
    }

    if (candidatePrayers.length > 0) {
      try {
        const cloudPrayers = await this.getCloudPrayers(uid);
        const cloudMap = new Map<string, PrayerEntry>();
        for (const cp of cloudPrayers) {
          cloudMap.set(cp.id, cp);
        }

        const hasUnsyncedPrayers = candidatePrayers.some(p => {
          const match = cloudMap.get(p.id);
          if (!match) return true;
          return (
            (match.content || "").trim() !== (p.content || "").trim() || 
            (match.title || "").trim() !== (p.title || "").trim()
          );
        });

        if (hasUnsyncedPrayers) return true;
      } catch {
        return false;
      }
    }

    const profile = this.getGuestProfile();
    if (profile.streakCount > 0 || (profile.unlockedBadges && profile.unlockedBadges.length > 0)) {
      return true;
    }

    return false;
  },

  hasLocalDataToMigrate(): boolean {
    const prayers = this.getGuestPrayers();
    if (prayers.length > 0) return true;
    const profile = this.getGuestProfile();
    if (profile.streakCount > 0 || (profile.unlockedBadges && profile.unlockedBadges.length > 0)) {
      return true;
    }
    return false;
  },

  async migrateLocalDataToCloud(uid: string): Promise<{ success: boolean; migratedCount: number; error?: string }> {
    const guestPrayers = this.getGuestPrayers();
    const pendingPrayers = this.getPendingPrayers(uid);

    // Combine unique candidate local prayers
    const seenIds = new Set<string>();
    const candidatePrayers: PrayerEntry[] = [];
    for (const p of [...guestPrayers, ...pendingPrayers]) {
      if (p && p.id && !seenIds.has(p.id)) {
        seenIds.add(p.id);
        candidatePrayers.push(p);
      }
    }

    const localProfile = this.getGuestProfile();

    try {
      // 1. Fetch existing cloud prayers to compare and prevent duplicate overwriting
      const existingCloudPrayers = await this.getCloudPrayers(uid);
      const cloudMap = new Map<string, PrayerEntry>();
      for (const cp of existingCloudPrayers) {
        cloudMap.set(cp.id, cp);
      }

      // Filter prayers that are not yet identical in cloud
      const prayersToMigrate = candidatePrayers.filter(p => {
        const match = cloudMap.get(p.id);
        if (!match) return true;
        return (
          (match.content || "").trim() !== (p.content || "").trim() || 
          (match.title || "").trim() !== (p.title || "").trim()
        );
      });

      const hasProfileToMigrate = localProfile.streakCount > 0 || (localProfile.unlockedBadges && localProfile.unlockedBadges.length > 0);

      // Requirement 3: Do not report successful migration if nothing was transferred
      if (candidatePrayers.length === 0 && !hasProfileToMigrate) {
        return { success: false, migratedCount: 0, error: "No local prayer entries were found to transfer." };
      }

      if (prayersToMigrate.length === 0 && !hasProfileToMigrate) {
        return { success: false, migratedCount: 0, error: "All local prayer entries already exist in your private cloud journal." };
      }

      let migratedCount = 0;
      const uploadedPrayers: PrayerEntry[] = [];

      // 2. Safely upload local prayers that don't already exist identically in cloud
      for (const prayer of prayersToMigrate) {
        const privatePrayer: PrayerEntry = {
          ...prayer,
          userId: uid
        };
        const res = await this.saveCloudPrayer(uid, privatePrayer);
        if (res.success) {
          migratedCount++;
          uploadedPrayers.push(privatePrayer);
        } else {
          throw new Error(`Cloud write failed for prayer "${prayer.title}": ${res.error || "Network error"}`);
        }
      }

      // 3. Strict Verification: verify every uploaded prayer exists in Firestore with correct ID and content
      for (const item of uploadedPrayers) {
        const docRef = doc(db, "users", uid, "prayers", item.id);
        const snap = await getDoc(docRef);
        if (!snap.exists()) {
          throw new Error(`Verification failed: prayer "${item.title}" was not found in Firestore.`);
        }
        const cloudDocData = snap.data() as PrayerEntry;
        if ((cloudDocData.content || "").trim() !== (item.content || "").trim()) {
          throw new Error(`Verification failed: content mismatch for prayer "${item.title}".`);
        }
      }

      // 4. Save progress merging the highest streak
      const existingProgress = await this.getCloudProgress(uid);
      const finalStreak = Math.max(localProfile.streakCount || 0, existingProgress?.streakCount || 0);
      const finalLevel = existingProgress?.level || localProfile.level;
      const finalDate = localProfile.lastPrayerDate || existingProgress?.lastPrayerDate || null;

      await this.saveCloudProgress(uid, finalStreak, finalDate, finalLevel);

      // 5. Merge milestone badges
      const existingBadges = await this.getCloudMilestones(uid);
      const mergedBadges = Array.from(new Set([...existingBadges, ...(localProfile.unlockedBadges || [])]));
      for (const badge of mergedBadges) {
        await this.saveCloudMilestone(uid, badge);
      }

      // 6. Save settings and assessment
      await this.saveCloudSettings(uid, {
        displayName: localProfile.displayName,
        email: localProfile.email,
        reminderTime: localProfile.prayerPreferences.reminderTime,
        focusAreas: localProfile.prayerPreferences.focusAreas,
        planType: localProfile.prayerPreferences.planType,
        completedSteps: localProfile.prayerPreferences.completedSteps || [],
        isPlanQuizCompleted: localProfile.prayerPreferences.isPlanQuizCompleted
      });

      await this.saveCloudAssessment(uid, "main", {
        planType: localProfile.prayerPreferences.planType,
        focusAreas: localProfile.prayerPreferences.focusAreas,
        completedSteps: localProfile.prayerPreferences.completedSteps || []
      });

      // Requirement 4: RETAIN A SAFE LOCAL BACKUP
      // Even after migration succeeds, retain a separate local backup until the user has successfully retrieved their journal from another browser or device.
      // Do not delete local prayer data automatically during this correction.
      // Store a dedicated safety snapshot under MIGRATED_BACKUP_PRAYERS_PREFIX and preserve guest storage intact!
      localStorage.setItem(`${MIGRATED_BACKUP_PRAYERS_PREFIX}${uid}`, JSON.stringify(candidatePrayers));

      return { success: true, migratedCount: migratedCount > 0 ? migratedCount : (hasProfileToMigrate ? 1 : 0) };
    } catch (err: any) {
      console.error("[Migration] Migration error:", err);
      // Preserve local data intact
      return { success: false, migratedCount: 0, error: err?.message || String(err) };
    }
  }
};
