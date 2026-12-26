"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Heart,
  Plus,
  Ruler,
  Shirt,
  User,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatGHS } from "@/lib/ghana";
import { ALL_SIZES, SizeCode } from "@/types/store";

export function QuickViewModal() {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToBag,
    wishlist,
    toggleWishlist,
    setSizeGuideOpen,
    settings,
  } = useStore();
  const [size, setSize] = useState<SizeCode>("XL");
  const [view, setView] = useState<"model" | "rack">("model");

  if (!quickViewProduct) return null;

  const isSaved = wishlist.includes(quickViewProduct.id);
  const stock = quickViewProduct.stock[size] ?? 0;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setQuickViewProduct(null)}
        className="fixed inset-0 z-50 bg-[#111814]/60 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ type: "spring", damping: 28, stiffness: 320 }}
        className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[94vw] max-w-3xl max-h-[90vh] overflow-y-auto bg-white shadow-2xl border border-[#E5ECE0] grid grid-cols-1 md:grid-cols-2"
      >
        {/* Left Visual */}
        <div className="relative min-h-[340px] bg-gradient-to-b from-[#F5F9EF] to-[#EAF1E0] flex items-center justify-center p-4">
          <div className="relative w-full aspect-[3/4] max-h-[420px]">
            {view === "model" ? (
              <Image
                src={quickViewProduct.modelImage}
                alt={quickViewProduct.name}
                fill
                sizes="380px"
                className="object-contain object-bottom drop-shadow-[0_14px_24px_rgba(0,0,0,0.2)]"
              />
            ) : (
              <Image
                src={quickViewProduct.rackImage}
                alt={quickViewProduct.name}
                fill
                sizes="380px"
                className="object-cover rounded-2xl"
              />
            )}
          </div>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex p-1 rounded-full bg-white/90 border border-[#E2EAD8] shadow-md">
            <button
              type="button"
              onClick={() => setView("model")}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                view === "model"
                  ? "bg-[#111814] text-[#C4F03B]"
                  : "text-[#111814]"
              }`}
            >
              <User className="w-3 h-3" /> Model
            </button>
            <button
              type="button"
              onClick={() => setView("rack")}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                view === "rack"
                  ? "bg-[#111814] text-[#C4F03B]"
                  : "text-[#111814]"
              }`}
            >
              <Shirt className="w-3 h-3" /> Rack
            </button>
          </div>
        </div>

        {/* Right Info */}
        <div className="p-6 sm:p-7 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] tracking-[0.2em] uppercase text-[#4D7C0F] font-bold">
                  {quickViewProduct.collectionLabel}
                </p>
                <h3 className="font-display text-3xl font-semibold text-[#111814] mt-0.5 leading-tight">
                  {quickViewProduct.shortName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickViewProduct(null)}
                className="p-1.5 rounded-full hover:bg-[#F8FAF5] cursor-pointer"
                aria-label="Close quick view"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 flex items-baseline gap-3">
              <span className="text-2xl font-bold text-[#111814]">
                {formatGHS(quickViewProduct.retailPrice)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EFF7E1] border border-[#C4F03B] text-[#3B610B] text-xs font-bold">
                Wholesale {formatGHS(quickViewProduct.wholesalePrice)} (
                {settings.wholesaleMinSets}+)
              </span>
            </div>

            <p className="text-xs text-[#525E56] mt-3 leading-relaxed">
              {quickViewProduct.description}
            </p>

            {/* Size Selector */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#111814]">
                  Size (L – 3XL): <strong className="text-[#4D7C0F]">{size}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="text-[11px] text-[#525E56] hover:text-[#111814] inline-flex items-center gap-1 underline cursor-pointer"
                >
                  <Ruler className="w-3 h-3 text-[#4D7C0F]" /> Size Guide
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {ALL_SIZES.map((sz) => {
                  const avail = (quickViewProduct.stock[sz] ?? 0) > 0;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={!avail}
                      onClick={() => setSize(sz)}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        !avail
                          ? "bg-[#F8FAF5] text-[#525E56]/40 border-[#E2EAD8] line-through"
                          : size === sz
                          ? "bg-[#111814] text-[#C4F03B] border-[#111814]"
                          : "bg-white text-[#111814] border-[#E2EAD8] hover:border-[#4D7C0F]"
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="flex gap-2">
              <button
                type="button"
                disabled={stock <= 0}
                onClick={() => {
                  addToBag(quickViewProduct, size, 1);
                  setQuickViewProduct(null);
                }}
                className="flex-1 py-3.5 rounded-full bg-[#111814] hover:bg-[#1E2A22] text-[#C4F03B] text-xs tracking-[0.14em] uppercase font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add to Bag
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(quickViewProduct.id)}
                className={`w-12 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                  isSaved
                    ? "bg-[#C4F03B] border-[#C4F03B] text-[#111814]"
                    : "bg-white border-[#E2EAD8] text-[#111814] hover:border-[#4D7C0F]"
                }`}
                aria-label="Save to closet"
              >
                <Heart className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
              </button>
            </div>

            <Link
              href={`/product/${quickViewProduct.slug}`}
              onClick={() => setQuickViewProduct(null)}
              className="w-full py-2.5 rounded-full bg-[#F8FAF5] hover:bg-[#EFF7E1] border border-[#E2EAD8] text-[#111814] text-xs font-semibold flex items-center justify-center gap-1"
            >
              Open Full Product Page &amp; Fabric Zoom
              <ArrowUpRight className="w-3.5 h-3.5 text-[#4D7C0F]" />
            </Link>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
