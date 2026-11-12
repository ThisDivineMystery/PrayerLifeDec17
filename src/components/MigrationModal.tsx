import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Cloud, ArrowRight } from "lucide-react";

interface MigrationModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onDecline: () => void;
  isMigrating?: boolean;
}

export function MigrationModal({ isOpen, onConfirm, onDecline, isMigrating }: MigrationModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-sacred-purple/15 p-6 sm:p-7 space-y-5 text-center relative"
        >
          <div className="w-12 h-12 rounded-full bg-sacred-purple-light flex items-center justify-center mx-auto text-sacred-purple">
            <Cloud className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <h3 className="text-lg sm:text-xl font-bold font-display text-slate-800 leading-snug">
              Save your PrayerLife journal to your Google account
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed font-sans">
              Would you like to save your existing PrayerLife journal to your Google account so you can access it whenever you return?
            </p>
          </div>

          <div className="p-3.5 bg-sacred-pink-light/60 rounded-2xl border border-sacred-pink/20 text-xs text-slate-700 italic">
            &ldquo;Your PrayerLife journal is private to your account.&rdquo;
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onConfirm}
              disabled={isMigrating}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-sacred-purple to-sacred-pink hover:opacity-95 text-white font-semibold rounded-2xl shadow-md transition-all cursor-pointer text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>{isMigrating ? "Saving your journal..." : "Save My Journal"}</span>
              {!isMigrating && <ArrowRight className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onDecline}
              disabled={isMigrating}
              className="w-full py-2.5 px-4 text-xs font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
            >
              Not Now
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
