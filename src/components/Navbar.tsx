"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Menu, Search, ShoppingBag, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useStore } from "@/context/StoreContext";

const NAV_LINKS = [
  { href: "/shop", label: "Shop All" },
  { href: "/#showroom", label: "Showroom" },
  { href: "/wholesale", label: "Wholesale" },
  { href: "/track", label: "Track Order" },
];

export function Navbar() {
  const pathname = usePathname();
  const {
    settings,
    bagSummary,
    wishlist,
    bagPulse,
    setBagOpen,
    setClosetOpen,
    setSearchOpen,
    setSizeGuideOpen,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip">
      {/* Crisp Lemon-Green & Deep Ink Announcement Bar */}
      <div className="bg-[#B8E639] text-[#111612] text-[9px] sm:text-[11px] tracking-[0.12em] sm:tracking-[0.2em] uppercase py-1.5 px-2.5 sm:px-4 text-center font-semibold leading-tight">
        {settings.announcementText}
      </div>

      {/* Pure White Editorial Navigation Bar */}
      <div className="bg-white/95 backdrop-blur-md border-b border-[#E5ECE0]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left Navigation */}
          <div className="flex items-center gap-4 lg:gap-6 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-1.5 -ml-1 text-[#111612] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav className="hidden md:flex items-center gap-6 lg:gap-7">
              {NAV_LINKS.map((link) => {
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`relative text-[11px] tracking-[0.18em] uppercase transition-colors py-1 ${
                      active
                        ? "text-[#111612] font-semibold"
                        : "text-[#5A655C] hover:text-[#111612]"
                    }`}
                  >
                    {link.label}
                    {active && (
                      <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] bg-[#8BC31F]" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Center Official Brand Logo */}
          <Link
            href="/"
            className="relative h-10 sm:h-12 w-24 sm:w-32 shrink-0 flex items-center justify-center"
            aria-label="Derby's Collection Home"
          >
            <Image
              src="/images/brand/derbys-logo.png"
              alt="Derby's Collection"
              fill
              priority
              sizes="128px"
              className="object-contain"
            />
          </Link>

          {/* Right Minimal Utilities */}
          <div className="flex items-center justify-end gap-1 sm:gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setSizeGuideOpen(true)}
              className="hidden lg:inline-block text-[11px] tracking-[0.16em] uppercase text-[#5A655C] hover:text-[#111612] mr-1 cursor-pointer"
            >
              Size Guide
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="p-1.5 sm:p-2 text-[#111612] hover:text-[#4A730B] transition-colors cursor-pointer"
              aria-label="Search outfits"
              title="Search"
            >
              <Search className="w-4 h-4 stroke-[1.75]" />
            </button>

            <button
              type="button"
              onClick={() => setClosetOpen(true)}
              className="relative p-1.5 sm:p-2 text-[#111612] hover:text-[#4A730B] transition-colors cursor-pointer"
              aria-label="Open saved closet"
              title="Saved Closet"
            >
              <Heart
                className={`w-4 h-4 stroke-[1.75] ${
                  wishlist.length > 0 ? "fill-[#8BC31F] text-[#4A730B]" : ""
                }`}
              />
              {wishlist.length > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-3.5 h-3.5 px-1 rounded-full bg-[#B8E639] text-[#111612] text-[9px] font-bold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </button>

            <motion.button
              key={bagPulse}
              initial={bagPulse > 0 ? { scale: 1.08 } : false}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 360, damping: 18 }}
              type="button"
              onClick={() => setBagOpen(true)}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-[#111612] text-white text-[10px] sm:text-[11px] tracking-[0.14em] uppercase font-medium hover:bg-[#1E2720] transition-colors cursor-pointer shrink-0"
              aria-label="Open shopping bag"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#B8E639]" />
              <span className="hidden sm:inline">Bag</span>
              <span className="text-[#B8E639] font-bold">
                ({bagSummary.totalSets})
              </span>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs md:hidden"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              className="fixed top-0 left-0 bottom-0 z-50 w-76 max-w-[85vw] bg-white p-6 flex flex-col justify-between shadow-2xl md:hidden"
            >
              <div>
                <div className="flex items-center justify-between pb-5 border-b border-[#E5ECE0]">
                  <div className="relative w-28 h-12">
                    <Image
                      src="/images/brand/derbys-logo.png"
                      alt="Derby's Collection"
                      fill
                      sizes="112px"
                      className="object-contain object-left"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="p-2"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <nav className="mt-6 flex flex-col divide-y divide-[#EFF4EA]">
                  {NAV_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="py-3.5 text-xs tracking-[0.18em] uppercase font-medium text-[#111612] hover:text-[#4A730B]"
                    >
                      {link.label}
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setClosetOpen(true);
                    }}
                    className="py-3.5 text-left text-xs tracking-[0.18em] uppercase font-medium text-[#4A730B]"
                  >
                    Saved Closet ({wishlist.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setSizeGuideOpen(true);
                    }}
                    className="py-3.5 text-left text-xs tracking-[0.18em] uppercase font-medium text-[#111612]"
                  >
                    Size Guide (L – 3XL)
                  </button>
                </nav>
              </div>

              <div className="pt-5 border-t border-[#E5ECE0] text-xs text-[#5A655C] space-y-1">
                <p className="font-semibold text-[#111612]">
                  Retail GH₵ {settings.defaultRetailPrice} · Wholesale GH₵{" "}
                  {settings.defaultWholesalePrice}
                </p>
                <p>
                  {settings.wholesaleMinSets}+ sets mix &amp; match ·{" "}
                  {settings.city}
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
