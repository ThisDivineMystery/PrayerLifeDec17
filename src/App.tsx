import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import prayerlifeLogo from "./assets/images/tdm_logo_1782150152228.jpg";
import { 
  Sparkles, 
  Flame, 
  ShieldCheck, 
  BookOpen, 
  Calendar, 
  Heart, 
  LogOut, 
  Award, 
  CheckCircle,
  HelpCircle
} from "lucide-react";
import { 
  dataService, 
  UserProfile, 
  PrayerEntry, 
  isRealConfig
} from "./firebase";
import { Onboarding } from "./components/Onboarding";
import { DailyLog } from "./components/DailyLog";
import { JourneyTracker } from "./components/JourneyTracker";
import { Metrics } from "./components/Metrics";
import { TRUTH_CARDS } from "./data/truthCards";

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [prayers, setPrayers] = useState<PrayerEntry[]>([]);
  const [activeTab, setActiveTab] = useState<"journey" | "logs" | "metrics">("journey");
  const [logFilter, setLogFilter] = useState<"all" | "active" | "answered">("all");
  const [autoFocusNewEntry, setAutoFocusNewEntry] = useState(false);
  
  const [loading, setLoading] = useState(true);
  const [completedStepsMap, setCompletedStepsMap] = useState<Record<number, boolean>>({});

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

  // Fetch initial profile
  useEffect(() => {
    async function init() {
      try {
        const { profile: userProfile } = await dataService.mockLogin();
        setProfile(userProfile);
        
        // Load data
        const prayerLogs = await dataService.getPrayers(userProfile.uid);
        setPrayers(prayerLogs);
      } catch (err) {
        console.error("Initiation error:", err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // Save profile helper whenever modified
  const updateProfileAndSave = async (updated: UserProfile) => {
    setProfile(updated);
    await dataService.saveProfile(updated);
  };

  // On onboarding submit
  const handleOnboardingComplete = async (preferences: {
    displayName: string;
    reminderTime: string;
    focusAreas: string[];
    planType: string;
  }) => {
    if (!profile) return;

    const updatedProfile: UserProfile = {
      ...profile,
      displayName: preferences.displayName,
      streakCount: Math.max(1, profile.streakCount), // start streak!
      lastPrayerDate: new Date().toISOString().split("T")[0],
      prayerPreferences: {
        reminderTime: preferences.reminderTime,
        focusAreas: preferences.focusAreas,
        isPlanQuizCompleted: true,
        planType: preferences.planType
      },
      unlockedBadges: [...(profile.unlockedBadges || []), "first_prayer"]
    };

    await updateProfileAndSave(updatedProfile);
  };

  // Add a prayer entry
  const handleAddPrayer = async (title: string, content: string, isShared: boolean, aiSuggestions?: string) => {
    if (!profile) return;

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
    setPrayers((prev) => [added, ...prev]);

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
    if (!profile) return;

    const updatedPrayer = {
      ...prayer,
      isAnswered: !prayer.isAnswered,
      answeredAt: !prayer.isAnswered ? new Date().toISOString() : null
    };

    await dataService.updatePrayer(updatedPrayer);
    
    // Update local state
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

    // Level progression recalculation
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
    await dataService.deletePrayer(id);
    setPrayers((prev) => prev.filter((p) => p.id !== id));
  };



  // Handle plan steps checkboxes local tracking
  const handleCompletePlanStep = (stepIdx: number) => {
    setCompletedStepsMap((prev) => ({
      ...prev,
      [stepIdx]: !prev[stepIdx]
    }));
  };

  // Inspiration handler using 30 curated cards
  const handleRefreshInspiration = async (focusArea: string): Promise<{ quote: string; verse: string; prayerFocus?: string; theme?: string }> => {
    try {
      const res = await fetch("/api/inspiration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userVibe: focusArea })
      });
      return await res.json();
    } catch {
      const fallback = TRUTH_CARDS[Math.floor(Math.random() * TRUTH_CARDS.length)];
      return {
        quote: fallback.quote,
        verse: fallback.verse,
        prayerFocus: fallback.prayerFocus,
        theme: fallback.theme
      };
    }
  };

  const triggerAIBadge = async () => {
    if (!profile) return;
    let updatedBadges = [...(profile.unlockedBadges || [])];
    if (!updatedBadges.includes("ai_focused")) {
      updatedBadges.push("ai_focused");
      await updateProfileAndSave({ ...profile, unlockedBadges: updatedBadges });
    }
  };

  // LOADING SCREEN
  if (loading) {
    return (
      <div className="min-h-screen bg-sacred-dark flex items-center justify-center text-white p-6">
        <div className="space-y-4 text-center">
          <div className="w-12 h-12 rounded-full border-4 border-sacred-pink border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-bold text-sacred-pink uppercase tracking-widest animate-pulse font-mono">
            Reading Book of Remembrance...
          </p>
        </div>
      </div>
    );
  }

  // REDIRECT TO ONBOARDING IF NOT DONE
  if (profile && !profile.prayerPreferences?.isPlanQuizCompleted) {
    return (
      <Onboarding 
        onComplete={handleOnboardingComplete} 
        onCancel={async (skipName) => {
          const updatedProfile: UserProfile = {
            ...profile,
            displayName: skipName?.trim() || profile.displayName || "Devoted Seeker",
            prayerPreferences: {
              reminderTime: profile.prayerPreferences?.reminderTime || "08:00",
              focusAreas: profile.prayerPreferences?.focusAreas || [],
              planType: profile.prayerPreferences?.planType || "Healing & Grace Plan",
              isPlanQuizCompleted: true
            }
          };
          await updateProfileAndSave(updatedProfile);
        }}
        userEmail={profile.email} 
      />
    );
  }

  return (
    <div className="min-h-screen sacred-bg text-slate-800 flex flex-col justify-between font-sans">
      {/* TOP NAVIGATION HEADBAR */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-sacred-purple/5 py-3 px-6 shadow-sm flex justify-between items-center">
        <button 
          type="button"
          onClick={async () => {
            if (profile) {
              const updatedProfile: UserProfile = {
                ...profile,
                prayerPreferences: {
                  reminderTime: profile.prayerPreferences?.reminderTime || "08:00",
                  focusAreas: profile.prayerPreferences?.focusAreas || [],
                  planType: profile.prayerPreferences?.planType || "Generative Healing Plan",
                  isPlanQuizCompleted: false
                }
              };
              await updateProfileAndSave(updatedProfile);
            }
          }}
          className="flex items-center gap-3 cursor-pointer text-left focus:outline-none group bg-transparent border-none p-0 outline-none select-none active:scale-95 transition-all duration-200"
          title="Go back to Welcome Homepage"
        >
          <img 
            src={prayerlifeLogo} 
            alt="PrayerLife Logo" 
            className="w-11 h-11 rounded-full shadow-md object-cover border border-sacred-purple/10 group-hover:scale-105 transition-transform duration-200"
            referrerPolicy="no-referrer"
          />
          <div className="text-left leading-tight">
            <h1 className="text-base font-black tracking-tight text-slate-900 font-display group-hover:text-sacred-purple transition-colors duration-200">PrayerLife</h1>
            <span className="text-[9px] text-sacred-purple font-bold uppercase tracking-widest">
              My PrayerLife Dashboard
            </span>
          </div>
        </button>

        {/* Profile Info / Heat Streaks */}
        <div className="flex items-center gap-6">
          <div className="hidden sm:flex items-center gap-2 text-xs font-bold">
            <div className="p-1.5 px-3 bg-sacred-pink-light/80 rounded-full text-sacred-pink flex items-center gap-1.5 border border-sacred-pink/15">
              <Flame className="w-4 h-4 fill-sacred-pink text-sacred-pink animate-pulse" />
              <span>Streak: <strong className="font-extrabold font-mono text-slate-950">{profile?.streakCount || 0}d</strong></span>
            </div>
            
            <div className="p-1.5 px-3 bg-sacred-purple-light/80 border border-sacred-purple/15 rounded-full text-sacred-purple">
              🛡️ {profile?.level}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right leading-none hidden md:block">
              <div className="text-xs font-bold text-slate-800">{profile?.displayName}</div>
              <span className="text-[8px] font-mono text-slate-400">{profile?.email}</span>
            </div>

            {/* Simple user settings / reset onboarding as debug flow if wanted */}
            <button
              onClick={async () => {
                if (profile) {
                  const reset = {
                    ...profile,
                    prayerPreferences: {
                      reminderTime: profile.prayerPreferences?.reminderTime || "08:00",
                      focusAreas: profile.prayerPreferences?.focusAreas || [],
                      planType: profile.prayerPreferences?.planType || "Generative Healing Plan",
                      isPlanQuizCompleted: false
                    }
                  };
                  await updateProfileAndSave(reset);
                }
              }}
              className="px-3 py-1.5 text-sacred-purple hover:text-white hover:bg-sacred-purple rounded-lg text-[10px] font-bold border border-sacred-purple/20 transition-colors duration-200 cursor-pointer"
              title="Re-run assessment quiz"
            >
              Take Quiz
            </button>
          </div>
        </div>
      </header>

      {/* CORE NAV BAR TABS */}
      <div className="w-full max-w-7xl mx-auto px-4 md:px-6 pt-6">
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
            <span>Prayer Journal & Checklist</span>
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
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="focus:outline-none"
          >
            
            {activeTab === "journey" && profile && (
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

            {activeTab === "logs" && profile && (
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

            {activeTab === "metrics" && profile && (
              <Metrics 
                prayers={prayers} 
                profile={profile} 
                onNavigateTab={handleNavigateTab}
              />
            )}


          </motion.div>
        </AnimatePresence>
      </main>

      {/* FOOTER */}
      <footer className="bg-sacred-dark text-slate-400 text-xs py-8 border-t border-sacred-purple/10 mt-12">
        <div className="w-full max-w-7xl mx-auto px-6 text-center space-y-4">
          <div className="flex justify-center items-center gap-1.5 text-sacred-pink font-bold uppercase tracking-widest text-[10px]">
            <span>🌌 This Divine Mystery Portal</span>
            <span>•</span>
            <span>Your Voice Is Heard</span>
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
  );
}
