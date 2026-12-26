"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Ruler, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { SIZE_GUIDE_GHANA } from "@/lib/ghana";

export function SizeGuideModal() {
  const { isSizeGuideOpen, setSizeGuideOpen } = useStore();

  return (
    <AnimatePresence>
      {isSizeGuideOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSizeGuideOpen(false)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-xl bg-white shadow-2xl border border-[#E5ECE0] overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-[#E5ECE0] flex items-center justify-between bg-[#F7FAF2]">
              <div className="flex items-center gap-2.5">
                <Ruler className="w-4 h-4 text-[#4A730B]" />
                <h3 className="font-display text-2xl font-medium text-[#111612]">
                  Size Guide (L – 3XL)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                className="p-1.5 hover:bg-black/5 cursor-pointer"
                aria-label="Close size guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-[#5A655C] leading-relaxed">
                All Derby&apos;s Collection 2-piece sets feature a relaxed
                tailored cut and an elastic drawstring waist. Between sizes?
                Pick your usual Ghanaian size or size up for a looser fit.
              </p>

              <div className="overflow-x-auto border border-[#E5ECE0]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FAF2] text-[#5A655C] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-3.5">Size</th>
                      <th className="py-3 px-3.5">Chest</th>
                      <th className="py-3 px-3.5">Waist</th>
                      <th className="py-3 px-3.5">Trouser</th>
                      <th className="py-3 px-3.5">Fit Guide</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF4EA]">
                    {SIZE_GUIDE_GHANA.map((row) => (
                      <tr key={row.size} className="hover:bg-[#F7FAF2]/70">
                        <td className="py-3 px-3.5 font-semibold text-[#111612]">
                          {row.size}
                        </td>
                        <td className="py-3 px-3.5">{row.chestIn}</td>
                        <td className="py-3 px-3.5">{row.waistIn}</td>
                        <td className="py-3 px-3.5">{row.trouserLenIn}</td>
                        <td className="py-3 px-3.5 text-[#5A655C]">
                          {row.fitNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-3.5 bg-[#F7FAF2] border border-[#E5ECE0] text-xs text-[#111612]">
                <strong>Size Exchange:</strong> Unworn sets with tags intact can
                be exchanged for another size within 48 hours of delivery in
                Ghana.
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
