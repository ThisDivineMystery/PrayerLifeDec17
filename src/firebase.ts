import { initializeApp, getApp, getApps } from "firebase/app";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser 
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
  getDocFromServer 
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

// Check if credentials are real configuration
const isRealConfig = Boolean(
  firebaseConfig && 
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== "placeholder-api-key" &&
  !firebaseConfig.apiKey.includes("placeholder") &&
  !firebaseConfig.apiKey.includes("remixed")
);

let app: any = null;
let db: any = null;
let auth: any = null;
let provider: any = null;

if (isRealConfig) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = firebaseConfig.firestoreDatabaseId 
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);
    auth = getAuth(app);
    provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    console.log("[Firebase] Successfully initialized with active credentials.");

    // Validate connection to Firestore as per guidelines
    (async () => {
      try {
        await getDocFromServer(doc(db, "test", "connection"));
      } catch (error) {
        if (error instanceof Error && error.message.includes("the client is offline")) {
          console.warn("[Firebase] Client is currently offline. Using LocalStorage fallback.");
        }
      }
    })();
  } catch (err) {
    console.error("[Firebase] Initialization failed, falling back to local storage:", err);
  }
} else {
  console.log("[Firebase] Utilizing offline LocalStorage engine.");
}

export { db, auth, provider, isRealConfig, onAuthStateChanged };

// ==========================================
// UNIFIED DATA SERVICE (LOCAL + FIREBASE SYNC)
// ==========================================

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  isGoogleUser?: boolean;
  streakCount: number;
  lastPrayerDate: string | null;
  level: "PrayerLife Foundation" | "Steady Prayer" | "Faith Builder" | "Prayer Warrior";
  unlockedBadges: string[];
  prayerPreferences: {
    reminderTime: string;
    focusAreas: string[];
    isPlanQuizCompleted: boolean;
    planType: string;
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

// Initial defaults
const DEFAULT_PROFILE = (
  uid: string, 
  email: string, 
  name: string, 
  photoURL?: string, 
  isGoogleUser: boolean = false
): UserProfile => ({
  uid,
  email,
  displayName: name || "Believer",
  photoURL,
  isGoogleUser,
  streakCount: 0,
  lastPrayerDate: null,
  level: "PrayerLife Foundation",
  unlockedBadges: [],
  prayerPreferences: {
    reminderTime: "08:00",
    focusAreas: [],
    isPlanQuizCompleted: false,
    planType: "Generative Healing Plan"
  }
});

// Browser LocalStorage Keys for reliable offline and cross-visit persistence
const LOCAL_USER_KEY = "prayerlife_user";
const LOCAL_PRAYERS_KEY = "prayerlife_prayers";
const LOCAL_COMMUNITY_KEY = "prayerlife_community";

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
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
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
  console.error('[Firebase Error] Structured Details: ', JSON.stringify(errInfo, null, 2));
  throw new Error(JSON.stringify(errInfo));
}

export const isRealFirebaseSessionForUser = (uid?: string): boolean => {
  if (!isRealConfig || !db || !auth) return false;
  if (!auth.currentUser) return false;
  if (uid && uid === "local-warrior-id") return false;
  if (uid && auth.currentUser.uid !== uid) return false;
  return true;
};

