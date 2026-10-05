import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import prayerlifeLogo from "../assets/images/tdm_logo_1782150152228.jpg";
import { 
  Sparkles, 
  Heart, 
  Clock, 
  Award, 
  ArrowRight, 
  CheckCircle,
  CheckCircle2,
  RefreshCw,
  CloudCheck,
  UserCheck
} from "lucide-react";
import { ONBOARDING_QUESTIONS, PLANS_TEMPLATES } from "../utils/prayerHelpers";

interface OnboardingProps {
  onComplete: (preferences: {
    displayName: string;
    reminderTime: string;
    focusAreas: string[];
    planType: string;
  }) => void;
  onCancel?: (name?: string) => void;
  userEmail?: string;
  userPhotoURL?: string;
  isGoogleSignedIn?: boolean;
  onGoogleSignIn?: () => Promise<void>;
  isSigningIn?: boolean;
  initialName?: string;
}

export function Onboarding({ 
  onComplete, 
  onCancel, 
  userEmail,
  userPhotoURL,
  isGoogleSignedIn,
  onGoogleSignIn,
  isSigningIn,
  initialName = ""
}: OnboardingProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [name, setName] = useState(initialName);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [reminderTime, setReminderTime] = useState("08:00");
  const [focusPlan, setFocusPlan] = useState<"healing" | "calling" | "boldness" | "relationships">("healing");

  useEffect(() => {
    if (initialName && !name) {
      setName(initialName);
    }
  }, [initialName]);

  const handleAnswerSelect = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    if (questionId === "focus") {
      setFocusPlan(value as any);
    }
  };

  const getHurdleMessage = () => {
    const barrier = answers["barrier"];
    if (barrier === "distraction") {
      return "A simple prayer rhythm to help you quiet distractions, bring your thoughts before God, and pray with clarity.";
    }
    if (barrier === "vagueness") {
      return "When you pray with clarity, you can better recognize God’s wisdom, direction, and faithfulness along the way.";
    }
    if (barrier === "time") {
      return "A simple prayer rhythm can help you pause, bring your heart before God, and pray with clarity even on a busy day.";
    }
    return "As you pray, record the requests you are carrying and the faithfulness of God you see along the way.";
  };

  const getEncouragementText = () => {
    if (focusPlan === "boldness" || answers["barrier"] === "time") {
      return "Even a few quiet minutes can become holy ground when you bring your heart before God with faith.";
    }
    if (focusPlan === "calling" || answers["barrier"] === "vagueness") {
      return "You are invited to draw near with confidence. God gives wisdom generously, strengthens your steps, and meets you with grace as you pray.";
    }
    return "Love carries everything before the Lord. As you pray, trust His goodness, listen for His leading, and remember His faithfulness.";
  };

  const selectedTemplate = PLANS_TEMPLATES[focusPlan];

  return (
    <div className="min-h-screen sacred-bg flex items-center justify-center p-4 relative">
      <div className="w-full max-w-xl sacred-card rounded-3xl overflow-hidden min-h-[520px] flex flex-col justify-between relative shadow-xl">
        
        {/* Close Button */}
        {onCancel && (
          <button
            onClick={() => onCancel(name)}
            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors z-50 cursor-pointer bg-white shadow-sm border border-slate-100"
            title="Go back to homepage"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}

        {/* Progress Bar */}
        <div className="w-full bg-slate-100/55 h-1.5 flex">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className={`flex-1 transition-all duration-500 h-full ${
                step >= i ? "bg-gradient-to-r from-sacred-purple to-sacred-pink" : "bg-transparent"
              }`}
            />
          ))}
        </div>

        <div className="p-6 sm:p-8 flex-1 flex flex-col justify-center">
          <AnimatePresence mode="wait">
            
            {/* STEP 1: WELCOME & GOOGLE LOGIN */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-5 text-center"
              >
                <div className="flex flex-col items-center mx-auto">
                  <div className="flex justify-center mb-2">
                    <img 
                      src={prayerlifeLogo} 
                      alt="PrayerLife Logo" 
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-full shadow-lg object-cover border-4 border-sacred-pink/20 animate-pulse"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <h1 className="text-xl sm:text-2xl font-display font-medium tracking-tight text-slate-800">
                    Welcome to <span className="text-sacred-purple font-bold border-b-2 border-sacred-pink/30 pb-0.5">This Divine Mystery:</span>
                    <span className="block text-3xl sm:text-5xl font-black text-sacred-purple mt-1.5 border-b-4 border-sacred-pink/40 pb-1 max-w-max mx-auto font-display">
                      PrayerLife
                    </span>
                  </h1>
                </div>

                <p className="text-slate-700 font-medium leading-relaxed text-xs sm:text-sm max-w-md mx-auto">
                  A digital prayer journal to bring your heart before God, build daily prayer rhythms, and record answered prayers that never get lost.
                </p>

                {/* GOOGLE SIGN IN CARD */}
                <div className="rounded-2xl p-4 sm:p-5 border text-left transition-all duration-200 shadow-sm bg-gradient-to-b from-white to-sacred-purple-light/20 border-sacred-purple/15">
                  {isGoogleSignedIn ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {userPhotoURL ? (
                          <img 
                            src={userPhotoURL} 
                            alt={name || "User"} 
                            className="w-10 h-10 rounded-full border border-sacred-purple/20 shadow-sm object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center text-sm">
                            {name?.charAt(0) || "G"}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-800">{name || "Signed in Seeker"}</span>
                            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold bg-emerald-100/90 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3" /> Cloud Saved
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 font-mono truncate max-w-[220px]">
                            {userEmail}
                          </p>
                        </div>
                      </div>

                      {onGoogleSignIn && (
                        <button
                          type="button"
                          onClick={onGoogleSignIn}
                          disabled={isSigningIn}
                          className="text-[11px] font-bold text-sacred-purple hover:underline cursor-pointer shrink-0"
                        >
                          Switch
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-start gap-2.5">
                        <div className="p-2 bg-sacred-purple/10 text-sacred-purple rounded-xl shrink-0 mt-0.5">
                          <CloudCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                            Save Progress to Cloud (Recommended)
                          </h2>
                          <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                            Sign in with a Gmail account to preserve all journal entries, streaks, and quiz results across all computers and phones.
                          </p>
                        </div>
                      </div>

                      {onGoogleSignIn && (
                        <button
                          type="button"
                          onClick={onGoogleSignIn}
                          disabled={isSigningIn}
                          className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-800 font-semibold py-3 px-4 rounded-xl border border-slate-300 shadow-sm hover:border-sacred-purple hover:shadow transition-all duration-200 cursor-pointer disabled:opacity-60 text-xs sm:text-sm"
                        >
                          {isSigningIn ? (
                            <RefreshCw className="w-4 h-4 text-sacred-purple animate-spin" />
                          ) : (
                            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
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
                          <span>Sign in with Google / Gmail</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* JOURNAL NAME INPUT */}
                <div className="space-y-1.5 text-left">
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Daughter or Journal Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="E.g., Clara, Maya, Grace, Faith Seeker"
                    className="w-full px-4 py-3 rounded-2xl border border-sacred-purple/20 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-sacred-purple focus:border-transparent font-medium text-slate-800 placeholder:text-slate-400 shadow-inner text-sm"
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    onClick={() => setStep(2)}
                    disabled={!name.trim()}
                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-medium py-3 rounded-xl transition-all duration-200 disabled:opacity-40 shadow-lg shadow-sacred-purple/10 cursor-pointer text-sm"
                  >
                    Start Assessment <ArrowRight className="w-4 h-4" />
                  </button>

                  {onCancel && (
                    <button
                      type="button"
                      onClick={() => onCancel(name)}
                      className="text-xs text-sacred-purple hover:text-sacred-pink font-semibold underline transition-colors cursor-pointer block mx-auto py-1"
                    >
                      Skip Quiz &amp; Go Directly to Prayer Journal
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {/* STEP 2: HABITS ASSESSMENT QUIZ */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-5"
              >
                <div className="text-center space-y-1">
                  <span className="text-[10px] px-3 py-1 rounded-full bg-sacred-purple/10 text-sacred-purple font-semibold uppercase tracking-wider">
                    PrayerLife Pathway
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-800">
                    Let&apos;s begin your PrayerLife Pathway, {name}.
                  </h2>
                </div>

                <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                  {ONBOARDING_QUESTIONS.map((q) => (
                    <div key={q.id} className="space-y-1.5">
                      <label className="block text-xs sm:text-sm font-semibold text-slate-700">
                        {q.text}
                      </label>
                      <div className="grid grid-cols-1 gap-1.5">
                        {q.options.map((opt) => {
                          const isSelected = answers[q.id] === opt.value;
                          return (
                            <button
                              key={opt.value}
                              onClick={() => handleAnswerSelect(q.id, opt.value)}
                              className={`text-left px-3.5 py-2 rounded-xl border text-xs font-medium transition-all duration-200 cursor-pointer ${
                                isSelected
                                  ? "bg-gradient-to-r from-sacred-purple to-sacred-pink border-transparent text-white shadow-md shadow-sacred-purple/15 scale-[1.01]"
                                  : "border-sacred-purple/10 text-slate-600 bg-white/60 hover:bg-sacred-purple-light"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex gap-3">
                  <button
                    onClick={() => setStep(1)}
                    className="flex-1 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-50 rounded-xl border border-slate-200 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(3)}
                    disabled={Object.keys(answers).length < ONBOARDING_QUESTIONS.length}
                    className="flex-[2] flex items-center justify-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-medium py-2.5 rounded-xl disabled:opacity-40 shadow-md cursor-pointer text-xs sm:text-sm"
                  >
                    Create My Prayer Path <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 3: PERSONALIZED PLAN */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-5"
              >
                <div className="space-y-1 text-center flex flex-col items-center">
                  <div className="illustrated-icon-purple p-2.5 mb-1">
                    <CheckCircle className="w-6 h-6 text-sacred-purple" />
                  </div>
                  <h3 className="text-xl font-bold font-display text-slate-800">
                    Your Personalized Prayer Path
                  </h3>
                  <p className="text-xs text-sacred-pink font-semibold italic max-w-sm">
                    &ldquo;{getHurdleMessage()}&rdquo;
                  </p>
                </div>

                <div className="bg-gradient-to-b from-white to-sacred-purple-light/20 border border-sacred-purple/10 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div>
                    <h4 className="text-sm font-bold text-sacred-purple flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-sacred-pink fill-sacred-pink" />
                      {selectedTemplate.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">{selectedTemplate.subtitle}</p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-sacred-purple/5">
                    {selectedTemplate.steps.map((s, idx) => (
                      <div key={idx} className="flex gap-2 text-xs text-slate-700 items-start leading-relaxed">
                        <span className="text-sacred-pink font-bold text-sm leading-none">•</span>
                        <span className="whitespace-pre-line">{s}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-sacred-pink-light/80 border border-sacred-pink/15 rounded-xl flex gap-2.5 items-start">
                  <Heart className="w-4 h-4 text-sacred-pink shrink-0 mt-0.5 fill-sacred-pink/10" />
                  <p className="text-[11px] text-slate-700 italic">
                    &quot;{getEncouragementText()}&quot;
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setStep(2)}
                    className="flex-1 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-50 rounded-xl border border-slate-200 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(4)}
                    className="flex-[2] flex items-center justify-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink text-white font-medium py-2.5 rounded-xl cursor-pointer text-xs sm:text-sm"
                  >
                    Begin My Prayer Rhythm <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 4: GOAL & REMINDERS */}
            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-5 text-center"
              >
                <div className="illustrated-icon-purple p-3">
                  <Clock className="w-7 h-7 text-sacred-purple" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl sm:text-2xl font-bold font-display text-slate-800">
                    Set Your Prayer Rhythm
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    A gentle reminder to pause, bring your heart before God, and write down your prayers.
                  </p>
                </div>

                <div className="max-w-[200px] mx-auto space-y-2">
                  <label className="text-[10px] font-bold text-sacred-purple/80 uppercase tracking-widest block">
                    PRAYER REMINDER TIME
                  </label>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full text-center text-3xl sm:text-4xl font-extrabold text-sacred-purple p-2 border-2 border-dashed border-sacred-purple/20 bg-white/60 rounded-2xl focus:outline-none focus:border-sacred-pink shadow-sm"
                  />
                </div>

                <div className="space-y-2 pt-2 text-left">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    REMINDER SUMMARY:
                  </div>
                  <div className="bg-sacred-purple-light/50 rounded-xl p-3 border border-sacred-purple/10 text-[11px] text-slate-600 font-mono">
                    ⏰ We’ll remind you daily at {reminderTime} to pause, pray, and record one PrayerLife entry.
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setStep(3)}
                    className="flex-1 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-50 rounded-xl border border-slate-200 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(5)}
                    className="flex-[2] flex items-center justify-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink text-white font-medium py-2.5 rounded-xl cursor-pointer text-xs sm:text-sm"
                  >
                    Save My Prayer Reminder <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 5: SETUP COMPLETE */}
            {step === 5 && (
              <motion.div
                key="step5"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-4 text-center flex flex-col items-center"
              >
                <div className="space-y-1">
                  <span className="text-[10px] bg-sacred-pink-light text-sacred-pink border border-sacred-pink/20 px-3 py-0.5 rounded-full font-bold uppercase tracking-wider inline-block">
                    PRAYERLIFE SETUP COMPLETE
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold font-display text-slate-800">
                    Your PrayerLife Path Is Ready
                  </h3>
                  <p className="text-xs text-slate-500 leading-normal px-2">
                    Your prayer rhythm is saved. You can begin recording daily prayers and tracking answered prayers!
                  </p>
                </div>

                <div className="border border-sacred-purple/10 bg-sacred-purple-light/20 rounded-2xl p-4 text-left space-y-2.5 w-full">
                  <div className="flex items-center gap-2">
                    <div className="p-1 px-2.5 rounded-full bg-sacred-purple/15 text-sacred-purple text-xs font-bold">1</div>
                    <span className="text-xs font-bold text-slate-700">PrayerLife Pathway Completed</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="p-1 px-2.5 rounded-full bg-sacred-purple/15 text-sacred-purple text-xs font-bold">2</div>
                    <span className="text-xs font-bold text-slate-700">Personalized Prayer Path Created</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="p-1 px-2.5 rounded-full bg-sacred-purple/15 text-sacred-purple text-xs font-bold">3</div>
                    <span className="text-xs font-bold text-slate-700">Daily Prayer Reminder Set ({reminderTime})</span>
                  </div>
                </div>

                <div className="p-3 bg-sacred-pink-light/45 rounded-2xl border border-sacred-pink/15 text-left w-full">
                  <p className="text-xs font-bold text-sacred-purple">Prayer Focus: Bring Your Heart Honestly</p>
                  <p className="text-[11px] text-slate-600 mt-1 italic leading-relaxed">
                    Bring your request before God with clarity and confidence. Your prayers are heard, remembered, and answered.
                  </p>
                </div>

                <button
                  onClick={() => {
                    onComplete({
                      displayName: name,
                      reminderTime,
                      focusAreas: [answers["focus"] || "healing"],
                      planType: selectedTemplate.title
                    });
                  }}
                  className="w-full bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-medium py-3 rounded-xl text-sm shadow-lg shadow-sacred-purple/15 cursor-pointer"
                >
                  Enter My PrayerLife Journal
                </button>
              </motion.div>
            )}

          </AnimatePresence>
        </div>

      </div>
    </div>
  );
}
