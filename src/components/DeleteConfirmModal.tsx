"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trash2, X, Loader2, ShieldAlert } from "lucide-react";

interface DeleteConfirmModalProps {
  open: boolean;
  busy?: boolean;
  eyebrow?: string;
  title?: string;
  highlight?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Derby's Collection Brand-Matched Animated Delete Confirmation Modal
 * Replaces native browser confirm dialogs with a crisp obsidian, lemon-green & crimson modal.
 */
export function DeleteConfirmModal({
  open,
  busy = false,
  eyebrow = "Confirm Permanent Delete",
  title = "Delete this item?",
  highlight = "",
  description = "This action cannot be undone.",
  confirmLabel = "Delete Permanently",
  cancelLabel = "Keep It",
  onConfirm,
  onClose,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => !busy && onClose()}
          className="fixed inset-0 z-[120] bg-[#0B0F0C]/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-white border border-[#E5ECE0] shadow-[0_24px_65px_rgba(11,15,12,0.45)] overflow-hidden"
          >
            {/* Animated Crimson & Lemon Shimmer Accent */}
            <div className="relative h-1.5 w-full bg-red-600 overflow-hidden">
              <motion.div
                aria-hidden="true"
                initial={{ x: "-100%" }}
                animate={{ x: "220%" }}
                transition={{
                  repeat: Infinity,
                  repeatDelay: 2.2,
                  duration: 1.8,
                  ease: "easeInOut",
                }}
                className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-[#B8E639]/85 to-transparent"
              />
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative flex items-center justify-center w-11 h-11 bg-red-50 border border-red-200 shrink-0">
                    <motion.span
                      aria-hidden="true"
                      animate={{
                        scale: [1, 1.32, 1],
                        opacity: [0.45, 0, 0.45],
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 2.1,
                        ease: "easeInOut",
                      }}
                      className="absolute inset-0 border-2 border-red-500/40"
                    />
                    <motion.div
                      initial={{ rotate: -14, scale: 0.85 }}
                      animate={{ rotate: 0, scale: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 360,
                        damping: 18,
                        delay: 0.05,
                      }}
                    >
                      <Trash2 className="w-5 h-5 text-red-600" />
                    </motion.div>
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] text-red-600">
                      <ShieldAlert className="w-3 h-3" />
                      {eyebrow}
                    </span>
                    <h3 className="font-display text-lg sm:text-xl font-semibold text-[#111612] leading-snug mt-0.5">
                      {title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={onClose}
                  aria-label="Close confirmation"
                  className="p-1.5 text-[#5A655C] hover:text-[#111612] hover:bg-[#F7FAF2] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {highlight && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 }}
                  className="px-3.5 py-2.5 bg-[#F7FAF2] border-l-4 border-l-[#111612] border border-[#E5ECE0] text-xs font-bold text-[#111612] break-words"
                >
                  {highlight}
                </motion.div>
              )}

              <p className="text-xs sm:text-[13px] text-[#5A655C] leading-relaxed">
                {description}
              </p>

              <div className="pt-1 flex flex-col gap-2">
                <motion.button
                  whileTap={{ scale: busy ? 1 : 0.98 }}
                  type="button"
                  disabled={busy}
                  onClick={onConfirm}
                  className="w-full py-3 px-4 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  <span>{busy ? "Deleting..." : confirmLabel}</span>
                </motion.button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={onClose}
                  className="w-full py-2.5 px-4 border border-[#E5ECE0] hover:bg-[#F7FAF2] text-[#111612] disabled:opacity-50 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {cancelLabel}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
