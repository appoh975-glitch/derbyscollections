"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Search, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatGHS } from "@/lib/ghana";

const QUICK_TAGS = [
  "Emerald",
  "Burgundy",
  "Black",
  "Camel",
  "White",
  "Peacock",
  "Patchwork",
  "3XL",
];

export function SearchModal() {
  const { products, isSearchOpen, setSearchOpen } = useStore();
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const active = products.filter((p) => p.isActive);
    if (!q) return active.slice(0, 6);
    return active.filter((p) => {
      if (["l", "xl", "2xl", "3xl"].includes(q)) {
        const sz = q.toUpperCase() as "L" | "XL" | "2XL" | "3XL";
        return (p.stock[sz] ?? 0) > 0;
      }
      return `${p.name} ${p.colorName} ${p.collectionLabel} ${p.description}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, query]);

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 z-50 bg-[#111814]/55 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.98 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="fixed z-50 top-6 sm:top-12 left-1/2 -translate-x-1/2 w-[94vw] max-w-2xl bg-white shadow-2xl border border-[#E5ECE0] overflow-hidden"
          >
            <div className="p-4 sm:p-5 border-b border-[#E2EAD8] flex items-center gap-3">
              <Search className="w-5 h-5 text-[#4D7C0F] shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search color, style, or size (e.g. Emerald, Peacock, 3XL)..."
                className="flex-1 text-sm text-[#111814] placeholder:text-[#525E56]/70 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F8FAF5] cursor-pointer"
                aria-label="Close search"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 pt-3 pb-2 flex items-center gap-1.5 flex-wrap bg-[#F8FAF5] border-b border-[#E2EAD8]">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#525E56] mr-1">
                Quick:
              </span>
              {QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setQuery(tag)}
                  className="px-2.5 py-1 rounded-full bg-white hover:bg-[#C4F03B] border border-[#E2EAD8] text-[11px] font-semibold text-[#111814] transition-colors cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-4 sm:p-5">
              {results.length === 0 ? (
                <p className="text-center text-sm text-[#525E56] py-10">
                  No outfits found for &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {results.map((item) => (
                    <Link
                      key={item.id}
                      href={`/product/${item.slug}`}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#F8FAF5] hover:bg-[#EFF6E4] border border-transparent hover:border-[#C4F03B] transition-all"
                    >
                      <div className="relative w-14 h-16 rounded-xl overflow-hidden bg-white shrink-0 border border-[#E2EAD8]">
                        <Image
                          src={item.rackImage}
                          alt={item.shortName}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#111814] truncate">
                          {item.shortName}
                        </p>
                        <p className="text-[11px] text-[#525E56]">
                          {item.collectionLabel}
                        </p>
                        <p className="text-xs font-bold text-[#4D7C0F] mt-0.5">
                          {formatGHS(item.retailPrice)}{" "}
                          <span className="text-[10px] font-normal text-[#525E56]">
                            · Whls {formatGHS(item.wholesalePrice)}
                          </span>
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#525E56] shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
