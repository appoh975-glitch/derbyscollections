"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Moon,
  Pause,
  Play,
  Plus,
  Ruler,
  Shirt,
  Sun,
  Tag,
  User,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { COLLECTION_META } from "@/lib/catalog";
import {
  buildSingleItemWhatsAppMessage,
  buildWhatsAppLink,
  formatGHS,
} from "@/lib/ghana";
import { ALL_SIZES, CollectionSlug, Product, SizeCode } from "@/types/store";

export function InteractiveShowroom() {
  const {
    products,
    settings,
    wishlist,
    toggleWishlist,
    addToBag,
    pricingMode,
    setPricingMode,
    lightingMode,
    setLightingMode,
    setSizeGuideOpen,
  } = useStore();

  const [activeCollection, setActiveCollection] = useState<
    "all" | CollectionSlug
  >("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [selectedSize, setSelectedSize] = useState<SizeCode>("XL");
  const [viewMode, setViewMode] = useState<"model" | "rack">("model");
  const [autoPlay, setAutoPlay] = useState<boolean>(
    settings.showroomAutoplay ?? true
  );
  const [showEntrance, setShowEntrance] = useState(false);

  useEffect(() => {
    try {
      const seen = window.sessionStorage.getItem("derbys_showroom_entered");
      if (!seen) {
        setShowEntrance(true);
        window.sessionStorage.setItem("derbys_showroom_entered", "1");
        const timer = setTimeout(() => setShowEntrance(false), 900);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore
    }
  }, []);

  const showroomItems = useMemo(() => {
    const active = products.filter((p) => p.isActive && p.featuredInShowroom);
    const list =
      activeCollection === "all"
        ? active
        : active.filter((p) => p.collection === activeCollection);
    return list.length > 0 ? list : products;
  }, [products, activeCollection]);

  const safeIndex =
    showroomItems.length > 0
      ? ((activeIndex % showroomItems.length) + showroomItems.length) %
        showroomItems.length
      : 0;

  const currentProduct: Product | undefined = showroomItems[safeIndex];

  const stepCarousel = useCallback((delta: number) => {
    setDirection(delta >= 0 ? 1 : -1);
    setActiveIndex((prev) => prev + delta);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "ArrowRight") stepCarousel(1);
      if (e.key === "ArrowLeft") stepCarousel(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stepCarousel]);

  useEffect(() => {
    if (!autoPlay) return;
    const id = setInterval(() => stepCarousel(1), 3800);
    return () => clearInterval(id);
  }, [autoPlay, stepCarousel]);

  const handleCategoryChange = (slug: "all" | CollectionSlug) => {
    setActiveCollection(slug);
    setActiveIndex(0);
    setDirection(1);
  };

  if (!currentProduct) return null;

  const getOffsetProduct = (offset: number): Product | null => {
    if (showroomItems.length <= 1) return null;
    if (Math.abs(offset) >= showroomItems.length) return null;
    const idx =
      (safeIndex + offset + showroomItems.length * 10) % showroomItems.length;
    return showroomItems[idx];
  };

  const leftFar = showroomItems.length >= 5 ? getOffsetProduct(-2) : null;
  const leftNear = showroomItems.length >= 2 ? getOffsetProduct(-1) : null;
  const rightNear = showroomItems.length >= 3 ? getOffsetProduct(1) : null;
  const rightFar = showroomItems.length >= 4 ? getOffsetProduct(2) : null;

  const isEvening = lightingMode === "evening";
  const isSaved = wishlist.includes(currentProduct.id);
  const displayPrice =
    pricingMode === "wholesale"
      ? currentProduct.wholesalePrice
      : currentProduct.retailPrice;

  const stockForSize = currentProduct.stock[selectedSize] ?? 0;

  const waUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    buildSingleItemWhatsAppMessage({
      name: currentProduct.name,
      size: selectedSize,
      quantity: pricingMode === "wholesale" ? settings.wholesaleMinSets : 1,
      unitPrice: displayPrice,
      isWholesale: pricingMode === "wholesale",
      storeName: settings.storeName,
    })
  );

  return (
    <section
      id="showroom"
      className="relative w-full max-w-full h-[82svh] min-h-[560px] max-h-[820px] overflow-hidden select-none bg-[#111612]"
    >
      {/* First-Visit Branded Boutique Doors Reveal */}
      <AnimatePresence>
        {showEntrance && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 z-40 pointer-events-none flex"
          >
            <motion.div
              initial={{ x: 0 }}
              animate={{ x: "-100%" }}
              transition={{
                duration: 0.85,
                ease: [0.22, 1, 0.36, 1],
                delay: 0.12,
              }}
              className="w-1/2 h-full bg-[#111612] border-r border-[#B8E639]/40"
            />
            <motion.div
              initial={{ x: 0 }}
              animate={{ x: "100%" }}
              transition={{
                duration: 0.85,
                ease: [0.22, 1, 0.36, 1],
                delay: 0.12,
              }}
              className="w-1/2 h-full bg-[#111612] border-l border-[#B8E639]/40"
            />
            <motion.div
              initial={{ opacity: 1, scale: 1 }}
              animate={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <div className="relative w-44 h-28">
                <Image
                  src="/images/brand/derbys-logo-white.png"
                  alt="Derby's Collection"
                  fill
                  priority
                  sizes="176px"
                  className="object-contain"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Showroom Architecture Backdrops — Gallery White Balanced in Daylight */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/showroom/showroom-daylight.jpg"
          alt="Derby's Collection Daylight Showroom"
          fill
          priority
          sizes="100vw"
          className={`hidden md:block object-cover object-center transition-opacity duration-700 brightness-[1.07] saturate-[0.72] contrast-[1.02] ${
            isEvening ? "opacity-0" : "opacity-100"
          }`}
        />
        <Image
          src="/images/showroom/showroom-evening.jpg"
          alt="Derby's Collection Evening Showroom"
          fill
          priority
          sizes="100vw"
          className={`hidden md:block object-cover object-center transition-opacity duration-700 ${
            isEvening ? "opacity-100" : "opacity-0"
          }`}
        />
        <Image
          src="/images/showroom/showroom-mobile.jpg"
          alt="Derby's Collection Mobile Showroom"
          fill
          priority
          sizes="100vw"
          className={`md:hidden object-cover object-center transition-all duration-700 ${
            isEvening
              ? "brightness-[0.38] contrast-115 saturate-90"
              : "brightness-[1.07] saturate-[0.72]"
          }`}
        />
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            isEvening
              ? "bg-gradient-to-b from-black/35 via-transparent to-black/60"
              : "bg-gradient-to-b from-white/15 via-white/5 to-black/22"
          }`}
        />
      </div>

      {/* Back-Wall Brand Typography — Positioned Cleanly Above Model */}
      <div className="absolute inset-x-0 top-[8%] sm:top-[8.5%] md:top-[9%] z-10 flex justify-center pointer-events-none px-4">
        <span
          className={`font-display text-[15vw] sm:text-[10vw] md:text-[7rem] lg:text-[8.2rem] font-semibold tracking-[0.18em] leading-none transition-colors duration-700 ${
            isEvening
              ? "text-white/90 drop-shadow-[0_12px_30px_rgba(0,0,0,0.65)]"
              : "text-white/95 drop-shadow-[0_8px_22px_rgba(40,34,24,0.18)]"
          }`}
        >
          DERBY&apos;S
        </span>
      </div>

      {/* Top Floating Category Bar & Clean Mode Switch */}
      <div className="relative z-30 pt-3 sm:pt-4 px-2.5 sm:px-6 flex items-center justify-center">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/85 backdrop-blur-md border border-white shadow-sm max-w-[calc(100vw-1.25rem)] overflow-x-auto no-scrollbar">
          {COLLECTION_META.map((col) => {
            const active = activeCollection === col.slug;
            return (
              <button
                key={col.slug}
                type="button"
                onClick={() => handleCategoryChange(col.slug)}
                className={`px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-[11px] font-medium tracking-[0.08em] uppercase whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? "bg-[#111612] text-white"
                    : "text-[#111612]/75 hover:text-[#111612]"
                }`}
              >
                {col.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            setPricingMode(pricingMode === "retail" ? "wholesale" : "retail")
          }
          className="hidden lg:inline-flex items-center gap-2.5 absolute right-6 top-5 px-3.5 py-2 rounded-full bg-[#111612]/85 hover:bg-[#111612] backdrop-blur-md border border-white/15 text-white shadow-sm transition-all cursor-pointer"
          title="Switch Retail / Wholesale pricing"
        >
          <span className="text-[11px] font-medium tracking-[0.1em] uppercase">
            {pricingMode === "wholesale"
              ? `Wholesale ${formatGHS(settings.defaultWholesalePrice)}`
              : `Retail ${formatGHS(settings.defaultRetailPrice)}`}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#B8E639] text-[#111612] text-[10px] font-bold">
            {safeIndex + 1}/{showroomItems.length}
          </span>
        </button>
      </div>

      {/* Left Showroom Utility Controls */}
      <div className="absolute left-2 sm:left-5 top-[44%] sm:top-1/2 -translate-y-1/2 z-30 flex flex-col gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-full bg-white/85 backdrop-blur-md border border-white shadow-sm">
        <button
          type="button"
          onClick={() =>
            setLightingMode(lightingMode === "daylight" ? "evening" : "daylight")
          }
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            isEvening
              ? "bg-[#111612] text-[#B8E639]"
              : "text-[#111612] hover:bg-[#ECF7D2]"
          }`}
          title={isEvening ? "Daylight Room" : "Evening Room"}
          aria-label="Toggle showroom lighting"
        >
          {isEvening ? (
            <Sun className="w-4 h-4 stroke-[1.75]" />
          ) : (
            <Moon className="w-4 h-4 stroke-[1.75]" />
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            setViewMode((prev) => (prev === "model" ? "rack" : "model"))
          }
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            viewMode === "rack"
              ? "bg-[#111612] text-[#B8E639]"
              : "text-[#111612] hover:bg-[#ECF7D2]"
          }`}
          title={viewMode === "model" ? "Rack View" : "Model View"}
          aria-label="Toggle model or rack view"
        >
          {viewMode === "model" ? (
            <Shirt className="w-4 h-4 stroke-[1.75]" />
          ) : (
            <User className="w-4 h-4 stroke-[1.75]" />
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            setPricingMode(pricingMode === "retail" ? "wholesale" : "retail")
          }
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            pricingMode === "wholesale"
              ? "bg-[#4A730B] text-white"
              : "text-[#111612] hover:bg-[#ECF7D2]"
          }`}
          title="Retail / Wholesale Price Toggle"
          aria-label="Toggle retail or wholesale prices"
        >
          <Tag className="w-4 h-4 stroke-[1.75]" />
        </button>

        <button
          type="button"
          onClick={() => setAutoPlay((p) => !p)}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            autoPlay
              ? "bg-[#B8E639] text-[#111612]"
              : "text-[#111612] hover:bg-[#ECF7D2]"
          }`}
          title={autoPlay ? "Pause Auto-Browse" : "Auto-Browse"}
          aria-label="Toggle auto-browse"
        >
          {autoPlay ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setSizeGuideOpen(true)}
          className="w-8 h-8 rounded-full text-[#111612] hover:bg-[#ECF7D2] flex items-center justify-center transition-all cursor-pointer"
          title="Size Guide (L – 3XL)"
          aria-label="Open size guide"
        >
          <Ruler className="w-4 h-4 stroke-[1.75]" />
        </button>
      </div>

      {/* Symmetric Stage */}
      <div className="relative z-20 h-[calc(100%-64px)] w-full max-w-[1380px] mx-auto px-4 flex items-center justify-center">
        <div className="hidden md:grid grid-cols-[1fr_360px_1fr] lg:grid-cols-[1fr_410px_1fr] items-center w-full h-full pointer-events-none">
          {/* Left Wing */}
          <div className="flex items-center justify-end gap-4 lg:gap-5 pr-4 lg:pr-8 pointer-events-auto">
            <button
              type="button"
              onClick={() => stepCarousel(-1)}
              className="w-9 h-9 rounded-full bg-white/90 hover:bg-[#B8E639] text-[#111612] shadow-md flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Previous outfit"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {leftFar && (
              <FlankingRackCard
                product={leftFar}
                price={
                  pricingMode === "wholesale"
                    ? leftFar.wholesalePrice
                    : leftFar.retailPrice
                }
                depth="far"
                side="left"
                isEvening={isEvening}
                onClick={() => stepCarousel(-2)}
              />
            )}
            {leftNear && (
              <FlankingRackCard
                product={leftNear}
                price={
                  pricingMode === "wholesale"
                    ? leftNear.wholesalePrice
                    : leftNear.retailPrice
                }
                depth="near"
                side="left"
                isEvening={isEvening}
                onClick={() => stepCarousel(-1)}
              />
            )}
          </div>

          <div />

          {/* Right Wing */}
          <div className="flex items-center justify-start gap-4 lg:gap-5 pl-4 lg:pl-8 pointer-events-auto">
            {rightNear && (
              <FlankingRackCard
                product={rightNear}
                price={
                  pricingMode === "wholesale"
                    ? rightNear.wholesalePrice
                    : rightNear.retailPrice
                }
                depth="near"
                side="right"
                isEvening={isEvening}
                onClick={() => stepCarousel(1)}
              />
            )}
            {rightFar && (
              <FlankingRackCard
                product={rightFar}
                price={
                  pricingMode === "wholesale"
                    ? rightFar.wholesalePrice
                    : rightFar.retailPrice
                }
                depth="far"
                side="right"
                isEvening={isEvening}
                onClick={() => stepCarousel(2)}
              />
            )}
            <button
              type="button"
              onClick={() => stepCarousel(1)}
              className="w-9 h-9 rounded-full bg-white/90 hover:bg-[#B8E639] text-[#111612] shadow-md flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Next outfit"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Arrows */}
        <button
          type="button"
          onClick={() => stepCarousel(-1)}
          className="md:hidden absolute left-12 top-[44%] -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-white/90 shadow-md flex items-center justify-center text-[#111612] cursor-pointer"
          aria-label="Previous outfit"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => stepCarousel(1)}
          className="md:hidden absolute right-2 top-[44%] -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-white/90 shadow-md flex items-center justify-center text-[#111612] cursor-pointer"
          aria-label="Next outfit"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Center Model Cutout */}
        <motion.div
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          onDragEnd={(_, info) => {
            if (info.offset.x < -45) stepCarousel(1);
            else if (info.offset.x > 45) stepCarousel(-1);
          }}
          className="absolute inset-x-0 bottom-0 top-[14%] sm:top-[15%] mx-auto z-25 w-[78vw] max-w-[340px] sm:max-w-[380px] md:max-w-[420px] flex items-end justify-center pb-[128px] sm:pb-[122px] md:pb-[54px] cursor-grab active:cursor-grabbing"
        >
          <div
            className={`absolute bottom-[120px] sm:bottom-[114px] md:bottom-[46px] w-44 sm:w-52 h-6 rounded-full blur-lg transition-opacity duration-500 pointer-events-none ${
              isEvening ? "bg-black/85" : "bg-[#2C2115]/35"
            }`}
          />

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={`${currentProduct.id}-${viewMode}`}
              custom={direction}
              initial={{ opacity: 0, x: direction * 34, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -direction * 34, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              className="relative w-full h-full flex items-end justify-center"
            >
              {viewMode === "model" &&
              currentProduct.modelImage !== currentProduct.rackImage ? (
                <div className="relative w-full h-full">
                  <Image
                    src={currentProduct.modelImage}
                    alt={`${currentProduct.name} worn by model`}
                    fill
                    priority
                    sizes="(max-width: 768px) 80vw, 420px"
                    className="object-contain object-bottom drop-shadow-[0_16px_26px_rgba(0,0,0,0.28)]"
                  />
                </div>
              ) : (
                <div className="relative w-[84%] aspect-[3/4] mb-6 rounded-md overflow-hidden bg-white shadow-2xl border border-white">
                  <Image
                    src={currentProduct.rackImage}
                    alt={`${currentProduct.name} on studio rack`}
                    fill
                    priority
                    sizes="(max-width: 768px) 75vw, 350px"
                    className="object-cover"
                  />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Mobile Horizontal Outfit Rail (Gives Phone Shoppers the Full Rack Feel) */}
      <div className="md:hidden absolute bottom-[106px] inset-x-2.5 z-30 flex justify-center">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-2 py-1 bg-white/85 backdrop-blur-md border border-white shadow-md max-w-full">
          {showroomItems.map((item, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setDirection(idx >= safeIndex ? 1 : -1);
                  setActiveIndex(idx);
                }}
                className={`relative w-8 h-10 shrink-0 overflow-hidden border transition-all cursor-pointer ${
                  isActive
                    ? "border-[#111612] ring-2 ring-[#B8E639] scale-105"
                    : "border-[#E5ECE0] opacity-70"
                }`}
                aria-label={`Select ${item.shortName}`}
              >
                <Image
                  src={item.rackImage}
                  alt={item.shortName}
                  fill
                  sizes="32px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Floating Quick-Buy Dock */}
      <div className="absolute bottom-2.5 sm:bottom-4 inset-x-2.5 sm:inset-x-6 z-30 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-[740px] rounded-md bg-[#111612]/90 backdrop-blur-xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.35)] px-2.5 py-2 sm:px-4 sm:py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 w-full sm:w-auto min-w-0">
            <Link
              href={`/product/${currentProduct.slug}`}
              className="relative w-9 h-10 sm:w-11 sm:h-12 rounded-xs overflow-hidden bg-white shrink-0 border border-white/25"
            >
              <Image
                src={currentProduct.rackImage}
                alt={currentProduct.shortName}
                fill
                sizes="44px"
                className="object-cover"
              />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                href={`/product/${currentProduct.slug}`}
                className="block text-xs sm:text-sm font-medium text-white truncate hover:text-[#B8E639] transition-colors"
              >
                {currentProduct.shortName}
              </Link>
              <div className="flex items-center gap-2 text-[11px] text-white/75">
                <span className="font-semibold text-[#B8E639]">
                  {formatGHS(displayPrice)}
                </span>
                <span className="text-white/30">|</span>
                <Link
                  href={`/product/${currentProduct.slug}`}
                  className="text-[10px] uppercase tracking-[0.12em] text-white/75 hover:text-white underline underline-offset-2"
                >
                  Details
                </Link>
              </div>
            </div>

            <button
              type="button"
              onClick={() => toggleWishlist(currentProduct.id)}
              title={isSaved ? "Saved" : "Save to Closet"}
              aria-label="Toggle wishlist"
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isSaved
                  ? "bg-[#B8E639] text-[#111612]"
                  : "bg-white/10 text-white/80 hover:bg-white/20"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`} />
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1 sm:gap-1.5">
              {ALL_SIZES.map((sz) => {
                const isSelected = selectedSize === sz;
                const available = (currentProduct.stock[sz] ?? 0) > 0;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={!available}
                    onClick={() => setSelectedSize(sz)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full text-[10px] sm:text-[11px] font-semibold transition-all cursor-pointer ${
                      !available
                        ? "bg-white/10 text-white/30 line-through cursor-not-allowed"
                        : isSelected
                        ? "bg-white text-[#111612] ring-2 ring-[#B8E639]"
                        : "bg-white/12 text-white/90 hover:bg-white/22"
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={stockForSize <= 0}
                onClick={() =>
                  addToBag(
                    currentProduct,
                    selectedSize,
                    pricingMode === "wholesale" ? settings.wholesaleMinSets : 1
                  )
                }
                className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-sm bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-[10px] sm:text-[11px] tracking-[0.12em] uppercase font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
                {pricingMode === "wholesale"
                  ? `Add ${settings.wholesaleMinSets}`
                  : "Add"}
              </button>

              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Order on WhatsApp"
                aria-label="Order on WhatsApp"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-sm bg-[#25D366] hover:brightness-95 flex items-center justify-center shrink-0"
              >
                <Image
                  src="/images/payments/whatsapp.svg"
                  alt="WhatsApp"
                  width={16}
                  height={16}
                />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FlankingRackCard({
  product,
  price,
  depth,
  side,
  isEvening,
  onClick,
}: {
  product: Product;
  price: number;
  depth: "near" | "far";
  side: "left" | "right";
  isEvening: boolean;
  onClick: () => void;
}) {
  const isNear = depth === "near";
  const label = isNear ? product.shortName : product.colorName.split(" ")[0];
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -6, scale: isNear ? 1.03 : 0.94 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className={`group text-left rounded-md overflow-hidden backdrop-blur-md border transition-all cursor-pointer shrink-0 ${
        isEvening
          ? "bg-white/12 border-white/20 text-white hover:border-[#B8E639]"
          : "bg-white/75 border-white text-[#111612] hover:border-[#4A730B]"
      } ${
        isNear
          ? "w-36 lg:w-44 p-2 shadow-lg opacity-95"
          : "hidden xl:block w-28 p-1.5 shadow-md opacity-80"
      }`}
      style={{
        transform:
          side === "left"
            ? `perspective(900px) rotateY(${isNear ? "9deg" : "15deg"})`
            : `perspective(900px) rotateY(${isNear ? "-9deg" : "-15deg"})`,
      }}
    >
      <div className="relative w-full aspect-[3/4] rounded-xs overflow-hidden bg-white">
        <Image
          src={product.rackImage}
          alt={product.shortName}
          fill
          sizes="180px"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <div className="mt-2 px-0.5">
        <p className="text-[11px] font-medium truncate">{label}</p>
        <p
          className={`text-[10px] font-semibold ${
            isEvening ? "text-[#B8E639]" : "text-[#4A730B]"
          }`}
        >
          {formatGHS(price)}
        </p>
      </div>
    </motion.button>
  );
}
