import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Award, Flame, Sparkles, BookOpen, Clock, Heart, Play, RefreshCw, Send, Check, ArrowRight, X, Shield, Lock } from "lucide-react";
import { UserProfile } from "../firebase";
import { GAME_BADGES, Badge } from "../utils/prayerHelpers";
import { TRUTH_CARDS } from "../data/truthCards";

interface JourneyTrackerProps {
  profile: UserProfile;
  totalPrayersLogged: number;
  totalAnsweredPrayers: number;
  onRefreshInspiration: (focusArea: string) => Promise<{ quote: string; verse: string }>;
  onCompletePlanStep: (stepIdx: number) => void;
  completedStepsMap: Record<number, boolean>;
  onNavigateTab?: (tab: "journey" | "logs" | "metrics", filter?: "all" | "active" | "answered", focusNewEntry?: boolean) => void;
}

export function JourneyTracker({
  profile,
  totalPrayersLogged,
  totalAnsweredPrayers,
  onRefreshInspiration,
  onCompletePlanStep,
  completedStepsMap,
  onNavigateTab
}: JourneyTrackerProps) {
  // Local state for 30 Truth to Stand On cards with non-repeating cycle
  const [currentCardIndex, setCurrentCardIndex] = useState(() => {
    return Math.floor(Math.random() * TRUTH_CARDS.length);
  });
  const [unseenIndices, setUnseenIndices] = useState<number[]>(() => {
    const all = Array.from({ length: TRUTH_CARDS.length }, (_, i) => i);
    return all.filter((i) => i !== currentCardIndex);
  });
  const [loadingInp, setLoadingInp] = useState(false);

  const currentCard = TRUTH_CARDS[currentCardIndex] || TRUTH_CARDS[0];

  const fetchFreshInspiration = async () => {
    setLoadingInp(true);
    try {
      let pool = [...unseenIndices];
      if (pool.length === 0) {
        // All 30 cards seen; replenish pool with all indices except current
        pool = Array.from({ length: TRUTH_CARDS.length }, (_, i) => i).filter((idx) => idx !== currentCardIndex);
      }
      const randomPos = Math.floor(Math.random() * pool.length);
      const nextIndex = pool[randomPos];
      pool.splice(randomPos, 1);

      setUnseenIndices(pool);
      setCurrentCardIndex(nextIndex);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoadingInp(false);
    }
  };

  const [selectedBadgeModal, setSelectedBadgeModal] = useState<Badge | null>(null);
  const [showLevelModal, setShowLevelModal] = useState(false);

  // Level thresholds
  const levelNamesList = ["PrayerLife Foundation", "Steady Prayer", "Faith Builder", "Prayer Warrior"];
  const currentLevelIdx = levelNamesList.indexOf(profile.level) !== -1 
    ? levelNamesList.indexOf(profile.level) 
    : 0;

  const totalPoints = totalPrayersLogged + (totalAnsweredPrayers * 3);
  const nextLevelThreshold = (currentLevelIdx + 1) * 15;
  const prevLevelThreshold = currentLevelIdx * 15;
  const levelProgressPercent = Math.min(
    100,
    Math.max(0, ((totalPoints - prevLevelThreshold) / (nextLevelThreshold - prevLevelThreshold)) * 100)
  );

  // Safe checks for badges
  const isBadgeUnlocked = (badgeId: string): boolean => {
    if (profile.unlockedBadges?.includes(badgeId)) return true;
    
    // Automatically evaluate on-the-fly for real-time gratification
    if (badgeId === "first_prayer" && totalPrayersLogged >= 1) return true;
    if (badgeId === "streak_3" && profile.streakCount >= 3) return true;
    if (badgeId === "prayer_10" && totalPrayersLogged >= 10) return true;
    if (badgeId === "first_answered" && totalAnsweredPrayers >= 1) return true;
    if (badgeId === "answered_5" && totalAnsweredPrayers >= 5) return true;
    if (badgeId === "first_shared" && profile.unlockedBadges?.includes("first_shared")) return true;
    if (badgeId === "ai_focused" && profile.unlockedBadges?.includes("ai_focused")) return true;
    
    return false;
  };

  // Steps matching users plan
  const planSteps = [
    { title: "Pray from Your Position in Christ", desc: "Speak one Scripture aloud and thank God for what is true in Christ.", duration: "2m" },
    { title: "Ask with Clarity", desc: "Write one specific prayer request with faith and honesty.", duration: "5m" },
    { title: "Pray for Someone Else", desc: "Lift up one person and bless them in prayer today.", duration: "3m" },
    { title: "Remember His Faithfulness", desc: "Record one answered prayer, provision, or evidence of grace.", duration: "1m" },
    { title: "Evening Release", desc: "Release today’s cares to the Lord before you rest.", duration: "3m" }
  ];

  return (
    <div className="space-y-8 relative text-left">
      
      {/* HEADER STATS SLATE */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Streak Board (4 cols) - Interactive */}
        <div className="md:col-span-4 bg-gradient-to-br from-sacred-purple to-sacred-pink rounded-3xl p-6 text-white flex flex-col justify-between shadow-xl relative overflow-hidden">
          <div className="absolute right-[-20px] bottom-[-20px] opacity-10 text-9xl">🔥</div>
          
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider bg-white/10 px-2.5 py-1 rounded-full text-white">
                DAILY PRAYER RHYTHM
              </span>
              <h3 className="text-xl font-bold font-display leading-tight">My PrayerLife Rhythm</h3>
            </div>
            <div className="p-2 bg-white/15 rounded-full">
              <Flame className="w-6 h-6 text-white fill-white" />
            </div>
          </div>

          <div className="my-4">
            <span className="text-6xl font-extrabold font-mono tracking-tight">{profile.streakCount}</span>
            <span className="text-xs font-bold uppercase ml-2 text-white/80">Days Continuous</span>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-medium text-white/90 leading-relaxed italic">
              &quot;Your Father hears you, welcomes you, and invites you to draw near with confidence.&quot;
            </p>
            <button
              onClick={() => onNavigateTab?.("logs", "all", true)}
              className="w-full py-2 px-3 bg-white/20 hover:bg-white/30 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-white/20"
            >
              <span>+ Record Daily Prayer Entry</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Level advancements (8 cols) - Interactive */}
        <div className="md:col-span-8 bg-white rounded-3xl p-6 border border-sacred-purple/10 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex justify-between items-center">
            <div className="space-y-1">
              <span className="text-[10px] text-sacred-purple font-extrabold tracking-wider uppercase bg-sacred-purple/10 px-2.5 py-0.5 rounded-full inline-block">
                Growing in Prayer
              </span>
              <h1 className="text-2xl font-bold text-slate-900 font-display">{profile.level}</h1>
            </div>
            
            <div className="text-right flex flex-col items-end gap-1">
              <div className="text-xs text-slate-400">
                PrayerLife Progress: <span className="text-lg font-bold text-sacred-purple font-mono bg-sacred-purple/5 px-2 rounded-lg">{totalPoints} Pts</span>
              </div>
              <button
                onClick={() => setShowLevelModal(true)}
                className="text-[11px] font-bold text-sacred-purple hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View Level Road</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Progress state bars */}
          <button
            type="button"
            onClick={() => setShowLevelModal(true)}
            className="space-y-2 text-left w-full group cursor-pointer focus:outline-none"
            title="Click to view all PrayerLife Level milestones"
          >
            <div className="flex justify-between text-[11px] font-semibold text-slate-600">
              <span className="group-hover:text-sacred-purple transition-colors">{profile.level}</span>
              <span className="text-sacred-purple font-bold">Next Milestone: {levelNamesList[currentLevelIdx + 1] || "Steady Prayer"}</span>
            </div>
            <div className="w-full bg-slate-100/70 h-3.5 rounded-full overflow-hidden p-0.5 border border-slate-200/50 group-hover:border-sacred-purple/30 transition-colors">
              <div 
                style={{ width: `${levelProgressPercent}%` }}
                className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-sacred-purple to-sacred-pink"
              />
            </div>
            <div className="flex justify-between text-[9px] text-slate-400 font-mono">
              <span>{prevLevelThreshold} Pts</span>
              <span className="text-sacred-purple font-semibold">Keep practicing. Your next PrayerLife milestone is ahead.</span>
              <span>{nextLevelThreshold} Pts</span>
            </div>
          </button>

          <div className="pt-2 border-t border-slate-100 flex justify-between text-xs text-slate-500 font-medium">
            <button
              onClick={() => onNavigateTab?.("logs", "all")}
              className="hover:text-sacred-purple transition-colors cursor-pointer"
            >
              📚 Prayer Entries: <strong className="text-slate-800">{totalPrayersLogged}</strong>
            </button>
            <button
              onClick={() => onNavigateTab?.("logs", "answered")}
              className="hover:text-sacred-pink transition-colors cursor-pointer"
            >
              🏆 Stories of Faithfulness: <strong className="text-slate-800">{totalAnsweredPrayers}</strong>
            </button>
          </div>
        </div>

      </div>

      {/* CORE JOURNEY SECTIONS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        
        {/* PLAN CHECKLIST SECTION */}
        <div className="bg-white rounded-3xl p-6 border border-sacred-purple/10 shadow-sm space-y-4">
          <div className="space-y-1">
            <span className="text-[10px] text-sacred-pink font-extrabold uppercase tracking-wide">
              {profile.prayerPreferences?.planType === "The Audacious Prayer Warrior Plan" 
                ? "Your Daily Prayer Path" 
                : (profile.prayerPreferences?.planType || "Your Daily Prayer Path")}
            </span>
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-800">Today’s PrayerLife Steps</h3>
              <span className="text-[10px] text-slate-400">Reset Every 24h</span>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {planSteps.map((step, idx) => {
              const isDone = completedStepsMap[idx] === true;
              return (
                <div
                  key={idx}
                  onClick={() => onCompletePlanStep(idx)}
                  className={`flex items-start gap-4 p-3 rounded-xl border transition-all cursor-pointer group ${
                    isDone 
                      ? "bg-slate-50/60 border-slate-150 text-slate-400" 
                      : "bg-white border-sacred-purple/10 hover:border-sacred-purple/30 hover:shadow-sm text-slate-700"
                  }`}
                  title={isDone ? "Click to mark step uncompleted" : "Click to mark step completed"}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCompletePlanStep(idx);
                    }}
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      isDone ? "bg-sacred-purple text-white border-transparent" : "border border-slate-300 group-hover:border-sacred-purple"
                    }`}
                  >
                    {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>
                  <div className="flex-1 space-y-0.5 text-left">
                    <div className="flex justify-between items-center">
                      <span className={`text-xs font-bold ${isDone ? "line-through text-slate-450" : "text-slate-850 group-hover:text-sacred-purple transition-colors"}`}>
                        {step.title}
                      </span>
                      <span className="text-[9px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-400 font-semibold">
                        {step.duration}
                      </span>
                    </div>
                    <p className={`text-[10px] leading-snug ${isDone ? "text-slate-350 line-through" : "text-slate-500"}`}>
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* DAILY INSPIRATION CARD */}
        <div className="bg-sacred-dark border border-sacred-purple/20 rounded-3xl p-6 shadow-xl text-white space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sacred-pink font-extrabold uppercase tracking-widest flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 fill-sacred-pink text-sacred-pink" />
                <span>TRUTH TO STAND ON</span>
              </span>
              {currentCard.theme && (
                <span className="text-[10px] text-sacred-pink/90 font-mono font-semibold bg-white/10 px-2.5 py-0.5 rounded-full border border-sacred-pink/20">
                  {currentCard.theme}
                </span>
              )}
            </div>
            
            <button
              onClick={fetchFreshInspiration}
              disabled={loadingInp}
              className="text-slate-400 hover:text-white transition flex items-center gap-1 text-[10px] uppercase font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loadingInp ? "animate-spin" : ""}`} />
              <span>Refresh Encouragement</span>
            </button>
          </div>

          <div className="space-y-4">
            {/* TRUTH TO STAND ON */}
            <blockquote className="text-base font-serif font-medium leading-relaxed text-slate-100 italic bg-white/5 p-4 rounded-2xl border-l-[3px] border-sacred-pink">
              &quot;{currentCard.quote}&quot;
            </blockquote>

            {/* SCRIPTURE */}
            <div className="flex gap-2 items-start text-xs text-sacred-pink font-semibold font-mono">
              <BookOpen className="w-4 h-4 text-sacred-pink shrink-0 mt-0.5" />
              <span className="leading-relaxed">{currentCard.verse}</span>
            </div>
          </div>

          {/* PRAYER FOCUS */}
          <div className="text-xs text-slate-300/90 leading-relaxed border-t border-white/10 pt-3 italic">
            <strong className="text-sacred-pink font-bold not-italic mr-1.5">Prayer Focus:</strong>
            {currentCard.prayerFocus}
          </div>
        </div>
      </div>

      {/* BADGES REWARDS WALL - INTERACTIVE BUTTONS */}
      <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-md space-y-6 text-left">
        <div className="space-y-1">
          <span className="text-[10px] text-sacred-purple font-extrabold tracking-wider uppercase bg-sacred-purple/10 px-2.5 py-0.5 rounded-full inline-block">
            PrayerLife Milestones
          </span>
          <h3 className="text-lg font-bold text-slate-800">Milestones in My Prayer Journey</h3>
          <p className="text-xs text-slate-500">
            Click any milestone badge to view your progress, details, and requirements.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {GAME_BADGES.map((badge) => {
            const unlocked = isBadgeUnlocked(badge.id);

            return (
              <button
                type="button"
                key={badge.id}
                onClick={() => setSelectedBadgeModal(badge)}
                className={`relative rounded-2xl p-4 border text-left transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-sacred-purple/20 ${
                  unlocked 
                    ? `border-slate-200 bg-gradient-to-br from-slate-50 to-white shadow-sm hover:shadow-md hover:border-sacred-purple/30 ring-1 ring-slate-100` 
                    : "border-slate-100 bg-slate-50/40 opacity-70 hover:opacity-100 hover:border-slate-200"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className={`p-2.5 rounded-xl text-2xl shrink-0 ${
                    unlocked 
                      ? `bg-gradient-to-br ${badge.color} text-white shadow-md shadow-orange-50` 
                      : "bg-slate-100 text-slate-400 grayscale"
                  }`}>
                    {badge.icon}
                  </div>

                  <div className="space-y-1">
                    <h4 className={`text-xs font-bold leading-tight ${unlocked ? "text-slate-850" : "text-slate-600"}`}>
                      {badge.name}
                    </h4>
                    <p className="text-[10px] text-slate-400 leading-snug line-clamp-2">
                      {badge.description}
                    </p>
                    <div className="text-[8px] font-extrabold uppercase mt-1 tracking-wide text-slate-400 font-mono">
                      Req: {badge.requirement}
                    </div>
                  </div>
                </div>

                {!unlocked ? (
                  <div className="absolute right-3.5 top-3.5 bg-slate-200/80 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5 text-slate-500" />
                    <span className="text-[9px] font-bold text-slate-600">LOCKED</span>
                  </div>
                ) : (
                  <div className="absolute right-3.5 top-3.5 bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-md flex items-center gap-1 font-bold text-[8px]">
                    <Check className="w-2.5 h-2.5" />
                    <span>UNLOCKED</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* INTERACTIVE MODALS FOR BADGES AND LEVELS */}
      <AnimatePresence>
        {selectedBadgeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full border border-sacred-purple/20 shadow-2xl space-y-4 text-left relative"
            >
              <button
                onClick={() => setSelectedBadgeModal(null)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3">
                <div className={`p-3 rounded-2xl text-3xl bg-gradient-to-br ${selectedBadgeModal.color} text-white shadow-md`}>
                  {selectedBadgeModal.icon}
                </div>
                <div>
                  <span className="text-[9px] font-extrabold uppercase text-sacred-purple tracking-wider">
                    PRAYERLIFE MILESTONE
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 font-display">{selectedBadgeModal.name}</h3>
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">REQUIREMENT</div>
                <p className="text-xs font-bold text-slate-800">{selectedBadgeModal.requirement}</p>
                <p className="text-xs text-slate-500 pt-1 leading-relaxed">{selectedBadgeModal.description}</p>
              </div>

              <div className="flex justify-between items-center text-xs pt-1">
                <span className="text-slate-500">Status:</span>
                {isBadgeUnlocked(selectedBadgeModal.id) ? (
                  <span className="text-emerald-600 font-bold bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Unlocked & Celebrated</span>
                  </span>
                ) : (
                  <span className="text-slate-500 font-bold bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" />
                    <span>In Progress</span>
                  </span>
                )}
              </div>

              <div className="pt-2">
                <button
                  onClick={() => {
                    setSelectedBadgeModal(null);
                    onNavigateTab?.("logs", "all", true);
                  }}
                  className="w-full py-2.5 px-4 bg-sacred-purple text-white text-xs font-bold rounded-xl hover:bg-sacred-purple/90 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Work Toward Milestone in Journal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showLevelModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-3xl p-6 max-w-md w-full border border-sacred-purple/20 shadow-2xl space-y-5 text-left relative"
            >
              <button
                onClick={() => setShowLevelModal(false)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3">
                <div className="p-3 bg-sacred-purple/10 text-sacred-purple rounded-2xl">
                  <Shield className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-sacred-purple tracking-wider">
                    PRAYERLIFE PROGRESS ROAD
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 font-display">Prayer Milestones</h3>
                </div>
              </div>

              <div className="space-y-3">
                {levelNamesList.map((lvlName, idx) => {
                  const reqPts = idx * 15;
                  const isCurrent = profile.level === lvlName;
                  const isPassed = totalPoints >= reqPts;

                  return (
                    <div
                      key={lvlName}
                      className={`p-3 rounded-2xl border flex items-center justify-between ${
                        isCurrent
                          ? "bg-sacred-purple-light/60 border-sacred-purple/40 text-sacred-purple ring-1 ring-sacred-purple/20"
                          : isPassed
                          ? "bg-slate-50 border-slate-200 text-slate-700"
                          : "bg-slate-50/40 border-slate-100 text-slate-400"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          isPassed ? "bg-sacred-purple text-white" : "bg-slate-200 text-slate-500"
                        }`}>
                          {isPassed ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : (idx + 1)}
                        </div>
                        <div>
                          <div className="text-xs font-bold">{lvlName}</div>
                          <div className="text-[10px] text-slate-400">Requires {reqPts} Pts</div>
                        </div>
                      </div>

                      {isCurrent && (
                        <span className="text-[9px] font-extrabold uppercase bg-sacred-purple text-white px-2 py-0.5 rounded-full">
                          Current
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2">
                <button
                  onClick={() => {
                    setShowLevelModal(false);
                    onNavigateTab?.("logs", "all", true);
                  }}
                  className="w-full py-2.5 px-4 bg-sacred-purple text-white text-xs font-bold rounded-xl hover:bg-sacred-purple/90 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Log Prayer to Gain Points</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

