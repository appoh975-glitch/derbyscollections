"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppLink, formatGHS } from "@/lib/ghana";

export function BagDrawer() {
  const {
    cart,
    products,
    settings,
    isBagOpen,
    setBagOpen,
    updateQty,
    removeFromBag,
    addToBag,
    bagSummary,
  } = useStore();

  const inBagIds = new Set(cart.map((c) => c.productId));
  const pairSuggestion =
    products.find((p) => p.isActive && !inBagIds.has(p.id)) || products[0];

  const wholesaleProgress = Math.min(
    100,
    Math.round((bagSummary.totalSets / settings.wholesaleMinSets) * 100)
  );

  const quickWhatsAppText = [
    `Hello ${settings.storeName}! I want to order from my bag:`,
    "",
    ...cart.map(
      (item) =>
        `• ${item.name} (Size ${item.size}) × ${item.quantity} — ${formatGHS(
          (bagSummary.isWholesale ? item.wholesalePrice : item.retailPrice) *
            item.quantity
        )}`
    ),
    "",
    `Tier: ${bagSummary.pricingTier.toUpperCase()} (${bagSummary.totalSets} sets)`,
    `Estimated Subtotal: ${formatGHS(bagSummary.subtotal)}`,
    "Please help me complete delivery/payment.",
  ].join("\n");

  return (
    <AnimatePresence>
      {isBagOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setBagOpen(false)}
            className="fixed inset-0 z-50 bg-[#111814]/50 backdrop-blur-md"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-white shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#E2EAD8] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 text-[#4D7C0F]" />
                <h2 className="text-sm font-bold tracking-[0.16em] uppercase text-[#111814]">
                  Your Bag ({bagSummary.totalSets})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F8FAF5] text-[#525E56] cursor-pointer"
                aria-label="Close bag"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Lemon-Green Wholesale Progress Bar */}
            <div className="px-6 py-3.5 bg-[#F8FAF5] border-b border-[#E2EAD8]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                {bagSummary.isWholesale ? (
                  <span className="font-semibold text-[#4A730B]">
                    Wholesale Rate Applied ({formatGHS(settings.defaultWholesalePrice)}/set)
                  </span>
                ) : (
                  <span className="text-[#111612]">
                    Add{" "}
                    <strong>
                      {bagSummary.setsNeededForWholesale} more set
                      {bagSummary.setsNeededForWholesale > 1 ? "s" : ""}
                    </strong>{" "}
                    for{" "}
                    <strong className="text-[#4A730B]">
                      {formatGHS(settings.defaultWholesalePrice)} Wholesale
                    </strong>
                  </span>
                )}
                <span className="text-[11px] font-semibold text-[#4A730B]">
                  {bagSummary.totalSets}/{settings.wholesaleMinSets}
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#E5ECE0] overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${wholesaleProgress}%` }}
                  transition={{ type: "spring", stiffness: 200, damping: 26 }}
                  className={`h-full ${
                    bagSummary.isWholesale ? "bg-[#4A730B]" : "bg-[#B8E639]"
                  }`}
                />
              </div>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-14 h-14 rounded-full bg-[#F3F8EA] border border-[#C4F03B] flex items-center justify-center mb-4">
                    <ShoppingBag className="w-6 h-6 text-[#4D7C0F]" />
                  </div>
                  <p className="font-display text-2xl text-[#111814] mb-1">
                    Your fitting bag is empty
                  </p>
                  <p className="text-xs text-[#525E56] max-w-xs mb-6">
                    Pick any 2-piece co-ord from the showroom. Retail is{" "}
                    {formatGHS(settings.defaultRetailPrice)} — or mix{" "}
                    {settings.wholesaleMinSets}+ sets for{" "}
                    {formatGHS(settings.defaultWholesalePrice)} wholesale.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBagOpen(false)}
                    className="px-6 py-3 rounded-full bg-[#111814] text-[#C4F03B] text-xs tracking-[0.14em] uppercase font-bold hover:bg-[#1E2A22] cursor-pointer"
                  >
                    Back to Showroom
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {cart.map((item) => {
                      const activeUnitPrice = bagSummary.isWholesale
                        ? item.wholesalePrice
                        : item.retailPrice;
                      return (
                        <div
                          key={`${item.productId}-${item.size}`}
                          className="flex gap-3.5 pb-4 border-b border-[#ECF2E4]"
                        >
                          <div className="relative w-20 h-24 rounded-xl overflow-hidden bg-[#F8FAF5] border border-[#E2EAD8] shrink-0">
                            <Image
                              src={item.rackImage}
                              alt={item.name}
                              fill
                              sizes="80px"
                              className="object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-[#111814] leading-snug line-clamp-1">
                                  {item.name}
                                </p>
                                <p className="text-xs text-[#525E56] mt-0.5">
                                  Size <strong className="text-[#111814]">{item.size}</strong> ·{" "}
                                  {item.colorName}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  removeFromBag(item.productId, item.size)
                                }
                                className="p-1 text-[#525E56] hover:text-red-600 cursor-pointer"
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between mt-3">
                              <div className="inline-flex items-center border border-[#E2EAD8] rounded-full bg-[#F8FAF5]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQty(item.productId, item.size, -1)
                                  }
                                  className="w-7 h-7 flex items-center justify-center text-[#111814] hover:bg-white rounded-full cursor-pointer"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-7 text-center text-xs font-bold">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQty(item.productId, item.size, 1)
                                  }
                                  className="w-7 h-7 flex items-center justify-center text-[#111814] hover:bg-white rounded-full cursor-pointer"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="text-right">
                                {bagSummary.isWholesale && (
                                  <span className="text-[10px] line-through text-[#525E56] mr-1.5">
                                    {formatGHS(item.retailPrice * item.quantity)}
                                  </span>
                                )}
                                <span className="text-sm font-bold text-[#111814]">
                                  {formatGHS(activeUnitPrice * item.quantity)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pair With */}
                  {pairSuggestion && (
                    <div className="pt-2">
                      <p className="text-[10px] tracking-[0.2em] uppercase font-semibold text-[#5A655C] mb-2.5">
                        Pair With
                      </p>
                      <div className="p-3 bg-[#F7FAF2] border border-[#E5ECE0] flex items-center gap-3">
                        <div className="relative w-14 h-16 rounded-lg overflow-hidden bg-white border border-[#E2EAD8] shrink-0">
                          <Image
                            src={pairSuggestion.rackImage}
                            alt={pairSuggestion.shortName}
                            fill
                            sizes="56px"
                            className="object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-[#111814] truncate">
                            {pairSuggestion.shortName}
                          </p>
                          <p className="text-[11px] text-[#525E56]">
                            {formatGHS(
                              bagSummary.totalSets + 1 >=
                                settings.wholesaleMinSets
                                ? pairSuggestion.wholesalePrice
                                : pairSuggestion.retailPrice
                            )}{" "}
                            · Size XL
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToBag(pairSuggestion, "XL", 1)}
                          className="px-3 py-1.5 rounded-full bg-[#111814] text-[#C4F03B] text-[10px] tracking-[0.12em] uppercase font-bold hover:bg-[#1E2A22] cursor-pointer shrink-0"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            {cart.length > 0 && (
              <div className="p-6 border-t border-[#E2EAD8] bg-[#F8FAF5] space-y-3">
                <div className="space-y-1 text-xs">
                  {bagSummary.savings > 0 && (
                    <div className="flex justify-between text-[#3B610B] font-bold">
                      <span>Wholesale Savings</span>
                      <span>-{formatGHS(bagSummary.savings)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline text-sm font-bold text-[#111814]">
                    <span>Estimated Subtotal</span>
                    <span className="text-lg">{formatGHS(bagSummary.subtotal)}</span>
                  </div>
                  <p className="text-[11px] text-[#525E56]">
                    Have a promo code like <strong>DERBY10</strong>? Apply it at
                    checkout.
                  </p>
                </div>

                <Link
                  href="/checkout"
                  onClick={() => setBagOpen(false)}
                  className="w-full py-3.5 px-5 bg-[#111612] text-white text-[11px] tracking-[0.18em] uppercase font-semibold flex items-center justify-center gap-2 hover:bg-[#1E2720] transition-colors"
                >
                  Checkout · MoMo / Card
                  <ArrowRight className="w-4 h-4 text-[#B8E639]" />
                </Link>

                <a
                  href={buildWhatsAppLink(
                    settings.whatsappNumber,
                    quickWhatsAppText
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-5 bg-[#25D366] text-white text-[11px] tracking-[0.16em] uppercase font-semibold flex items-center justify-center gap-2 hover:brightness-95 transition-all"
                >
                  <Image
                    src="/images/payments/whatsapp.svg"
                    alt="WhatsApp"
                    width={16}
                    height={16}
                  />
                  Order Directly on WhatsApp
                </a>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
