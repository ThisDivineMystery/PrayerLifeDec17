import React, { useState, useEffect, ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import prayerlifeLogo from "./assets/images/tdm_logo_1782150152228.jpg";
import { 
  Flame, 
  BookOpen, 
  Calendar, 
  CheckCircle, 
  Lock, 
  LogOut, 
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { 
  dataService, 
  UserProfile, 
  PrayerEntry,
  auth
} from "./firebase";
import { Onboarding } from "./components/Onboarding";
import { DailyLog } from "./components/DailyLog";
import { JourneyTracker } from "./components/JourneyTracker";
import { Metrics } from "./components/Metrics";
import { MigrationModal } from "./components/MigrationModal";
import { UnauthorizedDomainModal } from "./components/UnauthorizedDomainModal";
import { TRUTH_CARDS } from "./data/truthCards";

// Resilient UI Error Boundary
interface ErrorBoundaryProps {
  children: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class AppErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn("[AppErrorBoundary Caught]", error, errorInfo);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[400px] flex items-center justify-center p-6 text-center">
          <div className="sacred-card p-8 rounded-3xl max-w-md w-full border border-sacred-purple/20 space-y-4 shadow-xl">
            <div className="w-12 h-12 rounded-full bg-sacred-pink-light text-sacred-pink flex items-center justify-center mx-auto">
              <RotateCcw className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold font-display text-slate-800">
              Recovering Your Sanctuary
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              We encountered a brief display transition. Click below to restore your PrayerLife view.
            </p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="w-full py-3 bg-gradient-to-r from-sacred-purple to-sacred-pink text-white text-xs font-bold rounded-xl shadow-md cursor-pointer hover:opacity-95"
            >
              Restore View
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  // Active Profile & Prayers
  const [profile, setProfile] = useState<UserProfile>(() => dataService.getGuestProfile());
  const [prayers, setPrayers] = useState<PrayerEntry[]>(() => dataService.getGuestPrayers());
  
  // Navigation & View Filtering
  const [activeTab, setActiveTab] = useState<"journey" | "logs" | "metrics">("journey");
  const [logFilter, setLogFilter] = useState<"all" | "active" | "answered">("all");
  const [autoFocusNewEntry, setAutoFocusNewEntry] = useState(false);
  const [completedStepsMap, setCompletedStepsMap] = useState<Record<number, boolean>>({ 0: true });
  
  // Auth & UI States
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [showMigrationModal, setShowMigrationModal] = useState(false);
  const [showUnauthorizedDomainModal, setShowUnauthorizedDomainModal] = useState(false);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [saveStatusNotice, setSaveStatusNotice] = useState<{ message: string; type: "success" | "pending" | "error" } | null>(null);

  const isUserSignedIn = !!currentUser;

  const handleNavigateTab = (
    tab: "journey" | "logs" | "metrics",
    filter?: "all" | "active" | "answered",
    focusNewEntry?: boolean
  ) => {
    setActiveTab(tab);
    if (filter) setLogFilter(filter);
    if (focusNewEntry) setAutoFocusNewEntry(true);
  };

  const showNotice = (message: string, type: "success" | "pending" | "error" = "success", durationMs = 4000) => {
    setSaveStatusNotice({ message, type });
    setTimeout(() => {
      setSaveStatusNotice((current) => (current?.message === message ? null : current));
    }, durationMs);
  };

  // Sync Auth State Changes
  useEffect(() => {
    const unsubscribe = dataService.onAuthChange(async (firebaseUser) => {
      setIsAuthReady(true);
      if (firebaseUser) {
        // User is signed in with Google
        setCurrentUser(firebaseUser);
        
        // Check if there is local journal data that can be migrated with user confirmation
        const hasUnsynced = await dataService.hasUnsyncedLocalData(firebaseUser.uid);
        if (hasUnsynced) {
          setShowMigrationModal(true);
        } else {
          await loadCloudUserData(firebaseUser);
          showNotice("Your PrayerLife journal is ready.", "success");
        }
      } else {
        // User is signed out: clear active state, restore separate local guest data
        setCurrentUser(null);
        const guestProfile = dataService.getGuestProfile();
        const guestPrayers = dataService.getGuestPrayers();
        setProfile(guestProfile);
        setPrayers(guestPrayers);

        if (guestProfile.prayerPreferences?.completedSteps) {
          const map: Record<number, boolean> = {};
          guestProfile.prayerPreferences.completedSteps.forEach((s) => (map[s] = true));
          setCompletedStepsMap(map);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  // Helper to wait for Firebase authentication initialization before deciding between cloud and guest storage
  const waitForAuthReady = async (): Promise<any> => {
    if (isAuthReady) {
      return auth.currentUser || currentUser;
    }
    return new Promise((resolve) => {
      const unsub = dataService.onAuthChange((u) => {
        unsub();
        setIsAuthReady(true);
        resolve(u);
      });
    });
  };

  // Helper to load user's private data from Firestore
  const loadCloudUserData = async (firebaseUser: any) => {
    try {
      const cloudProfile = await dataService.loadFullCloudProfile(firebaseUser);
      const cloudPrayers = await dataService.getCloudPrayers(firebaseUser.uid);
      setProfile(cloudProfile);
      setPrayers(cloudPrayers);

      if (cloudProfile.prayerPreferences?.completedSteps) {
        const map: Record<number, boolean> = {};
        cloudProfile.prayerPreferences.completedSteps.forEach((s) => (map[s] = true));
        setCompletedStepsMap(map);
      }
    } catch (err) {
      console.warn("Error loading cloud data:", err);
    }
  };

  // Google Sign-In
  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      const { user } = await dataService.signInWithGoogle();
      setCurrentUser(user);
      const hasUnsynced = await dataService.hasUnsyncedLocalData(user.uid);
      if (hasUnsynced) {
        setShowMigrationModal(true);
      } else {
        await loadCloudUserData(user);
        showNotice("Your PrayerLife journal is ready.", "success");
      }
    } catch (err: any) {
      console.warn("Sign in error:", err);
      if (err?.code === "auth/unauthorized-domain") {
        setShowUnauthorizedDomainModal(true);
      } else if (err?.code === "auth/popup-closed-by-user") {
        showNotice("PrayerLife is saved in this browser until you sign in.", "pending");
      } else {
        showNotice("PrayerLife is saved in this browser until you sign in.", "pending");
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  // Sign Out
  const handleSignOut = async () => {
    try {
      await dataService.signOutUser();
      setCurrentUser(null);
      // Clear active user data from memory and restore separate guest storage
      const guestProfile = dataService.getGuestProfile();
      const guestPrayers = dataService.getGuestPrayers();
      setProfile(guestProfile);
      setPrayers(guestPrayers);

      showNotice("Signed out. PrayerLife is saved in this browser until you sign in.", "pending");
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  // Migration Handlers
  const handleConfirmMigration = async () => {
    if (!currentUser) return;
    setIsMigrating(true);
    showNotice("Saving your journal...", "pending", 6000);

    const result = await dataService.migrateLocalDataToCloud(currentUser.uid);
    setIsMigrating(false);
    setShowMigrationModal(false);

    if (result.success) {
      await loadCloudUserData(currentUser);
      showNotice("Your PrayerLife journal is ready.", "success");
    } else {
      await loadCloudUserData(currentUser);
      showNotice(
        result.error || "Your prayer is saved in this browser but hasn't synced to your Google account yet. Please try again.",
        "error",
        6000
      );
    }
  };

  const handleDeclineMigration = async () => {
    setShowMigrationModal(false);
    if (currentUser) {
      await loadCloudUserData(currentUser);
      showNotice("Your PrayerLife journal is private to your account.", "success");
    }
  };

  // Save profile updates (Firestore if signed in, localStorage if guest)
  const updateProfileAndSave = async (updated: UserProfile) => {
    setProfile(updated);
    if (isUserSignedIn && currentUser) {
      await dataService.saveFullCloudProfile(updated);
    } else {
      dataService.saveGuestProfile(updated);
    }
  };

  // Add Prayer Entry
  const handleAddPrayer = async (
    title: string, 
    content: string, 
    isShared: boolean, 
    aiSuggestions?: string,
    existingId?: string
  ): Promise<{ success: boolean; error?: string }> => {
    showNotice("Saving your prayer...", "pending", 2000);

    // 1. Wait for Firebase authentication initialization before deciding between cloud and guest storage
    let activeUser = currentUser;
    if (!isAuthReady) {
      activeUser = await waitForAuthReady();
    } else if (!activeUser && auth.currentUser) {
      activeUser = auth.currentUser;
    }

    const isSignedIn = !!activeUser;
    const targetUserId = isSignedIn ? activeUser.uid : "guest-user";

    // 2. Reuse existing document ID on retry to avoid duplicates, or generate a stable unique ID
    const prayerId = existingId || ("pray_" + Date.now().toString() + "_" + Math.random().toString(36).substring(2, 6));

    // Ensure the authenticated user UID matches the intended prayer owner
    const newPrayer: PrayerEntry = {
      id: prayerId,
      userId: targetUserId,
      title,
      content,
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false,
      aiSuggestions
    };

    let saveResult: { success: boolean; error?: string } = { success: false };

    // 3. Save to destination
    if (isSignedIn && activeUser) {
      // Ensure the authenticated user UID matches the intended prayer owner
      if (newPrayer.userId !== activeUser.uid) {
        showNotice("Authentication mismatch. Please try saving again.", "error", 6000);
        return { success: false, error: "User UID does not match authenticated user." };
      }

      const res = await dataService.saveCloudPrayer(activeUser.uid, newPrayer);
      if (res.success) {
        showNotice("Your prayer has been saved.", "success");
        saveResult = { success: true };
      } else {
        const errorMsg = res.error || "Cloud synchronization was not confirmed by the server.";
        showNotice("Your prayer is saved in this browser but hasn't synced to your Google account yet. Please try again.", "error", 6000);
        saveResult = { success: false, error: errorMsg };
      }
    } else {
      // Guest storage (only after confirmed auth initialization and no user)
      dataService.saveGuestPrayers([newPrayer, ...prayers]);
      showNotice("Your prayer has been saved.", "success");
      saveResult = { success: true };
    }

    // 4. CRITICAL: Only update progress, streaks, badges, or prayer list state after a confirmed successful save!
    if (!saveResult.success) {
      return saveResult;
    }

    const nextPrayers = [newPrayer, ...prayers.filter(p => p.id !== newPrayer.id)];
    setPrayers(nextPrayers);

    // Streaks and Badges Progression (ONLY AFTER CONFIRMED SUCCESSFUL SAVE)
    const todayStr = new Date().toISOString().split("T")[0];
    let updatedBadges = [...(profile.unlockedBadges || [])];
    if (!updatedBadges.includes("first_prayer")) {
      updatedBadges.push("first_prayer");
    }

    let newStreak = profile.streakCount;
    if (profile.lastPrayerDate !== todayStr) {
      newStreak = (profile.streakCount || 0) + 1;
    }
    if (newStreak >= 3 && !updatedBadges.includes("streak_3")) {
      updatedBadges.push("streak_3");
    }

    const totalCount = nextPrayers.length;
    if (totalCount >= 10 && !updatedBadges.includes("prayer_10")) {
      updatedBadges.push("prayer_10");
    }

    let currentLevel = profile.level;
    const answeredCount = nextPrayers.filter(p => p.isAnswered).length;
    const totalPoints = totalCount + (answeredCount * 3);
    if (totalPoints >= 25) {
      currentLevel = "Prayer Warrior";
    } else if (totalPoints >= 12) {
      currentLevel = "Faith Builder";
    } else if (totalPoints >= 5) {
      currentLevel = "Steady Prayer";
    }

    const updatedProfile: UserProfile = {
      ...profile,
      streakCount: newStreak,
      lastPrayerDate: todayStr,
      unlockedBadges: updatedBadges,
      level: currentLevel
    };

    await updateProfileAndSave(updatedProfile);
    return saveResult;
  };

  // Toggle Answered Prayer Checklist
  const handleToggleAnswered = async (prayer: PrayerEntry) => {
    const updatedPrayer: PrayerEntry = {
      ...prayer,
      isAnswered: !prayer.isAnswered,
      answeredAt: !prayer.isAnswered ? new Date().toISOString() : null
    };

    const nextPrayers = prayers.map((p) => (p.id === prayer.id ? updatedPrayer : p));
    setPrayers(nextPrayers);

    if (isUserSignedIn && currentUser) {
      const res = await dataService.saveCloudPrayer(currentUser.uid, updatedPrayer);
      if (res.success) {
        showNotice(updatedPrayer.isAnswered ? "Answered prayer recorded." : "Your prayer has been saved.", "success");
      } else {
        showNotice("Your prayer is saved in this browser but hasn't synced to your Google account yet. Please try again.", "error", 6000);
      }
    } else {
      dataService.saveGuestPrayers(nextPrayers);
    }

    // Milestone evaluation
    const newlyAnswered = updatedPrayer.isAnswered;
    let updatedBadges = [...(profile.unlockedBadges || [])];
    const answeredCount = nextPrayers.filter(p => p.isAnswered).length;

    if (newlyAnswered) {
      if (!updatedBadges.includes("first_answered")) {
        updatedBadges.push("first_answered");
      }
      if (answeredCount >= 5 && !updatedBadges.includes("answered_5")) {
        updatedBadges.push("answered_5");
      }
    }

    let currentLevel = profile.level;
    const totalPoints = nextPrayers.length + (answeredCount * 3);
    if (totalPoints >= 25) {
      currentLevel = "Prayer Warrior";
    } else if (totalPoints >= 12) {
      currentLevel = "Faith Builder";
    } else if (totalPoints >= 5) {
      currentLevel = "Steady Prayer";
    }

    await updateProfileAndSave({
      ...profile,
      unlockedBadges: updatedBadges,
      level: currentLevel
    });
  };

  // Delete Prayer
  const handleDeletePrayer = async (id: string) => {
    const nextPrayers = prayers.filter((p) => p.id !== id);
    setPrayers(nextPrayers);

    if (isUserSignedIn && currentUser) {
      await dataService.deleteCloudPrayer(currentUser.uid, id);
    } else {
      dataService.saveGuestPrayers(nextPrayers);
    }
  };

  // Complete Plan Step
  const handleCompletePlanStep = async (stepIdx: number) => {
    const nextState = !completedStepsMap[stepIdx];
    const newMap = { ...completedStepsMap, [stepIdx]: nextState };
    setCompletedStepsMap(newMap);

    const stepIndices = Object.entries(newMap)
      .filter(([_, isDone]) => isDone)
      .map(([idx]) => parseInt(idx, 10));

    const updatedProfile: UserProfile = {
      ...profile,
      prayerPreferences: {
        ...profile.prayerPreferences,
        completedSteps: stepIndices
      }
    };
    await updateProfileAndSave(updatedProfile);
  };

  // Daily Inspiration Card Generator
  const handleRefreshInspiration = async (focusArea: string): Promise<{ quote: string; verse: string; prayerFocus?: string; theme?: string }> => {
    try {
      const res = await fetch("/api/inspiration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userVibe: focusArea })
      });
      if (res.ok) return await res.json();
    } catch {}
    const fallback = TRUTH_CARDS[Math.floor(Math.random() * TRUTH_CARDS.length)];
    return {
      quote: fallback.quote,
      verse: fallback.verse,
      prayerFocus: fallback.prayerFocus,
      theme: fallback.theme
    };
  };

  const triggerAIBadge = async () => {
    let updatedBadges = [...(profile.unlockedBadges || [])];
    if (!updatedBadges.includes("ai_focused")) {
      updatedBadges.push("ai_focused");
      await updateProfileAndSave({ ...profile, unlockedBadges: updatedBadges });
    }
  };

  // Assessment Quiz flow (shown only if specifically requested via "Pathway Quiz")
  if (showQuizModal) {
    return (
      <Onboarding 
        onComplete={async (preferences) => {
          const updatedProfile: UserProfile = {
            ...profile,
            displayName: preferences.displayName || profile.displayName,
            prayerPreferences: {
              ...profile.prayerPreferences,
              reminderTime: preferences.reminderTime,
              focusAreas: preferences.focusAreas,
              planType: preferences.planType,
              isPlanQuizCompleted: true
            }
          };
          await updateProfileAndSave(updatedProfile);
          setShowQuizModal(false);
        }} 
        onCancel={(skipName) => {
          if (skipName?.trim()) {
            updateProfileAndSave({ ...profile, displayName: skipName.trim() });
          }
          setShowQuizModal(false);
        }}
        userEmail={profile.email} 
        userPhotoURL={profile.photoURL}
        isGoogleSignedIn={isUserSignedIn}
        onGoogleSignIn={handleGoogleSignIn}
        isSigningIn={isSigningIn}
        initialName={profile.displayName}
      />
    );
  }

  return (
    <AppErrorBoundary>
      <div className="min-h-screen sacred-bg text-slate-800 flex flex-col justify-between font-sans">
        
        {/* TOAST NOTIFICATION WITH WARM FAITH-CENTERED MESSAGES */}
        <AnimatePresence>
          {saveStatusNotice && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900/95 text-white text-xs font-medium shadow-2xl flex items-center gap-2 border border-slate-700/80 backdrop-blur-md max-w-md text-center"
            >
              {saveStatusNotice.type === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
              {saveStatusNotice.type === "pending" && <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" />}
              {saveStatusNotice.type === "error" && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
              <span>{saveStatusNotice.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TOP NAVIGATION HEADBAR */}
        <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-sacred-purple/10 py-3 px-4 sm:px-6 shadow-xs flex justify-between items-center">
          
          {/* Logo & Brand */}
          <div 
            onClick={() => setActiveTab("journey")}
            className="flex items-center gap-3 cursor-pointer text-left group select-none active:scale-95 transition-all duration-200"
            title="Go to Guided Prayer Path"
          >
            <img 
              src={prayerlifeLogo} 
              alt="PrayerLife Logo" 
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full shadow-md object-cover border border-sacred-purple/10 group-hover:scale-105 transition-transform duration-200"
              referrerPolicy="no-referrer"
            />
            <div className="text-left leading-tight">
              <h1 className="text-base font-black tracking-tight text-slate-900 font-display group-hover:text-sacred-purple transition-colors duration-200">
                PrayerLife
              </h1>
              <span className="text-[9px] text-sacred-purple font-bold uppercase tracking-widest hidden sm:inline">
                My Sacred Journal
              </span>
            </div>
          </div>

          {/* Right Area: Streak & Google Sign-In */}
          <div className="flex items-center gap-3 sm:gap-4">
            
            {/* Streak Counter */}
            <div className="flex items-center gap-1.5 p-1.5 px-3 bg-sacred-pink-light/80 rounded-full text-sacred-pink text-xs font-bold border border-sacred-pink/15">
              <Flame className="w-3.5 h-3.5 fill-sacred-pink text-sacred-pink animate-pulse" />
              <span className="font-extrabold font-mono text-slate-900">{profile.streakCount}d</span>
            </div>

            {/* Sign In / Signed in controls */}
            {isUserSignedIn ? (
              <div className="flex items-center gap-2.5 sm:gap-3 bg-white p-1 pl-3 pr-2 rounded-full border border-sacred-purple/20 shadow-xs">
                <div className="text-left hidden md:block leading-tight">
                  <div className="text-xs font-bold text-slate-800 truncate max-w-[200px]">
                    Signed in as {currentUser.email}
                  </div>
                  <div className="text-[8px] text-emerald-600 font-semibold flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" />
                    <span>Your PrayerLife journal is private to your account.</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                  title="Sign out of your Google account"
                >
                  <LogOut className="w-3 h-3 text-slate-500" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSigningIn}
                className="flex items-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-semibold py-1.5 px-3.5 sm:px-4 rounded-full text-xs shadow-md shadow-sacred-purple/15 transition-all duration-200 cursor-pointer disabled:opacity-60"
                title="Sign in with Google to save your prayers to your account"
              >
                {isSigningIn ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <svg className="w-3.5 h-3.5 shrink-0 bg-white rounded-full p-0.5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                )}
                <span>Sign in with Google</span>
              </button>
            )}

            {/* Pathway Quiz Option */}
            <button
              onClick={() => setShowQuizModal(true)}
              className="px-2.5 py-1 text-sacred-purple hover:text-white hover:bg-sacred-purple rounded-lg text-[10px] font-bold border border-sacred-purple/20 transition-colors duration-200 cursor-pointer hidden md:block"
              title="Personalize prayer preferences"
            >
              Pathway Quiz
            </button>
          </div>
        </header>

        {/* Warm Guest Notice Banner */}
        {!isUserSignedIn && (
          <div className="bg-gradient-to-r from-sacred-purple-light to-sacred-pink-light/60 border-b border-sacred-purple/10 px-4 py-2 text-center text-xs text-slate-700 flex items-center justify-center gap-2">
            <Lock className="w-3.5 h-3.5 text-sacred-purple shrink-0" />
            <span>PrayerLife is saved in this browser until you sign in.</span>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="font-bold text-sacred-purple underline hover:text-sacred-pink cursor-pointer ml-1"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {/* CORE NAV TABS */}
        <div className="w-full max-w-7xl mx-auto px-4 md:px-6 pt-5">
          <div className="flex border-b border-sacred-purple/10 text-sm font-semibold overflow-x-auto gap-2 scrollbar-none pb-0.5">
            
            <button
              onClick={() => setActiveTab("journey")}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 shrink-0 cursor-pointer rounded-t-xl ${
                activeTab === "journey"
                  ? "border-sacred-purple text-sacred-purple bg-sacred-purple-light/50"
                  : "border-transparent text-slate-500 hover:text-sacred-purple hover:bg-slate-50/50"
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Guided Prayer Path</span>
            </button>

            <button
              onClick={() => setActiveTab("logs")}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 shrink-0 cursor-pointer rounded-t-xl ${
                activeTab === "logs"
                  ? "border-sacred-purple text-sacred-purple bg-sacred-purple-light/50"
                  : "border-transparent text-slate-500 hover:text-sacred-purple hover:bg-slate-50/50"
              }`}
            >
              <CheckCircle className="w-4 h-4" />
              <span>Prayer Journal &amp; Checklist</span>
            </button>

            <button
              onClick={() => setActiveTab("metrics")}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 shrink-0 cursor-pointer rounded-t-xl ${
                activeTab === "metrics"
                  ? "border-sacred-purple text-sacred-purple bg-sacred-purple-light/50"
                  : "border-transparent text-slate-500 hover:text-sacred-purple hover:bg-slate-50/50"
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>PrayerLife Progress</span>
            </button>

          </div>
        </div>

        {/* CORE VIEWS CONTAINER */}
        <main className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-6 pb-20">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="focus:outline-none"
            >
              
              {activeTab === "journey" && (
                <JourneyTracker
                  profile={profile}
                  totalPrayersLogged={prayers.length}
                  totalAnsweredPrayers={prayers.filter(p => p.isAnswered).length}
                  onRefreshInspiration={handleRefreshInspiration}
                  onCompletePlanStep={handleCompletePlanStep}
                  completedStepsMap={completedStepsMap}
                  onNavigateTab={handleNavigateTab}
                />
              )}

              {activeTab === "logs" && (
                <DailyLog
                  prayers={prayers}
                  userId={profile.uid}
                  onAddPrayer={handleAddPrayer}
                  onToggleAnswered={handleToggleAnswered}
                  onDeletePrayer={handleDeletePrayer}
                  onTriggerAIStat={triggerAIBadge}
                  externalFilter={logFilter}
                  onFilterChange={setLogFilter}
                  autoFocusNewEntry={autoFocusNewEntry}
                  onClearAutoFocus={() => setAutoFocusNewEntry(false)}
                />
              )}

              {activeTab === "metrics" && (
                <Metrics 
                  prayers={prayers} 
                  profile={profile} 
                  onNavigateTab={handleNavigateTab}
                />
              )}

            </motion.div>
          </AnimatePresence>
        </main>

        {/* Step 4 Migration Modal Dialog */}
        <MigrationModal
          isOpen={showMigrationModal}
          onConfirm={handleConfirmMigration}
          onDecline={handleDeclineMigration}
          isMigrating={isMigrating}
        />

        {/* Unauthorized Domain Modal */}
        <UnauthorizedDomainModal
          isOpen={showUnauthorizedDomainModal}
          onClose={() => setShowUnauthorizedDomainModal(false)}
        />

        {/* FOOTER */}
        <footer className="bg-sacred-dark text-slate-400 text-xs py-8 border-t border-sacred-purple/10 mt-12">
          <div className="w-full max-w-7xl mx-auto px-6 text-center space-y-4">
            <div className="flex justify-center items-center gap-2 text-sacred-pink font-bold uppercase tracking-widest text-[10px]">
              <span>🌌 This Divine Mystery Portal</span>
              <span>•</span>
              <span>Your Voice Is Heard</span>
              <span>•</span>
              <span className="text-emerald-400 font-mono">
                {isUserSignedIn ? "Private Account Sync Active" : "Saved in Browser"}
              </span>
            </div>
            
            <p className="max-w-md mx-auto text-[10px] leading-relaxed text-slate-400/80">
              &quot;Your Father hears you, welcomes you, and invites you to draw near with confidence.&quot;
            </p>

            <p className="text-[9px] text-slate-500 font-mono">
              © 2026 This Divine Mystery. All rights reserved. Private &amp; Confidential.
            </p>
          </div>
        </footer>

      </div>
    </AppErrorBoundary>
  );
}
