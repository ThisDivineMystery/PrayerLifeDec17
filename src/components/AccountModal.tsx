import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Cloud, 
  CloudCheck, 
  LogOut, 
  X, 
  ShieldCheck, 
  Flame, 
  Award, 
  Sparkles,
  RefreshCw,
  CheckCircle2
} from "lucide-react";
import { UserProfile } from "../firebase";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  isGoogleSignedIn: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  isSigningIn?: boolean;
  prayersCount: number;
  answeredPrayersCount: number;
}

export function AccountModal({
  isOpen,
  onClose,
  profile,
  isGoogleSignedIn,
  onGoogleSignIn,
  onSignOut,
  isSigningIn,
  prayersCount,
  answeredPrayersCount
}: AccountModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-sacred-purple/10 overflow-hidden relative"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-sacred-purple to-sacred-pink p-6 text-white relative">
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-3">
              {profile?.photoURL ? (
                <img 
                  src={profile.photoURL} 
                  alt={profile.displayName} 
                  className="w-14 h-14 rounded-full border-2 border-white shadow-md object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-md border-2 border-white/40 flex items-center justify-center text-xl font-bold text-white shadow-md">
                  {profile?.displayName?.charAt(0).toUpperCase() || "B"}
                </div>
              )}
              <div>
                <h3 className="text-lg font-bold font-display leading-snug">
                  {profile?.displayName || "Prayer Seeker"}
                </h3>
                <p className="text-xs text-white/80 font-mono break-all">
                  {profile?.email || "No email linked"}
                </p>
                <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-semibold tracking-wide">
                  {isGoogleSignedIn ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                      <span>Google Account Verified</span>
                    </>
                  ) : (
                    <>
                      <Cloud className="w-3 h-3 text-amber-200" />
                      <span>Guest Mode (Local Browser)</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Body Content */}
          <div className="p-6 space-y-5">
            {/* Sync Status Banner */}
            <div className={`p-4 rounded-2xl border ${
              isGoogleSignedIn 
                ? "bg-emerald-50/80 border-emerald-200 text-emerald-900" 
                : "bg-amber-50/80 border-amber-200 text-amber-900"
            }`}>
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded-xl shrink-0 ${
                  isGoogleSignedIn ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                }`}>
                  {isGoogleSignedIn ? <CloudCheck className="w-5 h-5" /> : <Cloud className="w-5 h-5" />}
                </div>
                <div>
                  <h4 className="text-sm font-bold">
                    {isGoogleSignedIn ? "Cloud Sync Active" : "Progress Not Saved to Cloud"}
                  </h4>
                  <p className="text-xs leading-relaxed mt-0.5 opacity-90">
                    {isGoogleSignedIn
                      ? "All prayers, answered milestones, streak days, and pathway progress are securely backed up to your Google account."
                      : "Sign in with a Google/Gmail account so your daughter never loses her prayers, even if she closes the browser or changes devices."}
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-sacred-purple-light/40 border border-sacred-purple/10">
                <div className="flex justify-center mb-1 text-sacred-purple">
                  <Flame className="w-4 h-4 fill-sacred-purple" />
                </div>
                <div className="text-lg font-black text-slate-900 font-mono">{profile?.streakCount || 0}d</div>
                <div className="text-[10px] font-bold text-slate-500 uppercase">Streak</div>
              </div>

              <div className="p-3 rounded-2xl bg-sacred-pink-light/40 border border-sacred-pink/10">
                <div className="flex justify-center mb-1 text-sacred-pink">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="text-lg font-black text-slate-900 font-mono">{prayersCount}</div>
                <div className="text-[10px] font-bold text-slate-500 uppercase">Prayers</div>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                <div className="flex justify-center mb-1 text-emerald-600">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="text-lg font-black text-slate-900 font-mono">{answeredPrayersCount}</div>
                <div className="text-[10px] font-bold text-slate-500 uppercase">Answered</div>
              </div>
            </div>

            {/* Sign in or Sign out actions */}
            {!isGoogleSignedIn ? (
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onGoogleSignIn();
                  }}
                  disabled={isSigningIn}
                  className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-800 font-semibold py-3.5 px-4 rounded-2xl border-2 border-slate-200 shadow-sm hover:border-sacred-purple transition-all duration-200 cursor-pointer disabled:opacity-60"
                >
                  {isSigningIn ? (
                    <RefreshCw className="w-5 h-5 text-sacred-purple animate-spin" />
                  ) : (
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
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
                  <span>Sign in with Google to Save Progress</span>
                </button>
                <p className="text-[11px] text-center text-slate-500">
                  Any prayers already entered in this session will automatically be saved to your Google account!
                </p>
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onGoogleSignIn();
                  }}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Switch Google Account</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onSignOut();
                    onClose();
                  }}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
