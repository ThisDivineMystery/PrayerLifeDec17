import React, { useState, useEffect, Component, ErrorInfo, ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import prayerlifeLogo from "./assets/images/tdm_logo_1782150152228.jpg";
import { 
  Sparkles, 
  Flame, 
  BookOpen, 
  Calendar, 
  CheckCircle,
  CloudCheck,
  Cloud,
  CheckCircle2,
  RefreshCw,
  LogOut,
  RotateCcw
} from "lucide-react";
import { 
  dataService, 
  UserProfile, 
  PrayerEntry, 
  DEFAULT_PROFILE 
} from "./firebase";
import { Onboarding } from "./components/Onboarding";
import { DailyLog } from "./components/DailyLog";
import { JourneyTracker } from "./components/JourneyTracker";
import { Metrics } from "./components/Metrics";
import { AccountModal } from "./components/AccountModal";
import { TRUTH_CARDS } from "./data/truthCards";

// Resilient UI Error Boundary
interface ErrorBoundaryProps {
  children: React.ReactNode;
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

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn("[AppErrorBoundary Caught]", error, errorInfo);
  }

  render() {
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
              We encountered a brief display transition. Click below to instantly restore your PrayerLife view.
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
  // Always initialize profile with a robust default so components NEVER render blank!
  const [profile, setProfile] = useState<UserProfile>(() => {
    return DEFAULT_PROFILE("local-warrior-id", "daughter@faith.com", "Daughter of Grace");
  });

  const [prayers, setPrayers] = useState<PrayerEntry[]>([]);
  const [activeTab, setActiveTab] = useState<"journey" | "logs" | "metrics">("journey");
  const [logFilter, setLogFilter] = useState<"all" | "active" | "answered">("all");
  const [autoFocusNewEntry, setAutoFocusNewEntry] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isGoogleSignedIn, setIsGoogleSignedIn] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [authNotification, setAuthNotification] = useState<string | null>(null);
  const [completedStepsMap, setCompletedStepsMap] = useState<Record<number, boolean>>({ 0: true });

  const handleNavigateTab = (
    tab: "journey" | "logs" | "metrics",
    filter?: "all" | "active" | "answered",
    focusNewEntry?: boolean
  ) => {
    setActiveTab(tab);
    if (filter) {
      setLogFilter(filter);
    }
    if (focusNewEntry) {
      setAutoFocusNewEntry(true);
    }
  };

  // Synchronize Auth state & load user prayers & profile
  useEffect(() => {
    let unsubscribePrayers: (() => void) | null = null;

    const unsubscribeAuth = dataService.onAuthChange(async (firebaseUser) => {
      try {
        if (firebaseUser && !firebaseUser.isAnonymous) {
          // Logged in with real Google Account
          setIsGoogleSignedIn(true);
          const userProfile = await dataService.getOrCreateProfile(
            firebaseUser.uid,
            firebaseUser.email || "",
            firebaseUser.displayName || "Daughter of Grace",
            firebaseUser.photoURL || undefined
          );
          setProfile(userProfile);

          // Restore completed steps
          if (userProfile.prayerPreferences?.completedSteps) {
            const stepsMap: Record<number, boolean> = {};
            userProfile.prayerPreferences.completedSteps.forEach((idx) => {
              stepsMap[idx] = true;
            });
            setCompletedStepsMap(stepsMap);
          }

          // Subscribe to real-time prayers
          if (unsubscribePrayers) unsubscribePrayers();
          unsubscribePrayers = dataService.subscribeToPrayers(
            firebaseUser.uid,
            (remotePrayers) => {
              if (remotePrayers && remotePrayers.length > 0) {
                setPrayers(remotePrayers);
              }
            }
          );
        } else {
          // Guest mode (instant local profile)
          setIsGoogleSignedIn(false);
          const { profile: guestProfile } = await dataService.mockLogin();
          setProfile(guestProfile);

          if (guestProfile.prayerPreferences?.completedSteps) {
            const stepsMap: Record<number, boolean> = {};
            guestProfile.prayerPreferences.completedSteps.forEach((idx) => {
              stepsMap[idx] = true;
            });
            setCompletedStepsMap(stepsMap);
          }

          const localPrayers = await dataService.getPrayers(guestProfile.uid);
          setPrayers(localPrayers);
        }
      } catch (err) {
        console.warn("Auth initialization note:", err);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribePrayers) unsubscribePrayers();
    };
  }, []);

  // Save profile helper whenever modified
  const updateProfileAndSave = async (updated: UserProfile) => {
    setProfile(updated);
    await dataService.saveProfile(updated);
  };

  // Google Sign-In Trigger
  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      const { user, profile: newProfile } = await dataService.loginWithGoogle();
      setIsGoogleSignedIn(true);
      setProfile(newProfile);

      // Load prayers for user
      const userPrayers = await dataService.getPrayers(user.uid);
      setPrayers(userPrayers);

      setShowQuizModal(false);
      setAuthNotification(`Signed in as ${user.email}! Prayers & progress are now synced to your Google account.`);
      setTimeout(() => setAuthNotification(null), 5000);
    } catch (err: any) {
      console.warn("Google sign-in completed or dismissed:", err);
      if (err?.code === "auth/popup-blocked") {
        setAuthNotification("Sign-in popup was blocked. Please allow popups for this site and try again.");
      } else if (err?.code === "auth/popup-closed-by-user") {
        setAuthNotification("Sign-in window was closed. Your progress remains safely stored in this browser!");
      } else {
        setAuthNotification("Signed in locally. All entries are preserved on this device!");
      }
      setTimeout(() => setAuthNotification(null), 5000);
    } finally {
      setIsSigningIn(false);
    }
  };

  // Sign out handler
  const handleSignOut = async () => {
    try {
      await dataService.logout();
      setIsGoogleSignedIn(false);
      const { profile: guestProfile } = await dataService.mockLogin();
      setProfile(guestProfile);
      const guestPrayers = await dataService.getPrayers(guestProfile.uid);
      setPrayers(guestPrayers);
      setAuthNotification("Signed out. Currently using local guest mode.");
      setTimeout(() => setAuthNotification(null), 4000);
    } catch (err) {
      console.warn("Sign out note:", err);
    }
  };

  // On onboarding or quiz submit
  const handleOnboardingComplete = async (preferences: {
    displayName: string;
    reminderTime: string;
    focusAreas: string[];
    planType: string;
  }) => {
    const updatedProfile: UserProfile = {
      ...profile,
      displayName: preferences.displayName || profile.displayName || "Daughter of Grace",
      streakCount: Math.max(1, profile.streakCount),
      lastPrayerDate: new Date().toISOString().split("T")[0],
      prayerPreferences: {
        ...profile.prayerPreferences,
        reminderTime: preferences.reminderTime,
        focusAreas: preferences.focusAreas,
        isPlanQuizCompleted: true,
        planType: preferences.planType
      },
      unlockedBadges: Array.from(new Set([...(profile.unlockedBadges || []), "first_prayer"]))
    };

    await updateProfileAndSave(updatedProfile);
    setShowQuizModal(false);
  };

  // Add a prayer entry
  const handleAddPrayer = async (title: string, content: string, isShared: boolean, aiSuggestions?: string) => {
    const newPrayerData = {
      userId: profile.uid,
      title,
      content,
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared,
      aiSuggestions
    };

    const added = await dataService.addPrayer(newPrayerData);
    setPrayers((prev) => [added, ...prev.filter(p => p.id !== added.id)]);

    // Handle Streaks & Badge Logic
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

    const totalPrayersCount = prayers.length + 1;
    if (totalPrayersCount >= 10 && !updatedBadges.includes("prayer_10")) {
      updatedBadges.push("prayer_10");
    }

    // Level progression check
    let currentLevel = profile.level;
    const totalPoints = totalPrayersCount + (prayers.filter(p => p.isAnswered).length * 3);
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
  };

  // Toggle answered prayers checklist
  const handleToggleAnswered = async (prayer: PrayerEntry) => {
    const updatedPrayer = {
      ...prayer,
      isAnswered: !prayer.isAnswered,
      answeredAt: !prayer.isAnswered ? new Date().toISOString() : null
    };

    await dataService.updatePrayer(updatedPrayer);
    setPrayers((prev) => prev.map((p) => p.id === prayer.id ? updatedPrayer : p));

    // Evaluate badges
    const newlyAnswered = !prayer.isAnswered;
    let updatedBadges = [...(profile.unlockedBadges || [])];
    
    const answeredCount = prayers.filter(p => p.isAnswered).length + (newlyAnswered ? 1 : -1);

    if (newlyAnswered) {
      if (!updatedBadges.includes("first_answered")) {
        updatedBadges.push("first_answered");
      }
      if (answeredCount >= 5 && !updatedBadges.includes("answered_5")) {
        updatedBadges.push("answered_5");
      }
    }

    let currentLevel = profile.level;
    const totalPoints = prayers.length + (answeredCount * 3);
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

  // Delete prayer
  const handleDeletePrayer = async (id: string) => {
    await dataService.deletePrayer(id, profile.uid);
    setPrayers((prev) => prev.filter((p) => p.id !== id));
  };

  // Handle plan steps checkboxes with persistent saving
  const handleCompletePlanStep = async (stepIdx: number) => {
    const nextState = !completedStepsMap[stepIdx];
    const newMap = {
      ...completedStepsMap,
      [stepIdx]: nextState
    };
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

  // Inspiration handler using curated cards
  const handleRefreshInspiration = async (focusArea: string): Promise<{ quote: string; verse: string; prayerFocus?: string; theme?: string }> => {
    try {
      const res = await fetch("/api/inspiration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userVibe: focusArea })
      });
      if (res.ok) {
        return await res.json();
      }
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

  // IF QUIZ MODAL IS REQUESTED: Show Onboarding
  if (showQuizModal) {
    return (
      <Onboarding 
        onComplete={handleOnboardingComplete} 
        onCancel={(skipName) => {
          if (skipName?.trim()) {
            updateProfileAndSave({ ...profile, displayName: skipName.trim() });
          }
          setShowQuizModal(false);
        }}
        userEmail={profile.email} 
        userPhotoURL={profile.photoURL}
        isGoogleSignedIn={isGoogleSignedIn}
        onGoogleSignIn={handleGoogleSignIn}
        isSigningIn={isSigningIn}
        initialName={profile.displayName}
      />
    );
  }

  return (
    <AppErrorBoundary>
      <div className="min-h-screen sacred-bg text-slate-800 flex flex-col justify-between font-sans">
        
        {/* FLOATING AUTH NOTIFICATION TOAST */}
        <AnimatePresence>
          {authNotification && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900/95 text-white text-xs font-medium shadow-2xl flex items-center gap-2 border border-slate-700/80 backdrop-blur-md max-w-md text-center"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{authNotification}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TOP NAVIGATION HEADBAR */}
        <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-sacred-purple/10 py-2.5 px-4 sm:px-6 shadow-sm flex justify-between items-center">
          
          {/* Brand Logo & Name */}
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

          {/* Right Section: Streak & Google Account Authentication */}
          <div className="flex items-center gap-3 sm:gap-4">
            
            {/* Streak indicator */}
            <div className="flex items-center gap-1.5 p-1.5 px-3 bg-sacred-pink-light/80 rounded-full text-sacred-pink text-xs font-bold border border-sacred-pink/15 shadow-xs">
              <Flame className="w-3.5 h-3.5 fill-sacred-pink text-sacred-pink animate-pulse" />
              <span className="font-extrabold font-mono text-slate-900">{profile.streakCount}d</span>
            </div>

            {/* Account status: Google Sign In or Signed In Account */}
            {isGoogleSignedIn ? (
              <button
                type="button"
                onClick={() => setIsAccountModalOpen(true)}
                className="flex items-center gap-2 p-1 pl-2 pr-3 rounded-full bg-white hover:bg-sacred-purple-light/50 border border-sacred-purple/20 transition-all duration-200 cursor-pointer shadow-sm group"
                title="View Google Account details & Cloud Sync"
              >
                {profile.photoURL ? (
                  <img 
                    src={profile.photoURL} 
                    alt={profile.displayName} 
                    className="w-7 h-7 rounded-full object-cover border border-emerald-500/30"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center">
                    {profile.displayName?.charAt(0).toUpperCase() || "G"}
                  </div>
                )}
                <div className="text-left hidden md:block leading-none">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    <span>{profile.displayName}</span>
                    <CloudCheck className="w-3 h-3 text-emerald-500" />
                  </div>
                  <span className="text-[8px] text-emerald-600 font-semibold uppercase tracking-wider">
                    Cloud Saved
                  </span>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSigningIn}
                className="flex items-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-semibold py-1.5 px-3 sm:px-4 rounded-full text-xs shadow-md shadow-sacred-purple/15 transition-all duration-200 cursor-pointer disabled:opacity-60"
                title="Sign in with your Google / Gmail account to hold progress permanently"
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
                <span className="hidden sm:inline">Sign in to Save</span>
                <span className="sm:hidden">Sign In</span>
              </button>
            )}

            {/* Pathway Quiz Option */}
            <button
              onClick={() => setShowQuizModal(true)}
              className="px-2.5 py-1 text-sacred-purple hover:text-white hover:bg-sacred-purple rounded-lg text-[10px] font-bold border border-sacred-purple/20 transition-colors duration-200 cursor-pointer hidden md:block"
              title="Personalize prayer preferences and focus"
            >
              Pathway Quiz
            </button>
          </div>
        </header>

        {/* GUEST BANNER REMINDER IF NOT SIGNED IN */}
        {!isGoogleSignedIn && (
          <div className="bg-gradient-to-r from-sacred-purple-light to-sacred-pink-light/70 border-b border-sacred-purple/10 px-4 py-2 text-center text-xs text-slate-700 flex items-center justify-center gap-2">
            <Cloud className="w-4 h-4 text-sacred-purple shrink-0" />
            <span>
              <strong>Hold your daughter&apos;s progress:</strong> Sign in with a Gmail account to save prayers &amp; streaks in the cloud!
            </span>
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

        {/* CORE NAV BAR TABS - ALWAYS ACCESSIBLE */}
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

        {/* CORE VIEWS CONTAINER - NEVER BLANK */}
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

        {/* ACCOUNT MODAL */}
        <AccountModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          profile={profile}
          isGoogleSignedIn={isGoogleSignedIn}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          isSigningIn={isSigningIn}
          prayersCount={prayers.length}
          answeredPrayersCount={prayers.filter(p => p.isAnswered).length}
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
                {isGoogleSignedIn ? "Cloud Sync Active" : "Local Mode"}
              </span>
            </div>
            
            <p className="max-w-md mx-auto text-[10px] leading-relaxed text-slate-400/80">
              &quot;Your Father hears you, welcomes you, and invites you to draw near with confidence.&quot;
            </p>

            <p className="text-[9px] text-slate-500 font-mono">
              © 2026 This Divine Mystery. All rights reserved. Crafted for spiritual breakthroughs.
            </p>
          </div>
        </footer>

      </div>
    </AppErrorBoundary>
  );
}
