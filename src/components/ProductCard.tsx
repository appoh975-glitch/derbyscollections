"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Eye, Heart, Plus } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatGHS } from "@/lib/ghana";
import { ALL_SIZES, Product, SizeCode } from "@/types/store";

export function ProductCard({
  product,
  siblingProducts,
}: {
  product: Product;
  siblingProducts?: Product[];
}) {
  const {
    addToBag,
    pricingMode,
    settings,
    wishlist,
    toggleWishlist,
    setQuickViewProduct,
  } = useStore();
  const [selectedSize, setSelectedSize] = useState<SizeCode>("XL");
  const [hovered, setHovered] = useState(false);

  const isSaved = wishlist.includes(product.id);
  const totalStock = ALL_SIZES.reduce(
    (sum, s) => sum + (product.stock[s] ?? 0),
    0
  );
  const sizeStock = product.stock[selectedSize] ?? 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.35 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group bg-white border border-[#E5ECE0] hover:border-[#8BC31F] transition-colors duration-300 flex flex-col"
    >
      {/* Clean Sharp Editorial Image Frame */}
      <div className="relative aspect-[3/4] w-full bg-[#F7FAF2] overflow-hidden">
        <Link href={`/product/${product.slug}`} className="block w-full h-full">
          <Image
            src={product.rackImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={`object-cover transition-all duration-500 ${
              hovered && product.modelImage !== product.rackImage
                ? "opacity-0 scale-[1.03]"
                : hovered
                ? "opacity-100 scale-[1.04]"
                : "opacity-100 scale-100"
            }`}
          />
          {product.modelImage !== product.rackImage && (
            <Image
              src={product.modelImage}
              alt={`${product.name} on model`}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={`object-contain object-bottom pt-3 bg-[#F7FAF2] transition-all duration-500 ${
                hovered ? "opacity-100 scale-100" : "opacity-0 scale-98"
              }`}
            />
          )}
        </Link>

        {totalStock === 0 && (
          <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#111612] text-white text-[10px] tracking-[0.16em] uppercase font-medium">
            Sold Out
          </span>
        )}

        {/* Minimal Action Icons */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5 z-10 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label="Save to Closet"
            title={isSaved ? "Saved" : "Save"}
            className={`w-8 h-8 flex items-center justify-center border transition-colors cursor-pointer ${
              isSaved
                ? "bg-[#B8E639] border-[#B8E639] text-[#111612]"
                : "bg-white/95 border-[#E5ECE0] text-[#111612] hover:border-[#4A730B]"
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label="Quick view"
            title="Quick View"
            className="w-8 h-8 bg-white/95 border border-[#E5ECE0] text-[#111612] hover:bg-[#111612] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Info Body */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2 sm:gap-2.5 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[9px] sm:text-[10px] tracking-[0.14em] sm:tracking-[0.18em] uppercase text-[#5A655C] font-medium truncate">
              {product.collectionLabel}
            </p>
            {siblingProducts && siblingProducts.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                {siblingProducts.slice(0, 5).map((sib) => (
                  <Link
                    key={sib.id}
                    href={`/product/${sib.slug}`}
                    title={sib.colorName}
                    className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border ${
                      sib.id === product.id
                        ? "ring-1 ring-[#4A730B] ring-offset-1 border-black/30"
                        : "border-black/20 opacity-70 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: sib.colorHex }}
                  />
                ))}
              </div>
            )}
          </div>

          <Link
            href={`/product/${product.slug}`}
            className="block mt-1 font-medium text-xs sm:text-sm text-[#111612] hover:text-[#4A730B] transition-colors line-clamp-1"
          >
            {product.shortName}
          </Link>

          <div className="mt-1 flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
            <span className="text-xs sm:text-sm font-semibold text-[#111612]">
              {formatGHS(
                pricingMode === "wholesale"
                  ? product.wholesalePrice
                  : product.retailPrice
              )}
            </span>
            <span className="text-[10px] sm:text-[11px] text-[#4A730B] font-medium truncate">
              {pricingMode === "wholesale"
                ? `Ret ${formatGHS(product.retailPrice)}`
                : `Whls ${formatGHS(product.wholesalePrice)}`}
            </span>
          </div>
        </div>

        {/* Clean Overflow-Safe Size + Add */}
        <div className="pt-2 border-t border-[#EFF4EA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
          <div className="grid grid-cols-4 sm:flex items-center gap-1 w-full sm:w-auto">
            {ALL_SIZES.map((sz) => {
              const avail = (product.stock[sz] ?? 0) > 0;
              return (
                <button
                  key={sz}
                  type="button"
                  disabled={!avail}
                  onClick={() => setSelectedSize(sz)}
                  className={`py-1 sm:px-1.5 text-[9px] sm:text-[10px] font-semibold border text-center transition-colors cursor-pointer ${
                    !avail
                      ? "bg-[#F7FAF2] text-[#5A655C]/40 border-[#E5ECE0] line-through cursor-not-allowed"
                      : selectedSize === sz
                      ? "bg-[#111612] text-white border-[#111612]"
                      : "bg-white text-[#111612] border-[#E5ECE0] hover:border-[#4A730B]"
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={sizeStock <= 0}
            onClick={() =>
              addToBag(
                product,
                selectedSize,
                pricingMode === "wholesale" ? settings.wholesaleMinSets : 1
              )
            }
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-[#111612] hover:bg-[#B8E639] text-white hover:text-[#111612] text-[10px] tracking-[0.14em] uppercase font-semibold transition-colors disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Plus className="w-3 h-3" />
            Add
          </button>
        </div>
      </div>
    </motion.article>
  );
}
