import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, Check, Sparkles, Filter, Trash, Search, Share2, Quote } from "lucide-react";
import { PrayerEntry } from "../firebase";

interface DailyLogProps {
  prayers: PrayerEntry[];
  userId: string;
  onAddPrayer: (title: string, content: string, isShared: boolean, aiSuggestions?: string, existingId?: string) => Promise<{ success: boolean; error?: string } | void>;
  onToggleAnswered: (prayer: PrayerEntry) => Promise<void>;
  onDeletePrayer: (id: string) => Promise<void>;
  onTriggerAIStat: () => void; // call to increment AI usage counter in badges
  externalFilter?: "all" | "active" | "answered";
  onFilterChange?: (filter: "all" | "active" | "answered") => void;
  autoFocusNewEntry?: boolean;
  onClearAutoFocus?: () => void;
}

export function DailyLog({
  prayers,
  userId,
  onAddPrayer,
  onToggleAnswered,
  onDeletePrayer,
  onTriggerAIStat,
  externalFilter,
  onFilterChange,
  autoFocusNewEntry,
  onClearAutoFocus
}: DailyLogProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  
  // Submission, Retry & Document ID tracking
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [retryNotice, setRetryNotice] = useState<string | null>(null);

  // AI assist states
  const [isExpanding, setIsExpanding] = useState(false);
  const [aiResult, setAiResult] = useState<{ content: string; scripture: string; isFallback: boolean; tips?: string } | null>(null);
  
  // Filtering & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [internalFilter, setInternalFilter] = useState<"all" | "active" | "answered">("all");
  
  const activeFilter = externalFilter !== undefined ? externalFilter : internalFilter;

  const handleFilterClick = (filter: "all" | "active" | "answered") => {
    if (onFilterChange) {
      onFilterChange(filter);
    } else {
      setInternalFilter(filter);
    }
  };

  const formWorkspaceRef = React.useRef<HTMLDivElement>(null);
  const titleInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (autoFocusNewEntry) {
      formWorkspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      titleInputRef.current?.focus();
      onClearAutoFocus?.();
    }
  }, [autoFocusNewEntry, onClearAutoFocus]);

  const [notification, setNotification] = useState<string | null>(null);
  const [celebratedPrayerId, setCelebratedPrayerId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isSubmitting) return;
    
    // Prevent repeated submissions while saving
    setIsSubmitting(true);
    setRetryNotice(null);

    // Default title if empty
    const prayerTitle = title.trim() || `My Prayer - ${new Date().toLocaleDateString()}`;
    
    // Use the same prayer document ID on retry to avoid duplicates
    const docId = activeDocId || ("pray_" + Date.now().toString() + "_" + Math.random().toString(36).substring(2, 6));
    if (!activeDocId) {
      setActiveDocId(docId);
    }

    try {
      const result = await onAddPrayer(prayerTitle, content.trim(), false, aiResult?.content, docId);
      
      // Only clear prayer form and display success when saving is confirmed successful
      if (result && result.success) {
        setTitle("");
        setContent("");
        setAiResult(null);
        setActiveDocId(null);
        setRetryNotice(null);
        showNotice("Prayer entry logged to your book of faith!");
      } else {
        // Saving failed or only a local pending backup was created:
        // Do not clear the form; preserve complete prayer text and show clear retry message
        const errMsg = result && (result as any).error ? (result as any).error : "Cloud synchronization was not confirmed by the server.";
        setRetryNotice(`Your prayer text is preserved. Cloud sync was not confirmed: ${errMsg} Please click to retry.`);
        showNotice("Cloud save not confirmed. Prayer text preserved — please retry.");
      }
    } catch (err: any) {
      const errMsg = err?.message || "An error occurred while saving.";
      setRetryNotice(`Your prayer text is preserved. Error: ${errMsg} Please click to retry.`);
      showNotice("Cloud save failed. Prayer text preserved — please retry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const showNotice = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  // AI assistant: Generates a specific, powerful prayer outline from simple inputs
  const handleAISpecifity = async () => {
    const textToExpand = content.trim() || title.trim();
    if (!textToExpand) {
      showNotice("Write a basic prayer snippet or title first so our AI knows which line of faith to build!");
      return;
    }

    setIsExpanding(true);
    setAiResult(null);

    try {
      const res = await fetch("/api/suggest-specificity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prayerTopic: textToExpand, mood: "Urgent & Powerful" })
      });
      const data = await res.json();
      setAiResult(data);
      onTriggerAIStat(); // Trigger Badge logic for AI Specificity helper
    } catch (err) {
      console.error("AI expansion error:", err);
      showNotice("Refined local fallback loaded.");
    } finally {
      setIsExpanding(false);
    }
  };

  const applyAISuggestion = () => {
    if (!aiResult) return;
    setContent(aiResult.content);
    if (!title.trim() && aiResult.scripture) {
      setTitle(`Focus on ${aiResult.scripture.split(" - ")[0]}`);
    }
    setAiResult(null);
    showNotice("AI specific prayer loaded into your workspace!");
  };

  // Filtered dataset
  const filteredPrayers = prayers.filter((p) => {
    const matchesSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.content.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (activeFilter === "active") return matchesSearch && !p.isAnswered;
    if (activeFilter === "answered") return matchesSearch && p.isAnswered;
    return matchesSearch;
  });

  return (
    <div className="space-y-8">
      
      {/* Notifications system */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-20 right-4 z-50 bg-gradient-to-r from-sacred-purple to-sacred-pink text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold border-none"
          >
            <Sparkles className="w-4 h-4 text-white fill-white animate-pulse" />
            <span>{notification}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LEFT COLUMN: PRAYER CREATION WORKSPACE (5 COLS) */}
        <div ref={formWorkspaceRef} className="lg:col-span-12 lg:col-span-5 space-y-6">
          <div className="bg-sacred-dark text-white rounded-3xl p-6 border border-sacred-purple/20 shadow-xl space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-sacred-pink font-bold uppercase tracking-widest">
                <Sparkles className="w-3.5 h-3.5" />
                <span>ASK WITH CLARITY</span>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-white font-display">Bring Your Request to God</h3>
              <p className="text-[11px] text-slate-350">
                Tell your Father what is on your heart, and ask with clarity and trust.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-left">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider block">
                  PRAYER REQUEST TITLE
                </label>
                <input
                  ref={titleInputRef}
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="E.g., Wisdom for a decision, healing for Amy, peace for my family"
                  className="w-full bg-slate-800 rounded-xl px-4 py-3 border border-slate-700/80 focus:outline-none focus:ring-2 focus:ring-sacred-pink text-xs font-medium placeholder:text-slate-500 text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider block">
                    YOUR HEART CRY
                  </label>
                  <button
                    type="button"
                    onClick={handleAISpecifity}
                    disabled={isExpanding || !content.trim()}
                    className="flex items-center gap-1 text-[10px] text-sacred-pink hover:text-sacred-pink/80 font-bold tracking-wider uppercase transition-all disabled:opacity-45 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 animate-pulse" />
                    <span>PRAYER CLARITY HELPER</span>
                  </button>
                </div>
                
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={4}
                  placeholder="Tell God honestly what you're facing. Draft your rough thoughts..."
                  className="w-full bg-slate-800 rounded-xl px-4 py-3 border border-slate-700/80 focus:outline-none focus:ring-2 focus:ring-sacred-pink text-xs font-medium placeholder:text-slate-505 text-slate-100 resize-none leading-relaxed"
                />
              </div>

              {/* AI helper output banner */}
              <AnimatePresence>
                {isExpanding && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-slate-850 border-2 border-dashed border-sacred-pink/30 rounded-xl p-4 text-center space-y-2 overflow-hidden"
                  >
                    <div className="inline-block relative">
                      <div className="w-3 h-3 bg-sacred-pink rounded-full animate-ping absolute" />
                      <div className="w-3 h-3 bg-sacred-pink rounded-full" />
                    </div>
                    <p className="text-[11px] text-sacred-pink font-semibold animate-pulse">
                      Summoning details with prophetic specificity...
                    </p>
                  </motion.div>
                )}

                {aiResult && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-sacred-pink/10 border-2 border-sacred-pink/40 rounded-xl p-4 space-y-3"
                  >
                    <div className="space-y-1 text-left">
                      <div className="flex justify-between items-center">
                        <span className="text-[9px] font-extrabold text-sacred-pink tracking-widest uppercase">
                          PROPHETIC EXPANSION SUGGESTION
                        </span>
                        {aiResult.isFallback && (
                          <span className="text-[8px] bg-sacred-pink/20 text-sacred-pink font-bold px-1.5 py-0.5 rounded uppercase">
                            OFFLINE ENGINE
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-white leading-relaxed font-serif italic">
                        &quot;{aiResult.content}&quot;
                      </p>
                      {aiResult.scripture && (
                        <div className="flex gap-1.5 items-start bg-slate-900/50 p-2 rounded-lg mt-2 border border-slate-800">
                          <Quote className="w-3 h-3 text-sacred-pink shrink-0 mt-0.5" />
                          <p className="text-[10px] text-slate-350 font-medium">
                            <span className="text-sacred-pink font-bold">Scripture Suggestion:</span> {aiResult.scripture}
                          </p>
                        </div>
                      )}
                      {aiResult.tips && (
                        <p className="text-[10px] text-sacred-pink/85 font-medium underline italic pt-1">{aiResult.tips}</p>
                      )}
                    </div>

                    <div className="flex gap-2 font-semibold">
                      <button
                        type="button"
                        onClick={applyAISuggestion}
                        className="flex-1 bg-sacred-pink hover:bg-sacred-pink/90 text-white rounded-lg py-2 text-[10px] transition cursor-pointer"
                      >
                        Keep & Use Specific Phrasing
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiResult(null)}
                        className="bg-slate-800 text-slate-300 text-[10px] px-3 py-2 rounded-lg hover:bg-slate-700 cursor-pointer"
                      >
                        Discard
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>



              {retryNotice && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-200 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-amber-300 text-[11px] uppercase tracking-wider">
                    <span>⚠️ Save Incomplete</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {retryNotice}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={!content.trim() || isSubmitting}
                className="w-full bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-bold py-3.5 rounded-xl transition duration-200 disabled:opacity-40 text-xs tracking-wider uppercase shadow-lg shadow-sacred-purple/15 cursor-pointer flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <span>SAVING PRAYER...</span>
                ) : activeDocId ? (
                  <>RETRY SAVING PRAYER <Plus className="w-3.5 h-3.5 inline ml-1" /></>
                ) : (
                  <>ADD TO MY PRAYER JOURNAL <Plus className="w-3.5 h-3.5 inline ml-1" /></>
                )}
              </button>
            </form>
          </div>

          <div className="bg-sacred-pink-light/60 rounded-2xl p-5 border border-sacred-pink/15 leading-relaxed text-xs text-slate-700 text-left">
            <span className="font-extrabold text-sacred-purple block mb-1">🔥 ASK AND BELIEVE</span>
            &quot;Bring your request before God with clarity and confidence. His promises are trustworthy, His heart is good, and your prayers are powerful and effective.&quot;
          </div>
        </div>

        {/* RIGHT COLUMN: INTERACTIVE CHECKLIST OF PRAYERS (7 COLS) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Header & Controls */}
          <div className="bg-white rounded-3xl p-6 border border-sacred-purple/5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 text-left">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 font-display">My Prayer Entries</h2>
              <p className="text-xs text-slate-500">
                You currently have <span className="font-bold text-sacred-purple">{prayers.filter(p => !p.isAnswered).length} active</span> prayer entries.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg bg-slate-100 p-1">
                {(["all", "active", "answered"] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => handleFilterClick(filter)}
                    className={`px-3 py-1.5 text-[11px] font-bold capitalize transition-all rounded-md cursor-pointer ${
                      activeFilter === filter
                        ? "bg-sacred-purple text-white shadow-sm"
                        : "text-slate-500 hover:text-sacred-purple font-medium"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search prayers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-255 text-xs focus:outline-none focus:ring-1 focus:ring-sacred-purple max-w-[150px]"
                />
              </div>
            </div>
          </div>

          {/* Core Checklist */}
          {filteredPrayers.length === 0 ? (
            <div className="bg-white/80 rounded-2xl p-12 text-center border border-dashed border-sacred-purple/10 space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                <Filter className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-700 font-display">No prayer entries yet</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {searchQuery || activeFilter !== "all" 
                  ? "Adjust your filter searches or expand the keyword range."
                  : "Begin your PrayerLife journey by writing your first prayer entry."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence>
                {filteredPrayers.map((prayer) => {
                  const isCelebrated = celebratedPrayerId === prayer.id;

                  return (
                    <motion.div
                      layout
                      key={prayer.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={`relative bg-white rounded-2xl p-5 border transition-all ${
                        prayer.isAnswered 
                          ? "border-sacred-purple/20 bg-sacred-purple-light/20" 
                          : "border-sacred-purple/5 hover:border-sacred-purple/15"
                      } ${isCelebrated ? "ring-2 ring-sacred-pink bg-sacred-pink-light/30" : ""}`}
                    >
                      <div className="flex items-start gap-4 justify-between">
                        
                        {/* Checkbox Trigger to Celebrate Answers */}
                        <button
                          onClick={async () => {
                            if (!prayer.isAnswered) {
                              setCelebratedPrayerId(prayer.id);
                              // Temporary celebratory flash
                              setTimeout(() => setCelebratedPrayerId(null), 1800);
                            }
                            await onToggleAnswered(prayer);
                          }}
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                            prayer.isAnswered
                              ? "bg-gradient-to-br from-sacred-purple to-sacred-pink border-transparent text-white scale-110 shadow-md"
                              : "border-slate-300 hover:border-sacred-purple text-transparent"
                          }`}
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                        </button>

                        <div className="flex-1 space-y-1 text-left">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className={`text-sm font-bold transition-all ${
                              prayer.isAnswered ? "line-through text-slate-400 font-medium" : "text-slate-850"
                            }`}>
                              {prayer.title}
                            </h4>
                            {prayer.isShared && (
                              <span className="text-[9px] bg-sacred-pink-light/80 text-sacred-pink px-1.5 py-0.5 rounded font-extrabold uppercase tracking-wider">
                                Community shared
                              </span>
                            )}
                          </div>

                          <p className={`text-xs leading-relaxed transition-all whitespace-pre-line ${
                            prayer.isAnswered ? "text-slate-400 line-through" : "text-slate-650"
                          }`}>
                            {prayer.content}
                          </p>

                          {/* Created date & timestamp status line */}
                          <div className="flex items-center gap-3 pt-2 text-[10px] font-mono text-slate-400">
                            <span>📅 Created: {new Date(prayer.createdAt).toLocaleDateString()}</span>
                            {prayer.isAnswered && prayer.answeredAt && (
                              <span className="text-sacred-purple font-bold">
                                🎉 Marked Answered: {new Date(prayer.answeredAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Action deletes */}
                        <button
                          onClick={() => onDeletePrayer(prayer.id)}
                          className="text-slate-305 hover:text-red-500 p-1 cursor-pointer"
                          title="Remove Prayer"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Sparkly particles during active answer selection */}
                      <AnimatePresence>
                        {isCelebrated && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-gradient-to-r from-sacred-purple/20 via-sacred-pink/20 to-emerald-450/15 rounded-2xl flex items-center justify-center pointer-events-none overflow-hidden"
                          >
                            <div className="text-center">
                              <span className="text-3xl animate-bounce inline-block text-white">🙌</span>
                              <p className="text-xs font-black text-slate-900 uppercase tracking-widest mt-1">
                                Celebration of Victory!
                              </p>
                            </div>
                            {/* Floating decorative particles */}
                            <div className="absolute top-2 left-1/4 w-1.5 h-1.5 bg-sacred-pink rounded-full animate-ping" />
                            <div className="absolute bottom-3 right-1/3 w-2 h-2 bg-sacred-purple rounded-full animate-bounce" />
                            <div className="absolute top-1/2 right-10 w-1 h-1 bg-white rounded-full animate-ping" />
                          </motion.div>
                        )}
                      </AnimatePresence>

                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
