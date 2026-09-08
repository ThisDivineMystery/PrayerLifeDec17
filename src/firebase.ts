import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut, signInAnonymously } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, getDocs, collection, query, where, orderBy, updateDoc, deleteDoc, addDoc, onSnapshot } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

// Check if credentials are real configuration
const isRealConfig = firebaseConfig && 
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== "placeholder-api-key" &&
  !firebaseConfig.apiKey.includes("placeholder") &&
  !firebaseConfig.apiKey.includes("remixed");

let app;
let db: any = null;
let auth: any = null;
let provider: any = null;

if (isRealConfig) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId || "(default)");
    auth = getAuth(app);
    provider = new GoogleAuthProvider();
    console.log("[Firebase] Successfully initialized with active credentials.");
  } catch (err) {
    console.error("[Firebase] Initialization failed, falling back to mock:", err);
  }
} else {
  console.log("[Firebase] Utilizing offline LocalStorage engine.");
}

export { db, auth, provider, isRealConfig };

// ==========================================
// UNIFIED DATA SERVICE (LOCAL + FIREBASE SYNC)
// ==========================================

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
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
  prayedUsers: string[]; // List of userIds who prayed/cheered for this
}

// Initial defaults
const DEFAULT_PROFILE = (uid: string, email: string, name: string): UserProfile => ({
  uid,
  email,
  displayName: name || "Believer",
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

// Mock Storage keys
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
      providerInfo: auth?.currentUser?.providerData?.map((provider: any) => ({
        providerId: provider.providerId,
        email: provider.email,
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
  if (uid === "local-warrior-id") return false;
  return !!auth.currentUser && auth.currentUser.uid !== "local-warrior-id";
};

// Core Service Methods
export const dataService = {
  // --- AUTH METHODS ---
  async loginWithGoogle(): Promise<{ user: any; profile: UserProfile }> {
    if (isRealConfig && auth && provider) {
      try {
        const result = await signInWithPopup(auth, provider);
        const user = result.user;
        const profile = await this.getOrCreateProfile(user.uid, user.email || "", user.displayName || "");
        return { user, profile };
      } catch (err) {
        console.error("Firebase Login failed, logging in as Guest:", err);
        return this.mockLogin();
      }
    } else {
      return this.mockLogin();
    }
  },

  async mockLogin(): Promise<{ user: any; profile: UserProfile }> {
    if (isRealConfig && auth) {
      try {
        const userCredential = await signInAnonymously(auth);
        const user = userCredential.user;
        const profile = await this.getOrCreateProfile(
          user.uid,
          user.email || "prayerwarrior@faith.com",
          user.displayName || "Prayer Warrior"
        );
        return { user, profile };
      } catch (err) {
        console.warn("Firebase Anonymous login failed, falling back to local guest model:", err);
      }
    }

    const mockUser = {
      uid: "local-warrior-id",
      email: "prayerwarrior@faith.com",
      displayName: "Prayer Warrior"
    };
    const profile = await this.getOrCreateProfile(mockUser.uid, mockUser.email, mockUser.displayName);
    return { user: mockUser, profile };
  },

  async logout(): Promise<void> {
    if (isRealConfig && auth) {
      await signOut(auth);
    }
  },

  // --- PROFILE METHODS ---
  async getOrCreateProfile(uid: string, email: string, name: string): Promise<UserProfile> {
    if (isRealFirebaseSessionForUser(uid)) {
      try {
        const userRef = doc(db, "users", uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          return { ...DEFAULT_PROFILE(uid, email, name), ...userSnap.data() } as UserProfile;
        } else {
          const newProfile = DEFAULT_PROFILE(uid, email, name);
          await setDoc(userRef, newProfile);
          return newProfile;
        }
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }
        console.error("Error reading profile, returning local:", err);
      }
    }

    // LocalStorage Fallback
    const local = localStorage.getItem(LOCAL_USER_KEY);
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (parsed.uid === uid) return parsed;
      } catch {}
    }
    const newLocalProfile = DEFAULT_PROFILE(uid, email, name);
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(newLocalProfile));
    return newLocalProfile;
  },

  async saveProfile(profile: UserProfile): Promise<void> {
    if (isRealFirebaseSessionForUser(profile.uid)) {
      try {
        const userRef = doc(db, "users", profile.uid);
        await setDoc(userRef, profile, { merge: true });
        return;
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.WRITE, `users/${profile.uid}`);
        }
        console.error("Firebase save profile error, using fallback:", err);
      }
    }
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(profile));
  },

  // --- PRAYER LOGS ---
  async getPrayers(userId: string): Promise<PrayerEntry[]> {
    if (isRealFirebaseSessionForUser(userId)) {
      try {
        const q = query(
          collection(db, "prayers"),
          where("userId", "==", userId)
        );
        const snap = await getDocs(q);
        const list: PrayerEntry[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as PrayerEntry);
        });
        // Sort descending by creation
        return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.GET, "prayers");
        }
        console.error("Firebase get prayers error, fallback:", err);
      }
    }

    // Local storage
    const local = localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (local) {
      try {
        const list = JSON.parse(local) as PrayerEntry[];
        return list
          .filter((p) => p.userId === userId)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      } catch {}
    }
    return [];
  },

  async addPrayer(prayer: Omit<PrayerEntry, "id">): Promise<PrayerEntry> {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 5);
    const newPrayer: PrayerEntry = { ...prayer, id };

    if (isRealFirebaseSessionForUser(prayer.userId)) {
      try {
        const prayerRef = doc(db, "prayers", id);
        await setDoc(prayerRef, newPrayer);
        return newPrayer;
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.CREATE, `prayers/${id}`);
        }
        console.error("Firebase add prayer error, fallback:", err);
      }
    }

    // Local storage
    const current = localStorage.getItem(LOCAL_PRAYERS_KEY);
    const list = current ? JSON.parse(current) as PrayerEntry[] : [];
    list.push(newPrayer);
    localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(list));
    return newPrayer;
  },

  async updatePrayer(prayer: PrayerEntry): Promise<void> {
    if (isRealFirebaseSessionForUser(prayer.userId)) {
      try {
        const prayerRef = doc(db, "prayers", prayer.id);
        await setDoc(prayerRef, prayer, { merge: true });
        return;
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.UPDATE, `prayers/${prayer.id}`);
        }
        console.error("Firebase update prayer error, fallback:", err);
      }
    }

    const current = localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (current) {
      const list = JSON.parse(current) as PrayerEntry[];
      const index = list.findIndex((p) => p.id === prayer.id);
      if (index !== -1) {
        list[index] = prayer;
        localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(list));
      }
    }
  },

  async deletePrayer(id: string): Promise<void> {
    if (isRealFirebaseSessionForUser()) {
      try {
        await deleteDoc(doc(db, "prayers", id));
        return;
      } catch (err: any) {
        if (err?.code === "permission-denied" || String(err).includes("permission")) {
          handleFirestoreError(err, OperationType.DELETE, `prayers/${id}`);
        }
        console.error("Firebase delete prayer error, fallback:", err);
      }
    }

    const current = localStorage.getItem(LOCAL_PRAYERS_KEY);
    if (current) {
      const list = JSON.parse(current) as PrayerEntry[];
      const filtered = list.filter((p) => p.id !== id);
      localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(filtered));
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
