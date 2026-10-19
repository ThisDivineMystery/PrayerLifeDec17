import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ShieldAlert, Copy, Check, X, ExternalLink } from "lucide-react";

interface UnauthorizedDomainModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function UnauthorizedDomainModal({ isOpen, onClose }: UnauthorizedDomainModalProps) {
  const [copied, setCopied] = useState(false);
  const currentDomain = typeof window !== "undefined" ? window.location.hostname : "";

  if (!isOpen) return null;

  const handleCopy = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(currentDomain);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-amber-200 p-6 sm:p-8 space-y-5 text-left relative"
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-start gap-3">
            <div className="p-3 bg-amber-100 text-amber-800 rounded-2xl shrink-0 mt-0.5">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold font-display text-slate-900">
                Authorized Domain Setup Needed
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Firebase Authentication requires authorizing this web address.
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs text-slate-700 leading-relaxed bg-amber-50/70 p-4 rounded-2xl border border-amber-200/80">
            <p className="font-medium">
              To enable Google Sign-In for this web address, add this domain in your Firebase settings:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-600 pl-1 font-sans">
              <li>Open your <strong>Firebase Console</strong></li>
              <li>Go to <strong>Authentication</strong> → <strong>Settings</strong> tab</li>
              <li>Under <strong>Authorized domains</strong>, click <strong>Add domain</strong></li>
              <li>Paste the domain shown below and save</li>
            </ol>
          </div>

          {/* Domain Box with Copy */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Current App Domain
            </label>
            <div className="flex items-center gap-2 p-2.5 bg-slate-100 rounded-xl border border-slate-200 font-mono text-xs text-slate-800 break-all select-all">
              <span className="flex-1">{currentDomain}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-slate-700 font-sans font-semibold text-xs flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer shadow-xs"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : "Copy Domain"}</span>
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs rounded-xl transition-colors cursor-pointer shadow-sm"
            >
              Close and Continue Locally
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
