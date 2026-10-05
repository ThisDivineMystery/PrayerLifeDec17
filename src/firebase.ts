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
  query, 
  where, 
  deleteDoc, 
  onSnapshot,
  getDocFromServer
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

// Test connection on startup as mandated by Firestore specs
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("[Firebase] Offline client notice:", error.message);
    }
  }
}
testConnection();

export { isRealConfig };

// ==========================================
// MODELS & ERROR TYPES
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

export interface CommunityPost {
  id: string;
  userId: string;
  authorName: string;
  authorAvatarColor: string;
  content: string;
  createdAt: string;
  prayersCount: number;
  prayedUsers: string[];
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo: auth?.currentUser?.providerData?.map((p: any) => ({
        providerId: p.providerId,
        email: p.email,
      })) || []
    },
    operationType,
    path
  };
  console.warn('[Firebase Diagnostic]', JSON.stringify(errInfo, null, 2));
  return errInfo;
}

// Default profile generator - features enabled by default so the app is NEVER blank!
export const DEFAULT_PROFILE = (uid: string, email: string, name: string, photoURL?: string): UserProfile => ({
  uid: uid || "devoted-daughter",
  email: email || "daughter@faith.com",
  displayName: name && name !== "Believer" && name !== "Guest Seeker" ? name : "Daughter of Grace",
  photoURL: photoURL || "",
  streakCount: 1,
  lastPrayerDate: new Date().toISOString().split("T")[0],
  level: "PrayerLife Foundation",
  unlockedBadges: ["first_prayer"],
  prayerPreferences: {
    reminderTime: "08:00",
    focusAreas: ["healing", "peace"],
    isPlanQuizCompleted: true, // true by default so all features render immediately
    planType: "Healing & Grace Plan",
    completedSteps: [0]
  }
});

// Seed prayers so newly opened app features are never empty or blank
const INITIAL_SEED_PRAYERS = (userId: string): PrayerEntry[] => [
  {
    id: "seed-prayer-1",
    userId,
    title: "Strength and Peace for Today",
    content: "Father, I bring my heart before You today. Quiet any worries and fill my day with Your peace, joy, and guidance. Show me Your love in every moment.",
    isAnswered: false,
    answeredAt: null,
    createdAt: new Date().toISOString(),
    isShared: false
  },
  {
    id: "seed-prayer-2",
    userId,
    title: "Thank You for Answered Prayers",
    content: "Praising God today for His unfailing faithfulness and constant presence with my family. Thank You for hearing every prayer.",
    isAnswered: true,
    answeredAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    isShared: false
  }
];

// Storage keys
export const LOCAL_USER_KEY = "prayerlife_user";
export const LOCAL_PRAYERS_KEY = "prayerlife_prayers";
export const LOCAL_COMMUNITY_KEY = "prayerlife_community";

export const isRealFirebaseSessionForUser = (uid?: string): boolean => {
  if (!isRealConfig || !db || !auth) return false;
  if (!uid || uid === "local-warrior-id" || uid.startsWith("guest_")) return false;
  return !!auth.currentUser && auth.currentUser.uid === uid;
};

// ==========================================
// UNIFIED DATA SERVICE (FIRESTORE + SERVER + LOCAL)
// ==========================================