// Core Service Methods
export const dataService = {
  // --- AUTH METHODS ---
  async loginWithGoogle(): Promise<{ user: FirebaseUser; profile: UserProfile }> {
    if (isRealConfig && auth && provider) {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Check if there was an existing local guest profile to merge
      const localProfileStr = localStorage.getItem(LOCAL_USER_KEY);
      let localGuestProfile: UserProfile | null = null;
      if (localProfileStr) {
        try {
          const parsed = JSON.parse(localProfileStr);
          if (!parsed.isGoogleUser) {
            localGuestProfile = parsed;
          }
        } catch {}
      }

      const profile = await this.getOrCreateProfile(
        user.uid,
        user.email || "",
        user.displayName || "Believer",
        user.photoURL || undefined,
        localGuestProfile
      );

      // Migrate local prayers created as guest to this user account
      await this.migrateLocalPrayersToUser(user.uid);

      return { user, profile };
    } else {
      throw new Error("Google Login is not available. Using local browser storage.");
    }
  },

  async getLocalGuestProfile(): Promise<{ user: any; profile: UserProfile }> {
    const local = localStorage.getItem(LOCAL_USER_KEY);
    if (local) {
      try {
        const parsed = JSON.parse(local) as UserProfile;
        return {
          user: {
            uid: parsed.uid,
            email: parsed.email,
            displayName: parsed.displayName,
            photoURL: parsed.photoURL
          },
          profile: parsed
        };
      } catch {}
    }

    const defaultGuest = DEFAULT_PROFILE("local-warrior-id", "guest@prayerlife.local", "Prayer Warrior", undefined, false);
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(defaultGuest));
    return {
      user: {
        uid: defaultGuest.uid,
        email: defaultGuest.email,
        displayName: defaultGuest.displayName
      },
      profile: defaultGuest
    };
  },

  async mockLogin(): Promise<{ user: any; profile: UserProfile }> {
    return this.getLocalGuestProfile();
  },

  async logout(): Promise<UserProfile> {
    if (isRealConfig && auth) {
      try {
        await signOut(auth);
      } catch (err) {
        console.warn("[Firebase] Logout error:", err);
      }
    }
    // Return to guest profile
    const { profile } = await this.getLocalGuestProfile();
    return profile;
  },

  // Migrate local prayers created under guest session to authenticated Google user
  async migrateLocalPrayersToUser(newUserId: string): Promise<void> {
    const current = localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (!current) return;
    try {
      const list = JSON.parse(current) as PrayerEntry[];
      let hasChanges = false;
      const updatedList: PrayerEntry[] = [];

      for (const prayer of list) {
        if (prayer.userId === "local-warrior-id" || !prayer.userId || prayer.userId !== newUserId) {
          const updated = { ...prayer, userId: newUserId };
          updatedList.push(updated);
          hasChanges = true;
          // Sync to Firestore if authenticated
          if (isRealFirebaseSessionForUser(newUserId)) {
            try {
              const prayerRef = doc(db, "prayers", updated.id);
              await setDoc(prayerRef, updated, { merge: true });
            } catch (e) {
              console.warn("[Firebase] Could not sync migrated prayer to cloud:", e);
            }
          }
        } else {
          updatedList.push(prayer);
        }
      }

      if (hasChanges) {
        localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(updatedList));
      }
    } catch (err) {
      console.error("[Firebase] Error migrating local prayers:", err);
    }
  },

  // --- PROFILE METHODS ---
  async getOrCreateProfile(
    uid: string, 
    email: string, 
    name: string, 
    photoURL?: string,
    guestProfileToMerge?: UserProfile | null
  ): Promise<UserProfile> {
    const isGoogle = isRealFirebaseSessionForUser(uid);
    let baseProfile = DEFAULT_PROFILE(uid, email, name, photoURL, isGoogle);

    if (isGoogle) {
      try {
        const userRef = doc(db, "users", uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const remoteData = userSnap.data() as Partial<UserProfile>;
          const merged: UserProfile = {
            ...baseProfile,
            ...remoteData,
            displayName: name || remoteData.displayName || baseProfile.displayName,
            photoURL: photoURL || remoteData.photoURL,
            isGoogleUser: true
          };
          localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(merged));
          return merged;
        } else {
          // Brand new profile in Firestore: carry over any local guest streaks/badges
          if (guestProfileToMerge) {
            baseProfile.streakCount = Math.max(baseProfile.streakCount, guestProfileToMerge.streakCount || 0);
            baseProfile.lastPrayerDate = guestProfileToMerge.lastPrayerDate || baseProfile.lastPrayerDate;
            baseProfile.level = guestProfileToMerge.level || baseProfile.level;
            baseProfile.unlockedBadges = Array.from(new Set([
              ...(baseProfile.unlockedBadges || []),
              ...(guestProfileToMerge.unlockedBadges || [])
            ]));
            if (guestProfileToMerge.prayerPreferences) {
              baseProfile.prayerPreferences = {
                ...baseProfile.prayerPreferences,
                ...guestProfileToMerge.prayerPreferences
              };
            }
          }
          await setDoc(userRef, baseProfile);
          localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(baseProfile));
          return baseProfile;
        }
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }
        console.error("Error reading profile, returning local cache:", err);
      }
    }

    // LocalStorage Fallback
    const local = localStorage.getItem(LOCAL_USER_KEY);
    if (local) {
      try {
        const parsed = JSON.parse(local) as UserProfile;
        if (parsed.uid === uid) return parsed;
        if (uid === "local-warrior-id" && parsed.uid) return parsed;
      } catch {}
    }
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(baseProfile));
    return baseProfile;
  },

  async saveProfile(profile: UserProfile): Promise<void> {
    // Always preserve locally in browser storage across visits
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(profile));

    if (isRealFirebaseSessionForUser(profile.uid)) {
      try {
        const userRef = doc(db, "users", profile.uid);
        await setDoc(userRef, profile, { merge: true });
        return;
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.WRITE, `users/${profile.uid}`);
        }
        console.error("Firebase save profile error, saved locally:", err);
      }
    }
  },

  // --- PRAYER LOGS ---
  async getPrayers(userId: string): Promise<PrayerEntry[]> {
    // Read local cache first
    let localPrayers: PrayerEntry[] = [];
    const local = localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (local) {
      try {
        localPrayers = JSON.parse(local) as PrayerEntry[];
      } catch {}
    }

    if (isRealFirebaseSessionForUser(userId)) {
      try {
        const q = query(
          collection(db, "prayers"),
          where("userId", "==", userId)
        );
        const snap = await getDocs(q);
        const remoteList: PrayerEntry[] = [];
        snap.forEach((docSnap) => {
          remoteList.push({ id: docSnap.id, ...docSnap.data() } as PrayerEntry);
        });

        // Merge remote and local so no locally created entries are omitted
        const mergedMap = new Map<string, PrayerEntry>();
        remoteList.forEach((p) => mergedMap.set(p.id, p));
        localPrayers.filter((p) => p.userId === userId).forEach((p) => {
          if (!mergedMap.has(p.id)) {
            mergedMap.set(p.id, p);
          }
        });

        const sorted = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        // Always update browser storage for offline/future visits
        localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(sorted));
        return sorted;
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.GET, "prayers");
        }
        console.error("Firebase get prayers error, using local storage cache:", err);
      }
    }

    // Local storage fallback for guest or offline
    return localPrayers
      .filter((p) => p.userId === userId || userId === "local-warrior-id")
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async addPrayer(prayer: Omit<PrayerEntry, "id">): Promise<PrayerEntry> {
    const id = "p_" + Date.now().toString() + "_" + Math.random().toString(36).substr(2, 5);
    const newPrayer: PrayerEntry = { ...prayer, id };

    // Always update local storage first so it is immediately saved on device
    const current = localStorage.getItem(LOCAL_PRAYERS_KEY);
    const list = current ? (JSON.parse(current) as PrayerEntry[]) : [];
    const updatedList = [newPrayer, ...list];
    localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(updatedList));

    // Also sync to Firestore if user is authenticated with Google
    if (isRealFirebaseSessionForUser(prayer.userId)) {
      try {
        const prayerRef = doc(db, "prayers", id);
        await setDoc(prayerRef, newPrayer);
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.CREATE, `prayers/${id}`);
        }
        console.error("Firebase add prayer error (saved locally in browser):", err);
      }
    }

    return newPrayer;
  },

  async updatePrayer(prayer: PrayerEntry): Promise<void> {
    // Always update local storage
    const current = localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (current) {
      try {
        const list = JSON.parse(current) as PrayerEntry[];
        const index = list.findIndex((p) => p.id === prayer.id);
        if (index !== -1) {
          list[index] = prayer;
          localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(list));
        }
      } catch {}
    }

    // Also sync to Firestore if authenticated with Google
    if (isRealFirebaseSessionForUser(prayer.userId)) {
      try {
        const prayerRef = doc(db, "prayers", prayer.id);
        await setDoc(prayerRef, prayer, { merge: true });
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.UPDATE, `prayers/${prayer.id}`);
        }
        console.error("Firebase update prayer error (saved locally in browser):", err);
      }
    }
  },

  async deletePrayer(id: string, userId?: string): Promise<void> {
    // Always update local storage
    const current = localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (current) {
      try {
        const list = JSON.parse(current) as PrayerEntry[];
        const filtered = list.filter((p) => p.id !== id);
        localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(filtered));
      } catch {}
    }

    // Also sync deletion to Firestore
    if (userId && isRealFirebaseSessionForUser(userId)) {
      try {
        await deleteDoc(doc(db, "prayers", id));
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.DELETE, `prayers/${id}`);
        }
        console.error("Firebase delete prayer error (deleted locally in browser):", err);
      }
    }
  },

  // --- COMMUNITY NETWORK ---
  async getCommunityPosts(): Promise<CommunityPost[]> {
    if (isRealFirebaseSessionForUser()) {
      try {
        const colRef = collection(db, "community");
        const snap = await getDocs(colRef);
        const list: CommunityPost[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as CommunityPost);
        });
        return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.LIST, "community");
        }
        console.error("Firebase get community error, fallback:", err);
      }
    }

    // Local storage
    const local = localStorage.getItem(LOCAL_COMMUNITY_KEY);
    if (local) {
      try {
        return JSON.parse(local) as CommunityPost[];
      } catch {}
    }

    // Add some wonderful default initial community posts for premium vibe
    const initialPosts: CommunityPost[] = [
      {
        id: "post-1",
        userId: "clara-soul",
        authorName: "Clara Springs",
        authorAvatarColor: "bg-amber-500",
        content: "Please pray for my mother's upcoming heart surgery. We're standing bold on faith that God sustains her and guides the hands of the surgeons. Feeling the shift already!",
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        prayersCount: 14,
        prayedUsers: ["user-x", "user-y"]
      },
      {
        id: "post-2",
        userId: "judah-bold",
        authorName: "Judah Reese",
        authorAvatarColor: "bg-cyan-500",
        content: "Praising God today for a huge answered prayer! I finally received the local community mission approval. Step bold into your calling, brothers and sisters! God hears every detail!",
        createdAt: new Date(Date.now() - 3600000 * 10).toISOString(),
        prayersCount: 22,
        prayedUsers: ["user-z"]
      }
    ];
    localStorage.setItem(LOCAL_COMMUNITY_KEY, JSON.stringify(initialPosts));
    return initialPosts;
  },

  async addCommunityPost(post: Omit<CommunityPost, "id" | "prayersCount" | "prayedUsers">): Promise<CommunityPost> {
    const id = "post-" + Date.now().toString() + Math.random().toString(36).substr(2, 5);
    const newPost: CommunityPost = {
      ...post,
      id,
      prayersCount: 0,
      prayedUsers: []
    };

    if (isRealFirebaseSessionForUser(post.userId)) {
      try {
        await setDoc(doc(db, "community", id), newPost);
        return newPost;
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.CREATE, `community/${id}`);
        }
        console.error("Firebase add community post error, fallback:", err);
      }
    }

    const list = await this.getCommunityPosts();
    list.unshift(newPost);
    localStorage.setItem(LOCAL_COMMUNITY_KEY, JSON.stringify(list));
    return newPost;
  },

  async togglePrayForPost(postId: string, userId: string): Promise<CommunityPost | null> {
    if (isRealFirebaseSessionForUser(userId)) {
      try {
        const ref = doc(db, "community", postId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data() as CommunityPost;
          const prayedUsers = data.prayedUsers || [];
          const index = prayedUsers.indexOf(userId);
          let newUsers = [...prayedUsers];
          if (index === -1) {
            newUsers.push(userId);
          } else {
            newUsers.splice(index, 1);
          }
          const updated = {
            ...data,
            prayedUsers: newUsers,
            prayersCount: newUsers.length
          };
          await setDoc(ref, updated, { merge: true });
          return { id: postId, ...updated };
        }
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.UPDATE, `community/${postId}`);
        }
        console.error("Firebase toggle pray error, fallback:", err);
      }
    }

    const list = await this.getCommunityPosts();
    const index = list.findIndex((p) => p.id === postId);
    if (index !== -1) {
      const post = list[index];
      const prayedUsers = post.prayedUsers || [];
      const userIndex = prayedUsers.indexOf(userId);
      if (userIndex === -1) {
        prayedUsers.push(userId);
      } else {
        prayedUsers.splice(userIndex, 1);
      }
      post.prayedUsers = prayedUsers;
      post.prayersCount = prayedUsers.length;
      list[index] = post;
      localStorage.setItem(LOCAL_COMMUNITY_KEY, JSON.stringify(list));
      return post;
    }
    return null;
  }
};
