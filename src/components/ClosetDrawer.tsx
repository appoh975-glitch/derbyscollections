"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Plus, Trash2, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatGHS } from "@/lib/ghana";

export function ClosetDrawer() {
  const {
    products,
    settings,
    wishlist,
    toggleWishlist,
    isClosetOpen,
    setClosetOpen,
    addToBag,
  } = useStore();

  const savedProducts = products.filter((p) => wishlist.includes(p.id));
  const qualifiesWholesale = savedProducts.length >= settings.wholesaleMinSets;

  const handleAddAllToBag = () => {
    savedProducts.forEach((prod, idx) => {
      addToBag(prod, "XL", 1, idx === savedProducts.length - 1);
    });
    setClosetOpen(false);
  };

  return (
    <AnimatePresence>
      {isClosetOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setClosetOpen(false)}
            className="fixed inset-0 z-50 bg-[#111814]/50 backdrop-blur-md"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-white shadow-2xl flex flex-col"
          >
            <div className="px-6 py-5 border-b border-[#E2EAD8] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Heart className="w-4 h-4 text-[#4D7C0F] fill-[#C4F03B]" />
                <h2 className="text-sm font-bold tracking-[0.16em] uppercase text-[#111814]">
                  My Saved Closet ({savedProducts.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setClosetOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F8FAF5] cursor-pointer"
                aria-label="Close closet"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3 bg-[#F8FAF5] border-b border-[#E2EAD8] text-xs">
              {qualifiesWholesale ? (
                <p className="font-semibold text-[#4A730B]">
                  Your saved looks qualify for{" "}
                  {formatGHS(settings.defaultWholesalePrice)}/set Wholesale.
                </p>
              ) : (
                <p className="text-[#525E56]">
                  Save{" "}
                  <strong className="text-[#111814]">
                    {settings.wholesaleMinSets}+ outfits
                  </strong>{" "}
                  and move them all to your bag to unlock{" "}
                  <strong className="text-[#4D7C0F]">
                    {formatGHS(settings.defaultWholesalePrice)} Wholesale
                  </strong>
                  .
                </p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {savedProducts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-14 h-14 rounded-full bg-[#F8FAF5] border border-[#E2EAD8] flex items-center justify-center mb-4">
                    <Heart className="w-6 h-6 text-[#4D7C0F]" />
                  </div>
                  <p className="font-display text-2xl text-[#111814]">
                    Your personal closet is empty
                  </p>
                  <p className="text-xs text-[#525E56] mt-1 max-w-xs">
                    Tap the heart icon on any outfit in the Showroom or Shop to
                    compare your favorites here.
                  </p>
                </div>
              ) : (
                savedProducts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#F8FAF5] border border-[#E2EAD8]"
                  >
                    <Link
                      href={`/product/${item.slug}`}
                      onClick={() => setClosetOpen(false)}
                      className="relative w-16 h-20 rounded-xl overflow-hidden bg-white border border-[#E2EAD8] shrink-0"
                    >
                      <Image
                        src={item.rackImage}
                        alt={item.shortName}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={() => setClosetOpen(false)}
                        className="text-sm font-semibold text-[#111814] truncate block hover:text-[#4D7C0F]"
                      >
                        {item.shortName}
                      </Link>
                      <p className="text-xs text-[#4D7C0F] font-bold mt-0.5">
                        {formatGHS(
                          qualifiesWholesale
                            ? item.wholesalePrice
                            : item.retailPrice
                        )}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => addToBag(item, "XL", 1)}
                          className="px-3 py-1 rounded-full bg-[#111814] text-[#C4F03B] text-[10px] uppercase tracking-wider font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Add XL
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleWishlist(item.id)}
                          className="p-1 text-[#525E56] hover:text-red-600 cursor-pointer"
                          aria-label="Remove from closet"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {savedProducts.length > 0 && (
              <div className="p-6 border-t border-[#E2EAD8] bg-[#F8FAF5]">
                <button
                  type="button"
                  onClick={handleAddAllToBag}
                  className="w-full py-3.5 rounded-full bg-[#111814] hover:bg-[#1E2A22] text-[#C4F03B] text-xs tracking-[0.16em] uppercase font-bold cursor-pointer transition-colors"
                >
                  {qualifiesWholesale
                    ? `Add All ${savedProducts.length} Sets at Wholesale (${formatGHS(
                        savedProducts.length * settings.defaultWholesalePrice
                      )})`
                    : `Move All ${savedProducts.length} Set(s) to Bag`}
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
