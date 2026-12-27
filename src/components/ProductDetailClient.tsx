"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Heart,
  Package,
  Plus,
  Ruler,
  Shirt,
  User,
  ZoomIn,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "@/components/ProductCard";
import {
  buildSingleItemWhatsAppMessage,
  buildWhatsAppLink,
  formatGHS,
} from "@/lib/ghana";
import { ALL_SIZES, Product, SizeCode } from "@/types/store";
import { trackPixelViewContent } from "@/lib/metaPixel";

export function ProductDetailClient({
  product,
  siblings,
  related,
}: {
  product: Product;
  siblings: Product[];
  related: Product[];
}) {
  const { addToBag, settings, setSizeGuideOpen, wishlist, toggleWishlist } =
    useStore();
  const [selectedSize, setSelectedSize] = useState<SizeCode>("XL");
  const [view, setView] = useState<"model" | "rack">("model");
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  const stock = product.stock[selectedSize] ?? 0;
  const isSaved = wishlist.includes(product.id);

  useEffect(() => {
    trackPixelViewContent(product);
  }, [product]);

  const waUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    buildSingleItemWhatsAppMessage({
      name: product.name,
      size: selectedSize,
      quantity: 1,
      unitPrice: product.retailPrice,
      isWholesale: false,
      storeName: settings.storeName,
    })
  );

  return (
    <div className="bg-white max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-10 overflow-x-clip">
      <Link
        href="/shop"
        className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] tracking-[0.16em] uppercase text-[#5A655C] hover:text-[#111612] mb-4 sm:mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Collection
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* Left: Visual Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomOrigin({ x, y });
            }}
            onClick={() => setZoomed((z) => !z)}
            className="relative aspect-[3/4] w-full overflow-hidden border border-[#E5ECE0] bg-[#F7FAF2] cursor-zoom-in"
          >
            <motion.div
              animate={{ scale: zoomed ? 1.85 : 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 28 }}
              style={{ transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%` }}
              className="relative w-full h-full"
            >
              {view === "model" ? (
                <Image
                  src={product.modelImage}
                  alt={`${product.name} worn by model`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-contain object-bottom pt-4 drop-shadow-[0_16px_26px_rgba(0,0,0,0.18)]"
                />
              ) : (
                <Image
                  src={product.rackImage}
                  alt={`${product.name} on studio rack`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              )}
            </motion.div>

            <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
              <span className="px-3 py-1 bg-white/95 text-[#111612] text-[10px] tracking-[0.16em] uppercase font-semibold border border-[#E5ECE0]">
                {view === "model" ? "On Model" : "Studio Rack"}
              </span>
              <span className="px-2.5 py-1 bg-[#111612]/80 text-white text-[10px] inline-flex items-center gap-1">
                <ZoomIn className="w-3 h-3 text-[#B8E639]" />
                {zoomed ? "Tap to reset" : "Tap to zoom"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setView("model");
                setZoomed(false);
              }}
              className={`p-3.5 border flex items-center gap-3 transition-colors cursor-pointer ${
                view === "model"
                  ? "bg-[#111612] text-white border-[#111612]"
                  : "bg-white text-[#111612] border-[#E5ECE0] hover:border-[#4A730B]"
              }`}
            >
              <User className="w-4 h-4 text-[#B8E639]" />
              <div className="text-left">
                <p className="text-xs font-semibold">On-Model View</p>
                <p className="text-[10px] opacity-70">Full fit preview</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setView("rack");
                setZoomed(false);
              }}
              className={`p-3.5 border flex items-center gap-3 transition-colors cursor-pointer ${
                view === "rack"
                  ? "bg-[#111612] text-white border-[#111612]"
                  : "bg-white text-[#111612] border-[#E5ECE0] hover:border-[#4A730B]"
              }`}
            >
              <Shirt className="w-4 h-4 text-[#B8E639]" />
              <div className="text-left">
                <p className="text-xs font-semibold">Studio Rack Photo</p>
                <p className="text-[10px] opacity-70">Print &amp; trim detail</p>
              </div>
            </button>
          </div>
        </div>

        {/* Right: Product Information */}
        <div className="lg:col-span-6 space-y-4 sm:space-y-5 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
                {product.collectionLabel}
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#111612] mt-0.5 leading-tight">
                {product.name}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Save to Closet"
              className={`w-9 h-9 sm:w-10 sm:h-10 border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isSaved
                  ? "bg-[#B8E639] border-[#B8E639] text-[#111612]"
                  : "bg-white border-[#E5ECE0] text-[#111612] hover:border-[#4A730B]"
              }`}
            >
              <Heart className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
            </button>
          </div>

          <p className="text-xs sm:text-sm text-[#5A655C] leading-relaxed">
            {product.description}
          </p>

          {/* Retail vs Wholesale Pricing */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="p-3 sm:p-4 bg-[#F7FAF2] border border-[#E5ECE0]">
              <p className="text-[9px] sm:text-[10px] tracking-[0.16em] uppercase text-[#5A655C] font-semibold">
                Retail (1–2 Sets)
              </p>
              <p className="text-xl sm:text-2xl font-semibold text-[#111612] mt-0.5">
                {formatGHS(product.retailPrice)}
              </p>
              <p className="text-[10px] sm:text-[11px] text-[#5A655C] mt-0.5">
                Shirt + matching trousers
              </p>
            </div>
            <div className="p-3 sm:p-4 bg-[#111612] text-white border border-[#111612]">
              <p className="text-[9px] sm:text-[10px] tracking-[0.16em] uppercase text-[#B8E639] font-semibold">
                Wholesale ({settings.wholesaleMinSets}+ Sets)
              </p>
              <p className="text-xl sm:text-2xl font-semibold mt-0.5">
                {formatGHS(product.wholesalePrice)}
              </p>
              <p className="text-[10px] sm:text-[11px] text-white/75 mt-0.5">
                Save {formatGHS(product.retailPrice - product.wholesalePrice)}
                /set · Mix &amp; match
              </p>
            </div>
          </div>

          {/* Colorways */}
          {siblings.length > 1 && (
            <div>
              <p className="text-xs font-semibold text-[#111612] mb-2.5">
                Colorway:{" "}
                <span className="font-normal text-[#5A655C]">
                  {product.colorName}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                {siblings.map((sib) => {
                  const active = sib.id === product.id;
                  return (
                    <Link
                      key={sib.id}
                      href={`/product/${sib.slug}`}
                      className={`flex items-center gap-2 px-3 py-1.5 border text-xs transition-colors ${
                        active
                          ? "bg-[#111612] text-white border-[#111612] font-semibold"
                          : "bg-white text-[#111612] border-[#E5ECE0] hover:border-[#4A730B]"
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/20"
                        style={{ backgroundColor: sib.colorHex }}
                      />
                      {sib.colorName}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sizes L - 3XL */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-xs font-semibold text-[#111612]">
                Select Size (L – 3XL):{" "}
                <span className="text-[#4A730B]">{selectedSize}</span>
              </p>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="text-xs text-[#5A655C] hover:text-[#111612] inline-flex items-center gap-1 underline underline-offset-4 cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5 text-[#4A730B]" />
                Size Chart
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {ALL_SIZES.map((sz) => {
                const count = product.stock[sz] ?? 0;
                const active = selectedSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={count <= 0}
                    onClick={() => setSelectedSize(sz)}
                    className={`py-3 border text-center transition-colors cursor-pointer ${
                      count <= 0
                        ? "bg-[#F7FAF2] text-[#5A655C]/40 border-[#E5ECE0] line-through cursor-not-allowed"
                        : active
                        ? "bg-[#111612] text-white border-[#111612]"
                        : "bg-white text-[#111612] border-[#E5ECE0] hover:border-[#4A730B]"
                    }`}
                  >
                    <span className="block text-sm font-semibold">{sz}</span>
                    <span className="block text-[10px] opacity-70">
                      {count > 0 ? `${count} left` : "Out"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2.5 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={stock <= 0}
                onClick={() => addToBag(product, selectedSize, 1)}
                className="py-4 px-5 bg-[#111612] hover:bg-[#1E2720] text-white text-[11px] tracking-[0.16em] uppercase font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#B8E639]" />
                Add 1 Set · {formatGHS(product.retailPrice)}
              </button>

              <button
                type="button"
                disabled={stock <= 0}
                onClick={() =>
                  addToBag(product, selectedSize, settings.wholesaleMinSets)
                }
                className="py-4 px-5 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-[11px] tracking-[0.14em] uppercase font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Package className="w-4 h-4" />
                Add {settings.wholesaleMinSets} Wholesale ·{" "}
                {formatGHS(product.wholesalePrice * settings.wholesaleMinSets)}
              </button>
            </div>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 bg-[#25D366] hover:brightness-95 text-white text-[10px] sm:text-[11px] tracking-[0.15em] uppercase font-semibold flex items-center justify-center gap-2"
            >
              <Image
                src="/images/payments/whatsapp.svg"
                alt="WhatsApp"
                width={17}
                height={17}
              />
              Order This Set on WhatsApp
            </a>

            <p className="text-[11px] text-[#5A655C] bg-[#F7FAF2] border border-[#E5ECE0] px-3.5 py-2.5 leading-relaxed">
              <strong className="text-[#111612]">Nationwide Delivery:</strong>{" "}
              Based in {settings.city} — we deliver everywhere across Ghana.
              Delivery cost is confirmed and communicated directly when you
              place your order.
            </p>
          </div>

          {/* Specs */}
          <div className="p-5 bg-[#F7FAF2] border border-[#E5ECE0] space-y-3">
            <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[#E5ECE0] text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#5A655C]">
                  Collar Style
                </p>
                <p className="font-semibold text-[#111612] mt-0.5">
                  {product.collarType}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#5A655C]">
                  Trouser Cut
                </p>
                <p className="font-semibold text-[#111612] mt-0.5">
                  {product.trouserStyle}
                </p>
              </div>
            </div>
            <ul className="space-y-2 text-xs text-[#5A655C]">
              {product.details.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#4A730B] mt-0.5 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Related Sets ("You May Also Like") — Horizontal Rail on Mobile & 4-Col Grid on Desktop */}
      {related.length > 0 && (
        <section className="mt-12 sm:mt-16 pt-8 sm:pt-12 border-t border-[#E5ECE0]">
          <div className="flex items-end justify-between mb-5 sm:mb-7">
            <div>
              <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
                More From Derby&apos;s
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-medium text-[#111612] mt-0.5">
                You May Also Like
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-[10px] sm:text-[11px] tracking-[0.16em] uppercase font-semibold text-[#4A730B] hover:text-[#111612]"
            >
              Shop All
            </Link>
          </div>
          <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-3 md:grid md:grid-cols-4 md:gap-5 pb-1">
            {related.map((item) => (
              <div
                key={item.id}
                className="w-[54vw] sm:w-[38vw] md:w-auto shrink-0 snap-start"
              >
                <ProductCard product={item} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
