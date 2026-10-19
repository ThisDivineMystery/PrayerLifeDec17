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
  getDocs, 
  collection, 
  deleteDoc,
  onSnapshot
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

// Validate real configuration
const isRealConfig = !!(
  firebaseConfig && 
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== "placeholder-api-key" &&
  !firebaseConfig.apiKey.includes("placeholder") &&
  !firebaseConfig.apiKey.includes("remixed")
);

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || "(default)");
export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

export { isRealConfig };

// ==========================================
// MODELS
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

// Storage keys for guest usage
export const GUEST_USER_KEY = "prayerlife_guest_profile";
export const GUEST_PRAYERS_KEY = "prayerlife_guest_prayers";

// Legacy keys for migration support
export const LEGACY_USER_KEY = "prayerlife_user";
export const LEGACY_PRAYERS_KEY = "prayerlife_prayers";

// ==========================================
// PRIVATE CLOUD & LOCAL DATA SERVICE
// ==========================================

export const dataService = {
  // Listen to Auth State Changes
  onAuthChange(callback: (user: User | null) => void) {
    return onAuthStateChanged(auth, callback);
  },

  getCurrentUser(): User | null {
    return auth?.currentUser || null;
  },

  // --- PHASE 1: GOOGLE SIGN-IN & OUT ---
  async signInWithGoogle(): Promise<{ user: User }> {
    try {
      const result = await signInWithPopup(auth, provider);
      return { user: result.user };
    } catch (err: any) {
      console.warn("[Auth] Google Sign-in result:", err);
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

  // --- PHASE 2: PRIVATE FIRESTORE SUBCOLLECTION ACCESS (users/{uid}/*) ---

  // 1. prayers: users/{uid}/prayers/{prayerId}
  async getCloudPrayers(uid: string): Promise<PrayerEntry[]> {
    try {
      const prayersCol = collection(db, "users", uid, "prayers");
      const snap = await getDocs(prayersCol);
      const list: PrayerEntry[] = [];
      snap.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() } as PrayerEntry);
      });
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (err) {
      console.warn("[Firestore] Read prayers error, falling back to local cache:", err);
      const backup = localStorage.getItem(`prayerlife_cloud_backup_prayers_${uid}`);
      return backup ? JSON.parse(backup) : [];
    }
  },

  async saveCloudPrayer(uid: string, prayer: PrayerEntry): Promise<void> {
    try {
      const prayerDoc = doc(db, "users", uid, "prayers", prayer.id);
      await setDoc(prayerDoc, prayer, { merge: true });
    } catch (err) {
      console.warn("[Firestore] Save prayer error:", err);
    }
    // Update local backup
    this.updateLocalCloudPrayerBackup(uid, prayer);
  },

  async deleteCloudPrayer(uid: string, prayerId: string): Promise<void> {
    try {
      const prayerDoc = doc(db, "users", uid, "prayers", prayerId);
      await deleteDoc(prayerDoc);
    } catch (err) {
      console.warn("[Firestore] Delete prayer error:", err);
    }
    // Update local backup
    const backupKey = `prayerlife_cloud_backup_prayers_${uid}`;
    const raw = localStorage.getItem(backupKey);
    if (raw) {
      const list = JSON.parse(raw) as PrayerEntry[];
      localStorage.setItem(backupKey, JSON.stringify(list.filter(p => p.id !== prayerId)));
    }
  },

  updateLocalCloudPrayerBackup(uid: string, prayer: PrayerEntry) {
    const backupKey = `prayerlife_cloud_backup_prayers_${uid}`;
    const raw = localStorage.getItem(backupKey);
    let list: PrayerEntry[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex(p => p.id === prayer.id);
    if (idx >= 0) {
      list[idx] = prayer;
    } else {
      list.unshift(prayer);
    }
    localStorage.setItem(backupKey, JSON.stringify(list));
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
      console.warn("[Firestore] Read progress error:", err);
    }
    return null;
  },

  async saveCloudProgress(uid: string, streakCount: number, lastPrayerDate: string | null, level: UserProfile["level"]): Promise<void> {
    try {
      const docRef = doc(db, "users", uid, "progress", "main");
      await setDoc(docRef, { streakCount, lastPrayerDate, level }, { merge: true });
    } catch (err) {
      console.warn("[Firestore] Save progress error:", err);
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
      console.warn("[Firestore] Read milestones error:", err);
    }
    return [];
  },

  async saveCloudMilestone(uid: string, milestoneId: string): Promise<void> {
    try {
      const docRef = doc(db, "users", uid, "milestones", milestoneId);
      await setDoc(docRef, { id: milestoneId, unlockedAt: new Date().toISOString() }, { merge: true });
    } catch (err) {
      console.warn("[Firestore] Save milestone error:", err);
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
      console.warn("[Firestore] Read settings error:", err);
    }
    return null;
  },

  async saveCloudSettings(uid: string, settings: any): Promise<void> {
    try {
      const docRef = doc(db, "users", uid, "settings", "main");
      await setDoc(docRef, settings, { merge: true });
    } catch (err) {
      console.warn("[Firestore] Save settings error:", err);
    }
  },

  // Combined Cloud Profile (loads progress, milestones, and settings into one UserProfile)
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

    // Save as local backup
    localStorage.setItem(`prayerlife_cloud_backup_profile_${user.uid}`, JSON.stringify(fullProfile));
    return fullProfile;
  },

  async saveFullCloudProfile(profile: UserProfile): Promise<void> {
    // 1. Save progress to users/{uid}/progress/main
    await this.saveCloudProgress(
      profile.uid,
      profile.streakCount,
      profile.lastPrayerDate,
      profile.level
    );

    // 2. Save settings to users/{uid}/settings/main
    await this.saveCloudSettings(profile.uid, {
      displayName: profile.displayName,
      email: profile.email,
      reminderTime: profile.prayerPreferences.reminderTime,
      focusAreas: profile.prayerPreferences.focusAreas,
      planType: profile.prayerPreferences.planType,
      completedSteps: profile.prayerPreferences.completedSteps || [],
      isPlanQuizCompleted: profile.prayerPreferences.isPlanQuizCompleted
    });

    // 3. Save any unlocked milestones
    if (profile.unlockedBadges && profile.unlockedBadges.length > 0) {
      for (const badge of profile.unlockedBadges) {
        await this.saveCloudMilestone(profile.uid, badge);
      }
    }

    // Keep local backup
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

  // --- PHASE 3: CHECK & PERFORM LOCAL-TO-CLOUD MIGRATION ---
  hasLocalDataToMigrate(): boolean {
    const prayers = this.getGuestPrayers();
    if (prayers.length > 0) return true;
    const profile = this.getGuestProfile();
    if (profile.streakCount > 0 || (profile.unlockedBadges && profile.unlockedBadges.length > 0)) {
      return true;
    }
    return false;
  },

  async migrateLocalDataToCloud(uid: string): Promise<void> {
    const localPrayers = this.getGuestPrayers();
    const localProfile = this.getGuestProfile();

    // 1. Upload local prayers to users/{uid}/prayers/{prayerId}
    for (const prayer of localPrayers) {
      const privatePrayer: PrayerEntry = {
        ...prayer,
        userId: uid
      };
      await this.saveCloudPrayer(uid, privatePrayer);
    }

    // 2. Upload local progress to users/{uid}/progress/main
    await this.saveCloudProgress(
      uid,
      localProfile.streakCount,
      localProfile.lastPrayerDate,
      localProfile.level
    );

    // 3. Upload local milestones to users/{uid}/milestones/{milestoneId}
    if (localProfile.unlockedBadges && localProfile.unlockedBadges.length > 0) {
      for (const badge of localProfile.unlockedBadges) {
        await this.saveCloudMilestone(uid, badge);
      }
    }

    // 4. Upload local settings to users/{uid}/settings/main
    await this.saveCloudSettings(uid, {
      displayName: localProfile.displayName,
      email: localProfile.email,
      reminderTime: localProfile.prayerPreferences.reminderTime,
      focusAreas: localProfile.prayerPreferences.focusAreas,
      planType: localProfile.prayerPreferences.planType,
      completedSteps: localProfile.prayerPreferences.completedSteps || [],
      isPlanQuizCompleted: localProfile.prayerPreferences.isPlanQuizCompleted
    });
  }
};
