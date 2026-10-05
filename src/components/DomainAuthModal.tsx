import React, { useState } from "react";
import { X, Copy, Check, ExternalLink, ShieldCheck, AlertCircle, Sparkles } from "lucide-react";
import { UserProfile } from "../firebase";

interface DomainAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  onUpdateProfileName: (newName: string) => Promise<void>;
}

export function DomainAuthModal({
  isOpen,
  onClose,
  profile,
  onUpdateProfileName
}: DomainAuthModalProps) {
  const [copied, setCopied] = useState(false);
  const [nameInput, setNameInput] = useState(profile?.displayName || "Laura");
  const [nameSaved, setNameSaved] = useState(false);

  if (!isOpen) return null;

  const currentHostname = typeof window !== "undefined" ? window.location.hostname : "";
  const firebaseProjectId = "gen-lang-client-0058238397";
  const consoleAuthUrl = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`;

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentHostname);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameInput.trim()) {
      await onUpdateProfileName(nameInput.trim());
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-linear-to-r from-amber-50 to-orange-50 border-b border-amber-200/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-700">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Authorize Domain for Google Sign-In</h3>
              <p className="text-xs text-slate-500">Firebase Authentication Security Rule</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-white/80 rounded-full transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Explanation */}
          <div className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
            <strong className="text-slate-900 font-semibold block mb-1">Why did this error happen?</strong>
            Firebase Google Sign-In requires every web domain running your application to be registered in your Firebase project's <strong>Authorized domains</strong> list. Because this app is running on a secure Cloud Run preview URL, that specific domain needs to be added once.
          </div>

          {/* Current Domain Box */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Your App's Current Domain:
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-slate-100 border border-slate-300 text-slate-800 font-mono text-xs px-3 py-2 rounded-xl truncate select-all">
                {currentHostname}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-2 bg-sacred-purple hover:bg-sacred-purple/90 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 active:scale-95"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-white" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Simple 3-step Instructions */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Quick 3-Step Setup:
            </h4>
            <ol className="space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-sacred-purple/10 text-sacred-purple font-bold flex items-center justify-center shrink-0 mt-0.5 text-[10px]">1</span>
                <div>
                  Open the{" "}
                  <a 
                    href={consoleAuthUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-sacred-purple font-semibold underline inline-flex items-center gap-0.5 hover:text-sacred-purple/80"
                  >
                    Firebase Auth Settings
                    <ExternalLink className="w-3 h-3 inline" />
                  </a>{" "}
                  for your project (<span className="font-mono text-[11px]">{firebaseProjectId}</span>).
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-sacred-purple/10 text-sacred-purple font-bold flex items-center justify-center shrink-0 mt-0.5 text-[10px]">2</span>
                <div>
                  Scroll to the <strong>Authorized domains</strong> section and click <strong>Add domain</strong>.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-sacred-purple/10 text-sacred-purple font-bold flex items-center justify-center shrink-0 mt-0.5 text-[10px]">3</span>
                <div>
                  Paste the copied domain and click <strong>Save</strong>. Then return here and click <strong>Sign in with Google</strong>!
                </div>
              </li>
            </ol>
          </div>

          {/* Safe Local Storage Assurance */}
          <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-900 leading-relaxed">
              <strong className="font-bold block text-emerald-950">Your Prayers Are 100% Safe</strong>
              All your prayers, answered prayer testimonies, streaks, and faith progress are already saved in your browser's persistent storage. You can continue using PrayerLife without signing in!
            </div>
          </div>

          {/* Quick Profile Name Customization */}
          <div className="pt-2 border-t border-slate-100">
            <form onSubmit={handleSaveName} className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">
                Personalize Your Local Name:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Your Name (e.g. Laura)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-sacred-purple"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  {nameSaved ? "Saved!" : "Save Name"}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-sacred-purple hover:bg-sacred-purple/90 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Understood, Continue Praying
          </button>
        </div>
      </div>
    </div>
  );
}
