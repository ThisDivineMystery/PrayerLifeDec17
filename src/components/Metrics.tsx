import React, { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Sparkles, BarChart2, Award, Calendar, ArrowRight, X, BookOpen, CheckCircle, HelpCircle, Flame } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { PrayerEntry, UserProfile } from "../firebase";

interface MetricsProps {
  prayers: PrayerEntry[];
  profile: UserProfile;
  onNavigateTab?: (tab: "journey" | "logs" | "metrics", filter?: "all" | "active" | "answered", focusNewEntry?: boolean) => void;
}

export function Metrics({ prayers, profile, onNavigateTab }: MetricsProps) {
  const [activeModal, setActiveModal] = useState<"faith" | "clarity" | null>(null);

  const answeredCount = prayers.filter((p) => p.isAnswered).length;
  const activeCount = prayers.filter((p) => !p.isAnswered).length;
  const totalCount = prayers.length;

  const answeredPercent = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;

  // Compute active days distribution
  const weekdayTotals = [
    { day: "Mon", count: 0 },
    { day: "Tue", count: 0 },
    { day: "Wed", count: 0 },
    { day: "Thu", count: 0 },
    { day: "Fri", count: 0 },
    { day: "Sat", count: 0 },
    { day: "Sun", count: 0 }
  ];

  prayers.forEach((p) => {
    try {
      const d = new Date(p.createdAt);
      let dayIndex = d.getDay(); // 0 is Sunday, 1 is Monday ...
      // Convert to Match: 0 for monday, 1 for tuesday... 6 for sunday
      let normIndex = dayIndex === 0 ? 6 : dayIndex - 1;
      if (normIndex >= 0 && normIndex < 7) {
        weekdayTotals[normIndex].count += 1;
      }
    } catch {}
  });

  // Calculate Specificity Index
  const specificityWithAi = prayers.filter((p) => p.content.length > 150).length;
  const specificityPercent = totalCount > 0 ? Math.round((specificityWithAi / totalCount) * 100) : 0;

  return (
    <div className="space-y-8 text-left animate-none relative">
      
      {/* ANALYTICS INTRO PANELS - ALL FULLY INTERACTIVE & CLICKABLE */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        
        {/* CARD 1: PRAYER ENTRIES */}
        <button
          type="button"
          onClick={() => onNavigateTab?.("logs", "all")}
          className="bg-white rounded-3xl p-6 border border-sacred-purple/10 shadow-sm space-y-1 text-left w-full hover:border-sacred-purple/35 hover:shadow-md transition-all duration-200 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-sacred-purple/20 active:scale-[0.99]"
          title="Click to view all recorded prayer entries in your Prayer Journal"
        >
          <div className="flex justify-between items-start mb-2">
            <div className="p-2.5 bg-sacred-purple-light/85 rounded-2xl text-sacred-purple block w-fit group-hover:scale-105 transition-transform duration-200">
              <Calendar className="w-5 h-5" />
            </div>
            <span className="text-[10px] text-sacred-purple font-extrabold flex items-center gap-1 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
              <span>View Journal</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block font-display">
            PRAYER ENTRIES
          </span>
          <h4 className="text-3xl font-extrabold text-slate-800 font-mono tracking-tight">{totalCount}</h4>
          <span className="text-[10px] bg-sacred-purple-light/70 text-sacred-purple font-extrabold uppercase rounded px-2.5 py-0.5 inline-flex items-center gap-1">
            <span>PRAYER ENTRIES RECORDED</span>
          </span>
        </button>

        {/* CARD 2: STORIES OF FAITHFULNESS */}
        <button
          type="button"
          onClick={() => onNavigateTab?.("logs", "answered")}
          className="bg-white rounded-3xl p-6 border border-sacred-pink/15 shadow-sm space-y-1 text-left w-full hover:border-sacred-pink/40 hover:shadow-md transition-all duration-200 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-sacred-pink/20 active:scale-[0.99]"
          title="Click to view answered prayers & stories of faithfulness"
        >
          <div className="flex justify-between items-start mb-2">
            <div className="p-2.5 bg-sacred-pink-light/85 rounded-2xl text-sacred-pink block w-fit group-hover:scale-105 transition-transform duration-200">
              <Award className="w-5 h-5" />
            </div>
            <span className="text-[10px] text-sacred-pink font-extrabold flex items-center gap-1 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
              <span>View Answers</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block font-display">
            STORIES OF FAITHFULNESS
          </span>
          <h4 className="text-3xl font-extrabold text-sacred-pink font-mono tracking-tight">{answeredCount}</h4>
          <span className="text-[10px] bg-sacred-pink-light/70 text-sacred-pink font-extrabold uppercase rounded px-2.5 py-0.5 inline-flex items-center gap-1">
            <span>ANSWERS CELEBRATED</span>
          </span>
        </button>

        {/* CARD 3: FAITH STRENGTHENED */}
        <button
          type="button"
          onClick={() => setActiveModal("faith")}
          className="bg-white rounded-3xl p-6 border border-amber-200/80 shadow-sm space-y-1 text-left w-full hover:border-amber-400 hover:shadow-md transition-all duration-200 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-200 active:scale-[0.99]"
          title="Click for Faith Strengthened & Trust Reflection details"
        >
          <div className="flex justify-between items-start mb-2">
            <div className="p-2.5 bg-amber-50 rounded-2xl text-amber-500 block w-fit group-hover:scale-105 transition-transform duration-200">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-[10px] text-amber-600 font-extrabold flex items-center gap-1 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
              <span>Reflect</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block font-display">
            FAITH STRENGTHENED
          </span>
          <h4 className="text-3xl font-extrabold text-slate-800 font-mono tracking-tight">{answeredPercent}%</h4>
          <span className="text-[10px] bg-amber-100 text-amber-800 font-extrabold uppercase rounded px-2.5 py-0.5 inline-flex items-center gap-1">
            <span>TRUST REFLECTION</span>
          </span>
        </button>

        {/* CARD 4: PRAYER CLARITY */}
        <button
          type="button"
          onClick={() => setActiveModal("clarity")}
          className="bg-white rounded-3xl p-6 border border-sacred-purple/10 shadow-sm space-y-1 text-left w-full hover:border-sacred-purple/35 hover:shadow-md transition-all duration-200 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-sacred-purple/20 active:scale-[0.99]"
          title="Click to view Prayer Clarity details & refine requests"
        >
          <div className="flex justify-between items-start mb-2">
            <div className="p-2.5 bg-sacred-purple/10 rounded-2xl text-sacred-purple block w-fit group-hover:scale-105 transition-transform duration-200">
              <BarChart2 className="w-5 h-5" />
            </div>
            <span className="text-[10px] text-sacred-purple font-extrabold flex items-center gap-1 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
              <span>Refine Requests</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block font-display">
            PRAYER CLARITY
          </span>
          <h4 className="text-3xl font-extrabold text-slate-800 font-mono tracking-tight">{specificityPercent}%</h4>
          <span className="text-[10px] bg-sacred-purple/5 text-sacred-purple font-extrabold uppercase rounded px-2.5 py-0.5 inline-flex items-center gap-1">
            <span>CLEAR REQUESTS</span>
          </span>
        </button>

      </div>

      {/* DETAILED GRAPHS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        
        {/* Weekly Activity (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-sacred-purple/5 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex justify-between items-start">
            <div className="space-y-1 text-left">
              <span className="text-[10px] text-sacred-purple font-extrabold tracking-wider uppercase bg-sacred-purple/10 px-2.5 py-0.5 rounded-full inline-block">
                WEEKLY PRAYER RHYTHM
              </span>
              <h3 className="text-lg font-bold text-slate-800 font-display">This Week in Prayer</h3>
              <p className="text-xs text-slate-400">A simple view of when you recorded prayer entries this week.</p>
            </div>
            <button
              onClick={() => onNavigateTab?.("logs", "all", true)}
              className="text-xs font-bold text-sacred-purple hover:bg-sacred-purple-light/80 px-3 py-1.5 rounded-xl border border-sacred-purple/15 flex items-center gap-1 transition-all cursor-pointer"
            >
              <span>+ Record Entry</span>
            </button>
          </div>

          <div className="h-[220px] w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdayTotals}>
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip 
                  cursor={{ fill: '#fcf5fb', radius: 8 }}
                  contentStyle={{ background: '#251336', border: 'none', borderRadius: '12px', fontSize: '11px', color: '#fff' }}
                />
                <Bar dataKey="count" fill="#7f50bf" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Answer ratios & metrics (5 cols) */}
        <button
          type="button"
          onClick={() => onNavigateTab?.("logs", "answered")}
          className="lg:col-span-5 bg-white rounded-3xl p-6 border border-sacred-purple/5 shadow-sm flex flex-col justify-between space-y-6 text-left hover:border-sacred-pink/30 hover:shadow-md transition-all cursor-pointer group focus:outline-none"
        >
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-sacred-pink font-extrabold tracking-wider uppercase bg-sacred-pink/10 px-2.5 py-0.5 rounded-full inline-block">
                STORIES OF FAITHFULNESS
              </span>
              <span className="text-xs font-bold text-sacred-pink flex items-center gap-1 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
                <span>View All Answers</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-800 font-display">Stories of Answered Prayer</h3>
            <p className="text-xs text-slate-400">A reflection on prayers you are still carrying and prayers you have seen answered.</p>
          </div>

          {/* Large dynamic circle representing answer levels */}
          <div className="flex justify-center py-2">
            <div className="relative w-36 h-36 rounded-full flex items-center justify-center border-[8px] border-slate-100 shadow-inner group-hover:scale-105 transition-transform duration-200">
              
              <svg className="w-full h-full transform -rotate-90 absolute">
                <circle
                  cx="72"
                  cy="72"
                  r="64"
                  className="stroke-sacred-pink"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray="402"
                  strokeDashoffset={402 - (402 * answeredPercent) / 100}
                  strokeLinecap="round"
                />
              </svg>

              <div className="text-center space-y-0.5">
                <span className="text-4xl font-extrabold text-slate-800 font-mono">{answeredPercent}%</span>
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">
                  ANSWERED PRAYERS
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-4 text-xs font-semibold text-slate-500">
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sacred-pink" />
                <span>Recorded as Answered</span>
              </span>
              <span className="text-slate-800 font-mono font-bold">{answeredCount}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sacred-purple/25" />
                <span>Still Praying</span>
              </span>
              <span className="text-slate-800 font-mono font-bold">{activeCount}</span>
            </div>
          </div>
        </button>

      </div>

      {/* DEVOTIONAL METRICS INSIGHTS */}
      <div className="bg-sacred-dark text-white rounded-3xl p-6 border border-sacred-purple/20 shadow-xl text-left flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs bg-sacred-pink text-white font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              PRAYING FROM YOUR POSITION IN CHRIST
            </span>
          </div>
          <h3 className="text-xl font-bold tracking-tight text-white font-display">You Are Not Praying from a Distance</h3>
          <p className="text-xs text-slate-350 max-w-xl leading-relaxed">
            Every prayer entry is an invitation to draw near, ask with faith, and remember the faithfulness of God. Keep bringing your heart before Him with confidence.
          </p>
        </div>

        <div className="shrink-0 flex flex-col gap-2 items-center justify-center p-4 rounded-2xl bg-white/5 border border-white/10 min-w-[170px] text-center">
          <div className="space-y-0.5">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">CURRENT MILESTONE</span>
            <div className="text-2xl font-black text-sacred-pink uppercase font-display select-none">
              {profile.level}
            </div>
          </div>
          <button
            onClick={() => onNavigateTab?.("journey")}
            className="text-[11px] font-bold text-sacred-pink hover:underline flex items-center gap-1 cursor-pointer pt-1"
          >
            <span>View Milestone Road</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* INTERACTIVE MODALS FOR DETAILED METRIC BREAKDOWNS */}
      <AnimatePresence>
        {activeModal === "faith" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-3xl p-6 max-w-md w-full border border-amber-200 shadow-2xl space-y-5 text-left relative"
            >
              <button
                onClick={() => setActiveModal(null)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-50 rounded-2xl text-amber-500">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-amber-600 tracking-wider">
                    TRUST REFLECTION & FAITHFULNESS
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 font-display">Faith Strengthened</h3>
                </div>
              </div>

              <div className="bg-amber-50/60 border border-amber-200/50 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs font-bold text-slate-700">Answered Prayer Ratio:</span>
                  <span className="text-2xl font-black text-amber-600 font-mono">{answeredPercent}%</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 border-t border-amber-200/40 pt-2">
                  <div>• Answered: <strong className="text-slate-800">{answeredCount}</strong></div>
                  <div>• Total Entries: <strong className="text-slate-800">{totalCount}</strong></div>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <blockquote className="italic font-serif text-slate-700 bg-slate-50 p-3 rounded-xl border-l-2 border-amber-400">
                  “Remember the wonderful works that He has done, His miracles, and the judgments of His mouth...” — Psalm 105:5
                </blockquote>
                <p>
                  Faith is built as you record both the prayers you carry and the answers God provides. Every story of faithfulness becomes a monument of trust for future seasons.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={() => {
                    setActiveModal(null);
                    onNavigateTab?.("logs", "answered");
                  }}
                  className="w-full py-3 px-4 bg-sacred-pink text-white text-xs font-bold rounded-xl hover:bg-sacred-pink/90 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Award className="w-4 h-4" />
                  <span>View Stories of Faithfulness in Journal</span>
                </button>
                <button
                  onClick={() => {
                    setActiveModal(null);
                    onNavigateTab?.("logs", "all", true);
                  }}
                  className="w-full py-2.5 px-4 bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-bold rounded-xl transition-all cursor-pointer text-center"
                >
                  Log a New Prayer or Mark Answered
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {activeModal === "clarity" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-3xl p-6 max-w-md w-full border border-sacred-purple/20 shadow-2xl space-y-5 text-left relative"
            >
              <button
                onClick={() => setActiveModal(null)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3">
                <div className="p-3 bg-sacred-purple/10 rounded-2xl text-sacred-purple">
                  <BarChart2 className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-sacred-purple tracking-wider">
                    PRAYER CLARITY HELPER
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 font-display">Prayer Clarity</h3>
                </div>
              </div>

              <div className="bg-sacred-purple-light/50 border border-sacred-purple/15 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs font-bold text-slate-700">Articulated Request Ratio:</span>
                  <span className="text-2xl font-black text-sacred-purple font-mono">{specificityPercent}%</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Measures prayer entries articulated with specific detail (150+ characters) or enhanced with the Prayer Clarity Helper.
                </p>
              </div>

              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <blockquote className="italic font-serif text-slate-700 bg-slate-50 p-3 rounded-xl border-l-2 border-sacred-purple">
                  “Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God.” — Philippians 4:6
                </blockquote>
                <p>
                  Vague requests can lead to vague expectations. Formulating your prayer requests with microscopic clarity helps you recognize God’s wisdom, direction, and provision along the way.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={() => {
                    setActiveModal(null);
                    onNavigateTab?.("logs", "all", true);
                  }}
                  className="w-full py-3 px-4 bg-sacred-purple text-white text-xs font-bold rounded-xl hover:bg-sacred-purple/90 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Open Prayer Clarity Helper in Journal</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