export const dataService = {
  // Listen to Auth State Changes
  onAuthChange(callback: (user: User | null) => void) {
    return onAuthStateChanged(auth, callback);
  },

  getCurrentUser(): User | null {
    return auth?.currentUser || null;
  },

  // --- AUTHENTICATION METHODS ---
  async loginWithGoogle(): Promise<{ user: User; profile: UserProfile }> {
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      // Migrate any guest prayers and preferences created before login
      const profile = await this.migrateGuestDataToUser(
        user.uid,
        user.email || "",
        user.displayName || "Prayer Warrior",
        user.photoURL || undefined
      );

      return { user, profile };
    } catch (err: any) {
      console.error("[Auth] Google Sign-In error:", err);
      throw err;
    }
  },

  async mockLogin(): Promise<{ user: any; profile: UserProfile }> {
    const cachedUserRaw = localStorage.getItem(LOCAL_USER_KEY);
    let guestUid = "local-warrior-id";
    let guestName = "Daughter of Grace";
    let guestEmail = "daughter@faith.com";

    if (cachedUserRaw) {
      try {
        const parsed = JSON.parse(cachedUserRaw);
        if (parsed.uid) guestUid = parsed.uid;
        if (parsed.displayName) guestName = parsed.displayName;
        if (parsed.email) guestEmail = parsed.email;
      } catch {}
    }

    const mockUser = {
      uid: guestUid,
      email: guestEmail,
      displayName: guestName,
      isAnonymous: true
    };
    
    const profile = await this.getOrCreateProfile(mockUser.uid, mockUser.email, mockUser.displayName);
    return { user: mockUser, profile };
  },

  async logout(): Promise<void> {
    try {
      if (auth) {
        await signOut(auth);
      }
    } catch (err) {
      console.error("[Auth] Logout error:", err);
    }
  },

  // --- PROFILE METHODS (GUARANTEED RETURN) ---
  async getOrCreateProfile(uid: string, email: string, name: string, photoURL?: string): Promise<UserProfile> {
    const userStorageKey = `prayerlife_user_${uid}`;

    // 1. Try reading from Firestore if user has active Google session
    if (isRealFirebaseSessionForUser(uid)) {
      try {
        const userRef = doc(db, "users", uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const remoteData = userSnap.data() as Partial<UserProfile>;
          const fullProfile: UserProfile = {
            ...DEFAULT_PROFILE(uid, email, name, photoURL),
            ...remoteData,
            uid,
            displayName: name || remoteData.displayName || "Prayer Warrior",
            photoURL: photoURL || remoteData.photoURL || ""
          };
          localStorage.setItem(userStorageKey, JSON.stringify(fullProfile));
          localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(fullProfile));
          return fullProfile;
        } else {
          const newProfile = DEFAULT_PROFILE(uid, email, name, photoURL);
          try {
            await setDoc(userRef, newProfile);
          } catch (e) {
            handleFirestoreError(e, OperationType.WRITE, `users/${uid}`);
          }
          localStorage.setItem(userStorageKey, JSON.stringify(newProfile));
          localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(newProfile));
          return newProfile;
        }
      } catch (err: any) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        console.warn("[Firestore] Falling back to local/server profile:", err?.message || err);
      }
    }

    // 2. Try Server persistence cache
    try {
      const sRes = await fetch(`/api/user-data/${encodeURIComponent(uid)}`);
      if (sRes.ok) {
        const serverData = await sRes.json();
        if (serverData?.profile) {
          const serverProfile: UserProfile = {
            ...DEFAULT_PROFILE(uid, email, name, photoURL),
            ...serverData.profile,
            uid
          };
          localStorage.setItem(userStorageKey, JSON.stringify(serverProfile));
          return serverProfile;
        }
      }
    } catch {}

    // 3. LocalStorage Fallback (Never returns null!)
    const local = localStorage.getItem(userStorageKey) || localStorage.getItem(LOCAL_USER_KEY);
    if (local) {
      try {
        const parsed = JSON.parse(local) as UserProfile;
        return {
          ...DEFAULT_PROFILE(uid, email, name, photoURL),
          ...parsed,
          uid,
          displayName: name || parsed.displayName || "Prayer Warrior",
          email: email || parsed.email || "daughter@faith.com",
          photoURL: photoURL || parsed.photoURL || ""
        };
      } catch {}
    }

    const fallback = DEFAULT_PROFILE(uid, email, name, photoURL);
    localStorage.setItem(userStorageKey, JSON.stringify(fallback));
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(fallback));
    return fallback;
  },

  async saveProfile(profile: UserProfile): Promise<void> {
    const userStorageKey = `prayerlife_user_${profile.uid}`;
    localStorage.setItem(userStorageKey, JSON.stringify(profile));
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(profile));

    // Try saving to server cache
    fetch(`/api/user-data/${encodeURIComponent(profile.uid)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile })
    }).catch(() => {});

    // Try saving to Firestore
    if (isRealFirebaseSessionForUser(profile.uid)) {
      try {
        const userRef = doc(db, "users", profile.uid);
        await setDoc(userRef, profile, { merge: true });
      } catch (err: any) {
        handleFirestoreError(err, OperationType.WRITE, `users/${profile.uid}`);
      }
    }
  },

  // --- PRAYER ENTRIES & CLOUD SYNC ---
  async getPrayers(userId: string): Promise<PrayerEntry[]> {
    const prayersStorageKey = `prayerlife_prayers_${userId}`;

    // 1. Try Firestore if user is authenticated with Google
    if (isRealFirebaseSessionForUser(userId)) {
      try {
        const q = query(collection(db, "prayers"), where("userId", "==", userId));
        const snap = await getDocs(q);
        const list: PrayerEntry[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as PrayerEntry);
        });
        if (list.length > 0) {
          localStorage.setItem(prayersStorageKey, JSON.stringify(list));
          return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        }
      } catch (err: any) {
        handleFirestoreError(err, OperationType.GET, "prayers");
      }
    }

    // 2. Try Server persistence cache
    try {
      const sRes = await fetch(`/api/user-data/${encodeURIComponent(userId)}`);
      if (sRes.ok) {
        const serverData = await sRes.json();
        if (Array.isArray(serverData?.prayers) && serverData.prayers.length > 0) {
          localStorage.setItem(prayersStorageKey, JSON.stringify(serverData.prayers));
          return serverData.prayers.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        }
      }
    } catch {}

    // 3. User-scoped LocalStorage
    const userLocal = localStorage.getItem(prayersStorageKey);
    if (userLocal) {
      try {
        const list = JSON.parse(userLocal) as PrayerEntry[];
        if (list.length > 0) {
          return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        }
      } catch {}
    }

    // 4. Global LocalStorage
    const globalLocal = localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (globalLocal) {
      try {
        const list = JSON.parse(globalLocal) as PrayerEntry[];
        if (list.length > 0) {
          return list
            .filter((p) => p.userId === userId || p.userId === "local-warrior-id")
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        }
      } catch {}
    }

    // 5. Seed prayers so features are never blank on initial launch
    const initialSeed = INITIAL_SEED_PRAYERS(userId);
    localStorage.setItem(prayersStorageKey, JSON.stringify(initialSeed));
    localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(initialSeed));
    return initialSeed;
  },

  subscribeToPrayers(userId: string, onUpdate: (prayers: PrayerEntry[]) => void, onError?: (err: any) => void) {
    if (!isRealFirebaseSessionForUser(userId)) {
      this.getPrayers(userId).then(onUpdate).catch(onError);
      return () => {};
    }

    try {
      const q = query(collection(db, "prayers"), where("userId", "==", userId));
      return onSnapshot(
        q,
        (snapshot) => {
          const list: PrayerEntry[] = [];
          snapshot.forEach((docSnap) => {
            list.push({ id: docSnap.id, ...docSnap.data() } as PrayerEntry);
          });
          if (list.length > 0) {
            list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            localStorage.setItem(`prayerlife_prayers_${userId}`, JSON.stringify(list));
            onUpdate(list);
          } else {
            this.getPrayers(userId).then(onUpdate);
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, "prayers");
          // Resilient fallback: load from local cache so UI is never blank
          this.getPrayers(userId).then(onUpdate);
        }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, "prayers");
      this.getPrayers(userId).then(onUpdate);
      return () => {};
    }
  },

  async addPrayer(prayer: Omit<PrayerEntry, "id">): Promise<PrayerEntry> {
    const id = "pray_" + Date.now().toString() + "_" + Math.random().toString(36).substring(2, 7);
    const newPrayer: PrayerEntry = { ...prayer, id };

    // 1. Update local storage immediately for zero-latency UX
    const prayersStorageKey = `prayerlife_prayers_${prayer.userId}`;
    const current = localStorage.getItem(prayersStorageKey) || localStorage.getItem(LOCAL_PRAYERS_KEY);
    const list = current ? (JSON.parse(current) as PrayerEntry[]) : [];
    list.unshift(newPrayer);
    localStorage.setItem(prayersStorageKey, JSON.stringify(list));
    localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(list));

    // 2. Sync to server backup
    fetch(`/api/user-data/${encodeURIComponent(prayer.userId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prayers: list })
    }).catch(() => {});

    // 3. Write to Firestore
    if (isRealFirebaseSessionForUser(prayer.userId)) {
      try {
        const prayerRef = doc(db, "prayers", id);
        await setDoc(prayerRef, newPrayer);
      } catch (err: any) {
        handleFirestoreError(err, OperationType.CREATE, `prayers/${id}`);
      }
    }

    return newPrayer;
  },

  async updatePrayer(prayer: PrayerEntry): Promise<void> {
    const prayersStorageKey = `prayerlife_prayers_${prayer.userId}`;
    const current = localStorage.getItem(prayersStorageKey) || localStorage.getItem(LOCAL_PRAYERS_KEY);
    let list: PrayerEntry[] = [];
    if (current) {
      list = JSON.parse(current) as PrayerEntry[];
      const index = list.findIndex((p) => p.id === prayer.id);
      if (index !== -1) {
        list[index] = prayer;
      } else {
        list.unshift(prayer);
      }
    } else {
      list = [prayer];
    }
    localStorage.setItem(prayersStorageKey, JSON.stringify(list));
    localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(list));

    // Sync to server backup
    fetch(`/api/user-data/${encodeURIComponent(prayer.userId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prayers: list })
    }).catch(() => {});

    // Sync to Firestore
    if (isRealFirebaseSessionForUser(prayer.userId)) {
      try {
        const prayerRef = doc(db, "prayers", prayer.id);
        await setDoc(prayerRef, prayer, { merge: true });
      } catch (err: any) {
        handleFirestoreError(err, OperationType.UPDATE, `prayers/${prayer.id}`);
      }
    }
  },

  async deletePrayer(id: string, userId?: string): Promise<void> {
    const uid = userId || "local-warrior-id";
    const prayersStorageKey = `prayerlife_prayers_${uid}`;
    const current = localStorage.getItem(prayersStorageKey) || localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (current) {
      const list = JSON.parse(current) as PrayerEntry[];
      const filtered = list.filter((p) => p.id !== id);
      localStorage.setItem(prayersStorageKey, JSON.stringify(filtered));
      localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(filtered));

      fetch(`/api/user-data/${encodeURIComponent(uid)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prayers: filtered })
      }).catch(() => {});
    }

    if (isRealFirebaseSessionForUser(userId)) {
      try {
        await deleteDoc(doc(db, "prayers", id));
      } catch (err: any) {
        handleFirestoreError(err, OperationType.DELETE, `prayers/${id}`);
      }
    }
  },

  // --- SEAMLESS GUEST-TO-CLOUD MIGRATION ---
  async migrateGuestDataToUser(newUserUid: string, email: string, name: string, photoURL?: string): Promise<UserProfile> {
    const profile = await this.getOrCreateProfile(newUserUid, email, name, photoURL);

    try {
      // Collect all local guest prayers
      const guestStorageKey = `prayerlife_prayers_local-warrior-id`;
      const globalRaw = localStorage.getItem(LOCAL_PRAYERS_KEY);
      const guestRaw = localStorage.getItem(guestStorageKey);
      
      const combined: PrayerEntry[] = [];
      if (globalRaw) {
        try { combined.push(...JSON.parse(globalRaw)); } catch {}
      }
      if (guestRaw) {
        try { combined.push(...JSON.parse(guestRaw)); } catch {}
      }

      // Filter and deduplicate
      const uniquePrayersMap = new Map<string, PrayerEntry>();
      combined.forEach((p) => {
        if (!uniquePrayersMap.has(p.id)) {
          uniquePrayersMap.set(p.id, { ...p, userId: newUserUid });
        }
      });

      const migratedList = Array.from(uniquePrayersMap.values());
      if (migratedList.length > 0) {
        localStorage.setItem(`prayerlife_prayers_${newUserUid}`, JSON.stringify(migratedList));
        localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(migratedList));

        // Push to server backup
        fetch(`/api/user-data/${encodeURIComponent(newUserUid)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile, prayers: migratedList })
        }).catch(() => {});

        // Push to Firestore
        if (isRealConfig && db) {
          for (const prayer of migratedList) {
            try {
              const prayerRef = doc(db, "prayers", prayer.id);
              await setDoc(prayerRef, prayer, { merge: true });
            } catch (e) {
              handleFirestoreError(e, OperationType.WRITE, `prayers/${prayer.id}`);
            }
          }
        }
      }
    } catch (e) {
      console.warn("[Migration] Guest migration note:", e);
    }

    return profile;
  }
};
