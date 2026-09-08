import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import prayerlifeLogo from "../assets/images/tdm_logo_1782150152228.jpg";
import { Sparkles, Heart, Clock, Award, ShieldAlert, ArrowRight, CheckCircle } from "lucide-react";
import { UserProfile } from "../firebase";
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
}

export function Onboarding({ onComplete, onCancel, userEmail }: OnboardingProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [name, setName] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [reminderTime, setReminderTime] = useState("08:00");
  const [focusPlan, setFocusPlan] = useState<"healing" | "calling" | "boldness" | "relationships">("healing");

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
      <div className="w-full max-w-xl sacred-card rounded-3xl overflow-hidden min-h-[520px] flex flex-col justify-between relative">
        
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

        <div className="p-8 flex-1 flex flex-col justify-center">
          <AnimatePresence mode="wait">
            
            {/* STEP 1: WELCOME */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-6 text-center"
              >
                <button
                  type="button"
                  onClick={onCancel}
                  className="flex flex-col items-center mx-auto focus:outline-none group cursor-pointer bg-transparent border-none p-0 outline-none select-none active:scale-95 transition-all duration-200"
                  title="Go back to homepage"
                >
                  <div className="flex justify-center mb-4">
                    <img 
                      src={prayerlifeLogo} 
                      alt="PrayerLife Logo" 
                      className="w-20 h-20 rounded-full shadow-lg object-cover border-4 border-sacred-pink/20 group-hover:scale-105 transition-transform duration-200 animate-pulse"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <h1 className="text-xl sm:text-2xl font-display font-medium tracking-tight text-slate-800 transition-colors duration-200">
                    Welcome to <span className="text-sacred-purple font-bold border-b-2 border-sacred-pink/30 pb-0.5">This Divine Mystery:</span>
                    <span className="block text-4xl sm:text-5xl font-black text-sacred-purple mt-2 border-b-4 border-sacred-pink/40 pb-1.5 max-w-max mx-auto font-display">
                      PrayerLife
                    </span>
                  </h1>
                </button>

                <p className="text-slate-700 font-medium leading-relaxed text-sm sm:text-base max-w-md mx-auto">
                  A digital prayer journal designed to help you bring your heart before God, align your prayers with Scripture, and record the story of His faithfulness in your life.
                </p>

                <p className="text-slate-600 leading-relaxed text-xs sm:text-sm max-w-md mx-auto">
                  PrayerLife was created from <span className="italic font-medium">5 Steps to Radically Shift Your Prayer Life: A Faith-Building Framework for Real Results in Prayer</span> by Laura Taylor Cox.
                </p>

                <div className="bg-sacred-purple-light/20 rounded-2xl p-5 border border-sacred-purple/10 text-left space-y-2">
                  <div className="text-xs font-bold text-sacred-purple tracking-wider uppercase">Our Transformation Promise</div>
                  <div className="text-sm text-slate-700 italic font-medium leading-relaxed">
                    &quot;These core habits will radically shift your prayer and communication with God. You will both see and feel a tangible difference in your daily faith journey.&quot;
                  </div>
                </div>

                <div className="space-y-2 text-left">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                    PrayerLife Journal Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="E.g., Clara, Devoted Seeker, Pilgrim"
                    className="w-full px-4 py-3.5 rounded-2xl border border-sacred-purple/15 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-sacred-purple focus:border-transparent font-medium text-slate-700 placeholder:text-slate-400 shadow-inner"
                  />
                  {userEmail && (
                    <p className="text-[11px] text-slate-400">
                      Signed in as: <span className="underline font-mono">{userEmail}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <button
                    onClick={() => setStep(2)}
                    disabled={!name.trim()}
                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-medium py-3.5 rounded-xl transition-all duration-200 disabled:opacity-40 shadow-lg shadow-sacred-purple/10 cursor-pointer"
                  >
                    Start Assessment <ArrowRight className="w-4 h-4" />
                  </button>

                  {onCancel && (
                    <button
                      type="button"
                      onClick={() => onCancel(name)}
                      className="text-xs text-sacred-purple hover:text-sacred-pink font-semibold underline transition-colors cursor-pointer block mx-auto py-1"
                    >
                      Skip Quiz &amp; Explore All Pages
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {/* STEP 2: HABITS ASSESMENT QUIZ */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-6"
              >
                <div className="text-center space-y-2">
                  <span className="text-xs px-3 py-1 rounded-full bg-sacred-purple/10 text-sacred-purple font-semibold uppercase tracking-wider">
                    PrayerLife Pathway
                  </span>
                  <h2 className="text-2xl font-bold font-display text-slate-800">
                    Let&apos;s begin your PrayerLife Pathway, {name}.
                  </h2>
                </div>

                <div className="space-y-5">
                  {ONBOARDING_QUESTIONS.map((q) => (
                    <div key={q.id} className="space-y-2">
                      <label className="block text-sm font-semibold text-slate-700">
                        {q.text}
                      </label>
                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt) => {
                          const isSelected = answers[q.id] === opt.value;
                          return (
                            <button
                              key={opt.value}
                              onClick={() => handleAnswerSelect(q.id, opt.value)}
                              className={`text-left px-4 py-2.5 rounded-xl border text-xs font-medium transition-all duration-200 cursor-pointer ${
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
                    className="flex-1 py-3 text-xs font-semibold text-slate-500 hover:bg-slate-50 rounded-xl border border-slate-200 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(3)}
                    disabled={Object.keys(answers).length < ONBOARDING_QUESTIONS.length}
                    className="flex-[2] flex items-center justify-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-medium py-3 rounded-xl disabled:opacity-40 shadow-md cursor-pointer"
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
                <div className="space-y-2 text-center flex flex-col items-center">
                  <div className="illustrated-icon-purple p-3 mb-1">
                    <CheckCircle className="w-7 h-7 text-sacred-purple" />
                  </div>
                  <h3 className="text-xl font-bold font-display text-slate-800">
                    Your Personalized Prayer Path
                  </h3>
                  <p className="text-xs text-sacred-pink font-semibold italic max-w-sm">
                    &ldquo;{getHurdleMessage()}&rdquo;
                  </p>
                </div>

                <div className="bg-gradient-to-b from-white to-sacred-purple-light/20 border border-sacred-purple/10 rounded-2xl p-5 space-y-3">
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
                    className="flex-1 py-3 text-xs font-semibold text-slate-500 hover:bg-slate-50 rounded-xl border border-slate-200 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(4)}
                    className="flex-[2] flex items-center justify-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink text-white font-medium py-3 rounded-xl cursor-pointer"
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
                className="space-y-6 text-center"
              >
                <div className="illustrated-icon-purple p-4">
                  <Clock className="w-8 h-8 text-sacred-purple" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-bold font-display text-slate-800">
                    Set Your Prayer Rhythm
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    A gentle reminder can help you return to prayer, bring your heart before God, and build a steady rhythm.
                  </p>
                </div>

                <div className="max-w-[200px] mx-auto space-y-2">
                  <label className="text-xs font-bold text-sacred-purple/80 uppercase tracking-widest block">
                    PRAYER REMINDER TIME
                  </label>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full text-center text-4xl font-extrabold text-sacred-purple p-2 border-2 border-dashed border-sacred-purple/20 bg-white/60 rounded-2xl focus:outline-none focus:border-sacred-pink shadow-sm"
                  />
                </div>

                <div className="space-y-3 pt-2 text-left">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                    REMINDER SUMMARY:
                  </div>
                  <div className="bg-sacred-purple-light/50 rounded-xl p-3 border border-sacred-purple/10 text-[11px] text-slate-600 font-mono">
                    ⏰ We’ll remind you at {reminderTime} to pause, pray, and record one PrayerLife entry.
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setStep(3)}
                    className="flex-1 py-3 text-xs font-semibold text-slate-500 hover:bg-slate-50 rounded-xl border border-slate-200 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(5)}
                    className="flex-[2] flex items-center justify-center gap-2 bg-gradient-to-r from-sacred-purple to-sacred-pink text-white font-medium py-3 rounded-xl cursor-pointer"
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
                className="space-y-5 text-center flex flex-col items-center"
              >
                <div className="space-y-2">
                  <span className="text-[10px] bg-sacred-pink-light text-sacred-pink border border-sacred-pink/20 px-3 py-1 rounded-full font-bold uppercase tracking-wider inline-block">
                    PRAYERLIFE SETUP COMPLETE
                  </span>
                  <h3 className="text-2xl font-bold font-display text-slate-800">
                    Your PrayerLife Path Is Ready
                  </h3>
                  <p className="text-xs text-slate-500 leading-normal px-2 font-sans">
                    Your PrayerLife rhythm is ready. You can begin bringing your heart before God, recording your prayers, and remembering His faithfulness.
                  </p>
                </div>

                <div className="border border-sacred-purple/10 bg-sacred-purple-light/20 rounded-2xl p-5 text-left space-y-3 w-full">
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

                <div className="p-4 bg-sacred-pink-light/45 rounded-2xl border border-sacred-pink/15 text-left w-full">
                  <p className="text-xs font-bold text-sacred-purple">Prayer Focus: Bring Your Heart Honestly</p>
                  <p className="text-[11px] text-slate-600 mt-1 italic leading-relaxed">
                    Bring your request before God with clarity and confidence. His promises are trustworthy, His heart is good, and your prayers are powerful and effective. Finish setup to access your PrayerLife journal, prayer checklist, and progress reflections.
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
                  className="w-full bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-medium py-3.5 rounded-xl text-sm shadow-lg shadow-sacred-purple/15 cursor-pointer"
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
